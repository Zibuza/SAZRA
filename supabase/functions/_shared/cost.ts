// Model price table and call cost in integer micro-USD (1 USD = 1,000,000 µ$).
// Rates are µ$ per million tokens, Anthropic first-party list prices (checked 2026-12).
// Pure: runs in Deno (Edge Functions) and Node (scripts, vitest).

export type ModelId = "claude-haiku-5-5" | "claude-sonnet-5-5";

type Rates = { input: number; output: number; cacheWrite: number; cacheRead: number };

const RATES: Record<ModelId, Rates> = {
  // $0.10 / $0.50 per MTok; cache write 1.25x, cache read 0.1x
  "claude-haiku-5-5": { input: 100_000, output: 500_000, cacheWrite: 125_000, cacheRead: 10_000 },
  // $2 / $10 per MTok; 5-minute cache write $2.50, cache read $0.10
  "claude-sonnet-5-5": { input: 2_000_000, output: 10_000_000, cacheWrite: 2_500_000, cacheRead: 100_000 },
};

/** Haiku 5.5 bills prompts above 100k input tokens at 5x ($0.50 / $2.50). */
const HAIKU_LONG_PROMPT_TOKENS = 100_000;
const HAIKU_LONG_PROMPT_FACTOR = 5;

/** Web search: $10 per 1,000 searches. */
export const WEB_SEARCH_MICRO_USD = 10_000;

/** The subset of the Messages API `usage` object we price. */
export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
};

export function totalInputTokens(u: Usage): number {
  return u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
}

/** Cost of one call in whole micro-USD, rounded up so the budget never under-counts. */
export function costMicroUsd(model: ModelId, usage: Usage, opts: { batch?: boolean } = {}): number {
  const base = RATES[model];
  if (!base) throw new Error(`no price for model ${model}`);
  const factor =
    model === "claude-haiku-5-5" && totalInputTokens(usage) > HAIKU_LONG_PROMPT_TOKENS ? HAIKU_LONG_PROMPT_FACTOR : 1;

  // token × (µ$ per MTok): stays an exact integer far below 2^53 for any real call
  let scaled =
    usage.input_tokens * base.input +
    usage.output_tokens * base.output +
    (usage.cache_creation_input_tokens ?? 0) * base.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * base.cacheRead;
  scaled *= factor;
  if (opts.batch) scaled /= 2;

  const tokens = Math.ceil(scaled / 1_000_000);
  const searches = (usage.server_tool_use?.web_search_requests ?? 0) * WEB_SEARCH_MICRO_USD;
  return tokens + searches;
}
