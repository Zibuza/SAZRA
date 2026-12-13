// Allow/deny decision for a model call, from ai_config and month-to-date ai_call_log spend.
// Pure: the caller fetches the numbers; this file only decides.

export const DEFAULT_MONTHLY_BUDGET_MICRO_USD = 10_000_000; // $10
export const DEFAULT_PER_DEVICE_HOURLY_LIMIT = 30;

export type AiConfig = {
  aiEnabled: boolean;
  monthlyBudgetMicroUsd: number;
  perDeviceHourlyLimit: number;
};

export type DenyCode = "AI_DISABLED" | "BUDGET_EXCEEDED" | "RATE_LIMITED";
export type BudgetDecision = { allow: true } | { allow: false; code: DenyCode };

const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** Reads ai_config rows. A missing or malformed ai_enabled means off (fail closed). */
export function parseAiConfig(rows: ReadonlyArray<{ key: string; value: unknown }>): AiConfig {
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const enabled = get("ai_enabled");
  const budget = get("monthly_budget_micro_usd");
  const limit = get("per_device_hourly_limit");
  return {
    aiEnabled: enabled === true,
    monthlyBudgetMicroUsd: isCount(budget) ? budget : DEFAULT_MONTHLY_BUDGET_MICRO_USD,
    perDeviceHourlyLimit: isCount(limit) ? limit : DEFAULT_PER_DEVICE_HOURLY_LIMIT,
  };
}

export type BudgetInput = {
  config: AiConfig;
  monthSpentMicroUsd: number;
  /** Expected cost of the call about to be made; 0 when unknown. */
  estimateMicroUsd?: number;
  /** Calls from this device in the last hour. Omit for batch jobs (no device). */
  deviceCallsLastHour?: number;
};

export function decideBudget(input: BudgetInput): BudgetDecision {
  const { config, monthSpentMicroUsd, estimateMicroUsd = 0, deviceCallsLastHour } = input;
  if (!config.aiEnabled) return { allow: false, code: "AI_DISABLED" };
  const cap = config.monthlyBudgetMicroUsd;
  if (monthSpentMicroUsd >= cap || monthSpentMicroUsd + estimateMicroUsd > cap) {
    return { allow: false, code: "BUDGET_EXCEEDED" };
  }
  if (deviceCallsLastHour !== undefined && deviceCallsLastHour >= config.perDeviceHourlyLimit) {
    return { allow: false, code: "RATE_LIMITED" };
  }
  return { allow: true };
}

/** First instant of the current UTC month, ISO string, for created_at >= filters. */
export function monthStartUtc(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function hourAgo(now: Date = new Date()): string {
  return new Date(now.getTime() - 3_600_000).toISOString();
}
