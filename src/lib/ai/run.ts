import Anthropic from '@anthropic-ai/sdk';
import {AiRequest, toChat, toDinners, toDishes, toIngredients, toRemix} from './parse';
import {AI_MODELS, AiModelId} from './models';
import {buildCall} from './prompts';

/** A failure with a message that is safe to show the person. */
export class AiError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

const TRY_AGAIN = 'That didn’t work this time. Please try again.';

const readAnswer = (req: AiRequest, answer: unknown) => {
    switch (req.task) {
        case 'chat': return toChat(answer);
        case 'fridge-scan': return toIngredients(answer);
        case 'fridge-dishes': return toDishes(answer, req.input.library ?? []);
        case 'remix': return toRemix(answer);
        case 'week': return toDinners(answer, req.input.days, req.input.library ?? []);
    }
};

// Answers before the route's 60 seconds are up, so the person gets a message rather than a dropped request.
const createClient = () => new Anthropic({timeout: 55_000, maxRetries: 0});

/** Ask Claude for one task and return its checked answer. */
export async function runAi(req: AiRequest, model: AiModelId, client = createClient()) {
    const call = buildCall(req);
    let message: Anthropic.Beta.BetaMessage;
    try {
        message = await client.beta.messages.create({
            model,
            max_tokens: call.maxTokens,
            system: call.system,
            messages: call.messages,
            // Recipes are routine work: low effort keeps them quick and cheap.
            output_config: {effort: 'low', format: {type: 'json_schema', schema: call.schema}},
            // If a safety check wrongly declines a request, another model answers instead.
            ...(AI_MODELS.find(m => m.id === model)?.fallback
                ? {betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const}
                : {}),
        });
    } catch (e) {
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
            console.error('AI key rejected:', e.message);
            throw new AiError('AI isn’t set up correctly. Check the API key in the app’s settings.', 503);
        }
        if (e instanceof Anthropic.RateLimitError) throw new AiError('AI is busy right now. Try again in a minute.', 429);
        if (e instanceof Anthropic.APIConnectionTimeoutError) throw new AiError('That took too long. Please try again.', 504);
        if (e instanceof Anthropic.APIError) {
            // Includes a used-up balance or spend limit, which only the owner can fix.
            console.error('AI request failed:', e.status, e.message);
            throw new AiError('AI isn’t available right now. Please try again later.', 502);
        }
        throw e;
    }

    if (message.stop_reason === 'refusal') throw new AiError('That can’t be turned into a recipe. Try asking for something else.', 422);
    if (message.stop_reason !== 'end_turn') {
        console.error('AI answer unusable:', req.task, message.stop_reason);
        throw new AiError(TRY_AGAIN, 502);
    }
    const answer = message.content.filter(b => b.type === 'text').at(-1)?.text ?? '';
    let parsed: unknown;
    try {
        parsed = JSON.parse(answer);
    } catch {
        parsed = null;
    }
    const result = readAnswer(req, parsed);
    if (!result) {
        console.error('AI answer unreadable:', req.task);
        throw new AiError(TRY_AGAIN, 502);
    }
    return result;
}
