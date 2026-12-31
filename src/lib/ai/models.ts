/**
 * The models the superadmin can choose between on /admin. A model only belongs here once
 * run.ts is known to send it settings it accepts. `cost` is an estimate per recipe.
 */
export const AI_MODELS = [
    // Haiku has no server-side fallback, and naming one would be an error.
    {id: 'claude-haiku-5-5', name: 'Haiku 5.5', note: 'Fastest and cheapest', cost: 'under 1¢', fallback: false},
    {id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', note: 'In between', cost: 'about 2.5¢', fallback: true},
    {id: 'claude-opus-5-6', name: 'Opus 5.6', note: 'Most capable', cost: 'about 5¢', fallback: true},
] as const;

export type AiModelId = typeof AI_MODELS[number]['id'];

export const DEFAULT_MODEL: AiModelId = 'claude-haiku-5-5';

export const isModelId = (v: unknown): v is AiModelId => AI_MODELS.some(m => m.id === v);
