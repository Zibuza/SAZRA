import type { PriceStatus } from "../types";

export type PricePolicy = {
  recentThresholdMs?: number; // default 24 h
  estimatedThresholdMs?: number; // default 72 h
};

const H24 = 24 * 60 * 60 * 1000;
const H72 = 72 * 60 * 60 * 1000;

export function ageStatus(
  observedAt: string,
  now: Date,
  policy: PricePolicy = {},
): PriceStatus {
  const recentMs = policy.recentThresholdMs ?? H24;
  const estimatedMs = policy.estimatedThresholdMs ?? H72;
  const ageMs = now.getTime() - new Date(observedAt).getTime();
  if (ageMs < recentMs) return "RECENT_OBSERVATION";
  if (ageMs < estimatedMs) return "ESTIMATED";
  return "STALE";
}
