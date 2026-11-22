import { describe, it, expect } from "vitest";
import { generatePlans } from "../src/planner/search";
import { FIXTURES, WEEK, planRequest, manyRecipes } from "./fixtures/plan-fixtures";

const [MON, TUE, , THU, , SAT] = WEEK as [string, string, string, string, string, string, string];
const TTS = [TUE, THU, SAT];
const recipes30 = manyRecipes(30);

describe("span warnings", () => {
  it("all recipes fridgeDays=0 with fewer cooking days -> LEFTOVER_IMPOSSIBLE with explanation", () => {
    const fresh = FIXTURES.map((r) => ({ ...r, fridgeDays: 0 }));
    const res = generatePlans(planRequest({ recipes: fresh, mealTypes: ["dinner"], cookingDates: TTS }));
    expect(res.warnings).toContain("LEFTOVER_IMPOSSIBLE");
    expect(res.notes.find((n) => n.code === "LEFTOVER_IMPOSSIBLE")!.message).toMatch(/fridgeDays/);
    for (const p of res.plans) expect(p.meals.filter((m) => m.type === "leftover")).toHaveLength(0);
  });

  it("5+ day span with few long-keeping recipes -> SPAN_TOO_LONG_LIMITED_OPTIONS with span info", () => {
    const keep = FIXTURES.map((r) => ({ ...r, fridgeDays: 6 }));
    const res = generatePlans(planRequest({ recipes: keep, mealTypes: ["dinner"], cookingDates: [MON, SAT] }));
    expect(res.warnings).toContain("SPAN_TOO_LONG_LIMITED_OPTIONS");
    const note = res.notes.find((n) => n.code === "SPAN_TOO_LONG_LIMITED_OPTIONS")!;
    expect(note.cookDate).toBe(MON);
    expect(note.dates).toEqual(WEEK.slice(0, 5));
  });

  it("maxCookMinutesPerDay is per cooking day and reported per day", () => {
    const res = generatePlans(planRequest({ recipes: recipes30, cookingDates: TTS, maxCookMinutesPerDay: 45 }));
    for (const p of res.plans) {
      const over = p.days.filter((d) => d.estimatedCookingMinutes > 45);
      if (over.length > 0) expect(p.warnings).toContain("COOKING_TIME_OVER_LIMIT");
      else expect(p.warnings).not.toContain("COOKING_TIME_OVER_LIMIT");
    }
  });
});
