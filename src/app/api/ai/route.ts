import {NextResponse} from 'next/server';
import {aiAccess, createRateLimiter} from '@/lib/ai/access';
import {parseRequest} from '@/lib/ai/parse';
import {AiError, runAi} from '@/lib/ai/run';
import {bearerToken, lookupAccount} from '@/lib/verifyIdToken';

export const runtime = 'nodejs';
// The most a Vercel Hobby project allows by default; a longer one fails the deployment.
export const maxDuration = 60;

const env = () => ({
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    AI_ALLOWED_EMAILS: process.env.AI_ALLOWED_EMAILS,
});

// Plenty for a family filling a week, and a stop for anything stuck in a loop.
const withinLimit = createRateLimiter(40, 10 * 60 * 1000);

/** Tells the app whether to show its AI features to this person. */
export async function GET(req: Request) {
    const account = await lookupAccount(bearerToken(req));
    return NextResponse.json({access: account ? aiAccess(account, env()) : 'off'}, {headers: {'Cache-Control': 'no-store'}});
}

export async function POST(req: Request) {
    const account = await lookupAccount(bearerToken(req));
    if (!account) return NextResponse.json({error: 'Please sign in again.'}, {status: 401});
    if (aiAccess(account, env()) !== 'ready') {
        return NextResponse.json({error: 'AI isn’t turned on for your account.'}, {status: 403});
    }

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({error: 'Invalid request body'}, {status: 400});
    }
    const request = parseRequest(body);
    if (typeof request === 'string') return NextResponse.json({error: request}, {status: 400});
    if (!withinLimit(account.uid)) {
        return NextResponse.json({error: 'That’s a lot of requests at once. Try again in a few minutes.'}, {status: 429});
    }

    try {
        return NextResponse.json(await runAi(request));
    } catch (e) {
        if (e instanceof AiError) return NextResponse.json({error: e.message}, {status: e.status});
        console.error('AI route error:', e);
        return NextResponse.json({error: 'That didn’t work this time. Please try again.'}, {status: 500});
    }
}
