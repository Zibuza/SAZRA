// Validate the eating/cooking/leftovers schedule picked during onboarding.
// Pure function; UI maps the structured result to localized messages.
// Days are 0..6 with Monday=0 (matches onboarding store).

export type ScheduleInput = {
  eatingDays: number[];
  cookingDays: number[];
  leftovers: boolean;
};

export type ScheduleError =
  | { code: "NO_EATING" }
  | { code: "NO_COOKING" }
  | { code: "LEFTOVERS_OFF_MISMATCH"; mismatchDays: number[] }
  | { code: "EATING_BEFORE_FIRST_COOK"; uncoveredDays: number[]; firstCookingDay: number };

export type ScheduleWarning = { code: "LONG_GAP" };

export type ScheduleValidation = {
  ok: boolean;
  error?: ScheduleError;
  warning?: ScheduleWarning;
};

const LONG_GAP_DAYS = 4;

/** Longest stretch (in days) with no cooking, around the weekly cycle. 0 when no cooking days. */
export function longestCookingGap(cookingDays: number[]): number {
  if (cookingDays.length === 0) return 0;
  if (cookingDays.length === 7) return 1;
  const sorted = [...cookingDays].sort((a, b) => a - b);
  let max = sorted[0]! + 7 - sorted[sorted.length - 1]!;
  for (let i = 1; i < sorted.length; i++) max = Math.max(max, sorted[i]! - sorted[i - 1]!);
  return max;
}

export function validateSchedule(input: ScheduleInput): ScheduleValidation {
  const eating = [...new Set(input.eatingDays)].sort((a, b) => a - b);
  const cooking = [...new Set(input.cookingDays)].sort((a, b) => a - b);

  if (eating.length === 0) return { ok: false, error: { code: "NO_EATING" } };
  if (cooking.length === 0) return { ok: false, error: { code: "NO_COOKING" } };

  if (!input.leftovers) {
    const cookingSet = new Set(cooking);
    const mismatchDays = eating.filter((e) => !cookingSet.has(e));
    if (mismatchDays.length > 0) {
      return { ok: false, error: { code: "LEFTOVERS_OFF_MISMATCH", mismatchDays } };
    }
  } else {
    const firstCook = cooking[0]!;
    const uncoveredDays = eating.filter((e) => e < firstCook);
    if (uncoveredDays.length > 0) {
      return {
        ok: false,
        error: { code: "EATING_BEFORE_FIRST_COOK", uncoveredDays, firstCookingDay: firstCook },
      };
    }
  }

  if (longestCookingGap(cooking) >= LONG_GAP_DAYS) {
    return { ok: true, warning: { code: "LONG_GAP" } };
  }
  return { ok: true };
}
