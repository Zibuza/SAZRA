import { describe, test, expect } from "vitest";
import { buildPlanRequest } from "./request";
import type { PlanDraft } from "./request";

const base: PlanDraft = {
  city: "city_tbilisi",
  branchId: "branch_nikora_vazha_pshavela",
  adults: 2,
  children: 0,
  mealTypes: ["dinner"],
  eatingDays: [1, 2, 3, 4, 5],
  cookingDays: [1, 4],
  leftovers: true,
  kitchen: { stove: true, oven: false, microwave: false, fridge: true, freezer: false },
  diets: [],
  cuisinePreferences: [],
  maxCookingMinutes: null,
  allergies: [],
  allergyStrictMode: true,
  dislikes: [],
  budgetTetri: 50_000,
  contingencyPercent: 10,
};

describe("buildPlanRequest validation", () => {
  test("missing city returns MISSING_CITY", () => {
    const r = buildPlanRequest({ ...base, city: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("MISSING_CITY");
  });

  test("missing branch returns MISSING_BRANCH", () => {
    const r = buildPlanRequest({ ...base, branchId: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("MISSING_BRANCH");
  });

  test("zero people returns NO_PERSONS", () => {
    const r = buildPlanRequest({ ...base, adults: 0, children: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("NO_PERSONS");
  });

  test("one child and zero adults still passes NO_PERSONS", () => {
    const r = buildPlanRequest({ ...base, adults: 0, children: 1 });
    expect(r.ok).toBe(true);
  });

  test("no meal type returns NO_MEAL_TYPE", () => {
    const r = buildPlanRequest({ ...base, mealTypes: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("NO_MEAL_TYPE");
  });

  test("no eating day returns NO_EATING_DAY", () => {
    const r = buildPlanRequest({ ...base, eatingDays: [] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("NO_EATING_DAY");
  });

  test("budget 0 returns INVALID_BUDGET", () => {
    const r = buildPlanRequest({ ...base, budgetTetri: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("INVALID_BUDGET");
  });

  test("null budget returns INVALID_BUDGET", () => {
    const r = buildPlanRequest({ ...base, budgetTetri: null });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("INVALID_BUDGET");
  });

  test("budget above sanity max returns INVALID_BUDGET", () => {
    const r = buildPlanRequest({ ...base, budgetTetri: 10_000_001 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.codes).toContain("INVALID_BUDGET");
  });

  test("multiple missing fields returns multiple codes", () => {
    const r = buildPlanRequest({ ...base, city: null, branchId: null });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.codes).toContain("MISSING_CITY");
      expect(r.codes).toContain("MISSING_BRANCH");
    }
  });

  test("valid draft produces a request with country GE", () => {
    const r = buildPlanRequest(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.request.country).toBe("GE");
  });

  test("produced request has 8-character hex hash", () => {
    const r = buildPlanRequest(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.request.constraintHash).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("constraintHash", () => {
  test("same draft gives same hash", () => {
    const r1 = buildPlanRequest(base);
    const r2 = buildPlanRequest({ ...base });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r1.request.constraintHash).toBe(r2.request.constraintHash);
    }
  });

  test("changing adults changes hash", () => {
    const r1 = buildPlanRequest(base);
    const r2 = buildPlanRequest({ ...base, adults: 3 });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r1.request.constraintHash).not.toBe(r2.request.constraintHash);
    }
  });

  test("changing budget changes hash", () => {
    const r1 = buildPlanRequest(base);
    const r2 = buildPlanRequest({ ...base, budgetTetri: 60_000 });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r1.request.constraintHash).not.toBe(r2.request.constraintHash);
    }
  });

  test("array order does not affect hash", () => {
    const r1 = buildPlanRequest({ ...base, mealTypes: ["breakfast", "dinner"] });
    const r2 = buildPlanRequest({ ...base, mealTypes: ["dinner", "breakfast"] });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r1.request.constraintHash).toBe(r2.request.constraintHash);
    }
  });
});
