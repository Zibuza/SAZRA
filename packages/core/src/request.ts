export type RequestValidationCode =
  | "MISSING_CITY"
  | "MISSING_BRANCH"
  | "NO_PERSONS"
  | "NO_MEAL_TYPE"
  | "NO_EATING_DAY"
  | "INVALID_BUDGET";

export interface PlanDraft {
  city: string | null;
  branchId: string | null;
  adults: number;
  children: number;
  mealTypes: string[];
  eatingDays: number[];
  cookingDays: number[];
  leftovers: boolean;
  kitchen: { stove: boolean; oven: boolean; microwave: boolean; fridge: boolean; freezer: boolean };
  diets: string[];
  cuisinePreferences: string[];
  maxCookingMinutes: number | null;
  allergies: string[];
  allergyStrictMode: boolean;
  dislikes: Array<{ ingredientId: string; level: "never" | "avoid" }>;
  budgetTetri: number | null;
  contingencyPercent: number;
}

export interface PlanRequest {
  country: "GE";
  city: string;
  branchId: string;
  adults: number;
  children: number;
  mealTypes: string[];
  eatingDays: number[];
  cookingDays: number[];
  leftovers: boolean;
  kitchen: { stove: boolean; oven: boolean; microwave: boolean; fridge: boolean; freezer: boolean };
  diets: string[];
  cuisinePreferences: string[];
  maxCookingMinutes: number | null;
  allergies: string[];
  allergyStrictMode: boolean;
  dislikes: Array<{ ingredientId: string; level: "never" | "avoid" }>;
  budgetTetri: number;
  contingencyPercent: number;
  constraintHash: string;
}

export type PlanRequestResult =
  | { ok: true; request: PlanRequest }
  | { ok: false; codes: RequestValidationCode[] };

/** Sanity maximum: 100 000 GEL = 10 000 000 tetri */
const BUDGET_MAX_TETRI = 10_000_000;

function stableStringify(val: unknown): string {
  if (val === null || val === undefined) return JSON.stringify(val);
  if (typeof val !== "object") return JSON.stringify(val);
  if (Array.isArray(val)) {
    return "[" + (val as unknown[]).map(stableStringify).join(",") + "]";
  }
  const keys = Object.keys(val as Record<string, unknown>).sort();
  return (
    "{" +
    keys
      .map((k) => `${JSON.stringify(k)}:${stableStringify((val as Record<string, unknown>)[k])}`)
      .join(",") +
    "}"
  );
}

function djb2(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function buildPlanRequest(draft: PlanDraft): PlanRequestResult {
  const codes: RequestValidationCode[] = [];

  if (!draft.city) codes.push("MISSING_CITY");
  if (!draft.branchId) codes.push("MISSING_BRANCH");
  if (draft.adults + draft.children < 1) codes.push("NO_PERSONS");
  if (draft.mealTypes.length === 0) codes.push("NO_MEAL_TYPE");
  if (draft.eatingDays.length === 0) codes.push("NO_EATING_DAY");
  if (!draft.budgetTetri || draft.budgetTetri <= 0 || draft.budgetTetri > BUDGET_MAX_TETRI) {
    codes.push("INVALID_BUDGET");
  }

  if (codes.length > 0) return { ok: false, codes };

  const fields = {
    country: "GE" as const,
    city: draft.city!,
    branchId: draft.branchId!,
    adults: draft.adults,
    children: draft.children,
    mealTypes: [...draft.mealTypes].sort(),
    eatingDays: [...draft.eatingDays].sort((a, b) => a - b),
    cookingDays: [...draft.cookingDays].sort((a, b) => a - b),
    leftovers: draft.leftovers,
    kitchen: { ...draft.kitchen },
    diets: [...draft.diets].sort(),
    cuisinePreferences: [...draft.cuisinePreferences].sort(),
    maxCookingMinutes: draft.maxCookingMinutes,
    allergies: [...draft.allergies].sort(),
    allergyStrictMode: draft.allergyStrictMode,
    dislikes: [...draft.dislikes].sort((a, b) =>
      a.ingredientId.localeCompare(b.ingredientId)
    ),
    budgetTetri: draft.budgetTetri!,
    contingencyPercent: draft.contingencyPercent,
  };

  return {
    ok: true,
    request: { ...fields, constraintHash: djb2(stableStringify(fields)) },
  };
}
