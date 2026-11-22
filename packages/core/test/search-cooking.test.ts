import { describe, it, expect } from "vitest";
import { generatePlans } from "../src/planner/search";
import type { PlanOption } from "../src/planner/search";
import { computeDemand } from "../src/planner/demand";
import type { Recipe } from "../src/recipes/schema";
import { FIXTURES, HOUSEHOLD, WEEK, planRequest, manyRecipes, fx } from "./fixtures/plan-fixtures";

const [MON, TUE, , THU, , SAT, SUN] = WEEK as [string, string, string, string, string, string, string];
const NEXT_MON = "2026-11-30";
const TTS = [TUE, THU, SAT];

const recipes30 = manyRecipes(30);
const byId = (rs: Recipe[]) => new Map(rs.map((r) => [r.id, r]));
const ids30 = byId(recipes30);
const tts = generatePlans(planRequest({ recipes: recipes30, cookingDates: TTS }));
const ttsDinner = generatePlans(planRequest({ recipes: recipes30, cookingDates: TTS, mealTypes: ["dinner"] }));

const isQuick = (r: Recipe, mealType: string) => r.noCook === true || (mealType === "breakfast" && r.activeMin <= 15);
const slotOf = (p: PlanOption, id: string | undefined) => p.cookSlots.find((c) => c.id === id);
/** latest cooking date on or before d */
const spanStart = (d: string, cooking: string[]) => [...cooking].sort().filter((c) => c <= d).pop();

describe("cooking spans", () => {
  it("T1: Tue+Thu+Sat cooking, 7 eating days: non-cooking days only have leftover or quick meals", () => {
    expect(tts.plans).toHaveLength(3);
    for (const p of tts.plans) {
      expect(p.meals).toHaveLength(21);
      for (const m of p.meals.filter((x) => !TTS.includes(x.date))) {
        expect(m.type).not.toBe("fresh");
        if (m.type === "quick") expect(isQuick(ids30.get(m.recipeId)!, m.mealType)).toBe(true);
        if (m.mealType === "dinner" && m.type === "quick") expect(ids30.get(m.recipeId)!.noCook).toBe(true);
      }
    }
  });

  it("days before the first cooking day roll into the last span (Sat feeds Sat, Sun, Mon)", () => {
    for (const p of tts.plans) {
      expect(p.meals.some((m) => m.date === MON)).toBe(false);
      expect(p.meals.some((m) => m.date === NEXT_MON)).toBe(true);
      expect(p.spans.map((s) => s.dates)).toEqual([[TUE, WEEK[2]], [THU, WEEK[4]], [SAT, SUN, NEXT_MON]]);
    }
  });

  it("T2: leftover meals reference their source cooking slot on the span's cooking day", () => {
    for (const p of tts.plans) {
      const leftovers = p.meals.filter((m) => m.type === "leftover");
      expect(leftovers.length).toBeGreaterThan(0);
      for (const m of leftovers) {
        const cs = slotOf(p, m.sourceCookSlotId)!;
        expect(cs).toBeDefined();
        expect(cs.recipe.id).toBe(m.recipeId);
        expect(cs.date).toBe(m.cookDate);
        expect(cs.date < m.date).toBe(true);
        expect(cs.date).toBe(spanStart(m.date, TTS));
        expect(cs.feeds).toContain(m.date);
      }
    }
  });

  it("T3: a fridgeDays=1 recipe is never cooked on a day feeding a 3-day span", () => {
    const short = fx("short_keep", { activeMin: 5, fridgeDays: 1, ings: [["rice", 100]] });
    const res = generatePlans(planRequest({ recipes: [...FIXTURES, short], mealTypes: ["dinner"], cookingDates: TTS }));
    expect(res.plans.length).toBeGreaterThan(0);
    let usedElsewhere = false;
    for (const p of res.plans) {
      expect(p.spans.find((s) => s.cookDate === SAT)!.dates).toHaveLength(3);
      for (const cs of p.cookSlots.filter((c) => c.recipe.id === "short_keep")) {
        expect(cs.date).not.toBe(SAT);
        usedElsewhere = true;
      }
    }
    expect(usedElsewhere).toBe(true); // cheap and easy: it is picked where the span allows it
  });

  it("T4: breakfast on a non-cooking day can be a quick fresh recipe", () => {
    // fridgeDays=0: these breakfasts cannot be cooked ahead or reheated, only made fresh that morning
    const oats = [1, 2, 3].map((i) => fx(`bf_oats${i}`, { mealSlots: ["breakfast"], activeMin: 10, fridgeDays: 0, protein: "none", ings: [["cornflour", 100]] }));
    const dinners = FIXTURES.filter((r) => !r.mealSlots.includes("breakfast"));
    const res = generatePlans(planRequest({ recipes: [...dinners, ...oats], mealTypes: ["breakfast", "dinner"], cookingDates: TTS }));
    expect(res.plans).toHaveLength(3);
    for (const p of res.plans) {
      const quick = p.meals.filter((m) => m.mealType === "breakfast" && !TTS.includes(m.date) && m.type === "quick");
      expect(quick.length).toBeGreaterThan(0);
      for (const m of quick) {
        expect(m.cookDate).toBe(m.date);
        expect(slotOf(p, m.cookSlotId)!.date).toBe(m.date);
        expect(slotOf(p, m.cookSlotId)!.recipe.activeMin).toBeLessThanOrEqual(15);
      }
    }
  });

  it("T5: leftover days add no ingredient demand; everything is bought on the cooking day", () => {
    for (const p of [...tts.plans, ...ttsDinner.plans]) {
      expect(p.demands).toEqual(computeDemand(p.cookSlots));
      expect(p.cookSlots.reduce((s, c) => s + c.servings, 0)).toBe(p.meals.length * 2);
      for (const cs of p.cookSlots) if (!TTS.includes(cs.date)) expect(cs.type).toBe("quick");
      for (const m of p.meals.filter((x) => x.type === "leftover")) {
        expect(p.cookSlots.some((c) => c.date === m.date && c.recipe.id === m.recipeId)).toBe(false);
      }
      // one batch, scaled: lobio cooked Tue and eaten Tue+Wed is a single cook slot of 4 servings
      for (const cs of p.cookSlots) expect(cs.servings).toBe(cs.feeds.length * 2);
    }
  });

  it("T6: one cooking day for 7 eating days works with long-keeping recipes", () => {
    const keep = manyRecipes(20).map((r) => ({ ...r, fridgeDays: 6 }));
    const res = generatePlans(planRequest({ recipes: keep, mealTypes: ["dinner"], cookingDates: [MON] }));
    expect(res.plans).toHaveLength(3);
    const ids = byId(keep);
    for (const p of res.plans) {
      expect(p.meals).toHaveLength(7);
      expect(p.spans).toEqual([{ cookDate: MON, dates: WEEK, days: 7 }]);
      for (const m of p.meals) if (!ids.get(m.recipeId)!.noCook) expect(m.cookDate).toBe(MON);
    }
  });

  it("T7: cooking every eating day produces zero leftover slots", () => {
    for (const res of [generatePlans(planRequest({ recipes: recipes30, cookingDates: WEEK })), generatePlans(planRequest())]) {
      for (const p of res.plans) {
        expect(p.meals.filter((m) => m.type === "leftover")).toHaveLength(0);
        for (const m of p.meals) expect(m.cookDate).toBe(m.date);
        expect(p.days.every((d) => d.isCookingDay)).toBe(true);
      }
    }
  });

  it("T8: no fridge disables leftovers and warns when cooking days < eating days", () => {
    const household = { ...HOUSEHOLD, hasFridge: false };
    const res = generatePlans(planRequest({ recipes: recipes30, cookingDates: TTS, household }));
    expect(res.warnings).toContain("NO_FRIDGE_COOKING_DAYS_SHORT");
    expect(res.notes.some((n) => n.code === "NO_FRIDGE_COOKING_DAYS_SHORT" && n.message.length > 0)).toBe(true);
    for (const p of res.plans) {
      for (const m of p.meals) {
        expect(m.type).not.toBe("leftover");
        expect(m.cookDate).toBe(m.date);
        if (!TTS.includes(m.date)) expect(isQuick(ids30.get(m.recipeId)!, m.mealType)).toBe(true);
      }
    }
    const daily = generatePlans(planRequest({ recipes: recipes30, cookingDates: WEEK, household }));
    expect(daily.warnings).not.toContain("NO_FRIDGE_COOKING_DAYS_SHORT");
  });

  it("T9: asymmetric cooking days Mon, Tue, Sat give spans of 1, 4 and 2 days", () => {
    const res = generatePlans(planRequest({ recipes: recipes30, mealTypes: ["dinner"], cookingDates: [MON, TUE, SAT] }));
    for (const p of res.plans) {
      expect(p.spans.map((s) => s.days)).toEqual([1, 4, 2]);
      expect(p.spans.map((s) => s.cookDate)).toEqual([MON, TUE, SAT]);
      for (const m of p.meals) if (m.type === "leftover") expect(m.cookDate).toBe(spanStart(m.date, [MON, TUE, SAT]));
    }
  });

  it("T10: every slot carries type and scaledServings; every day carries cooking-day fields", () => {
    for (const p of tts.plans) {
      for (const m of p.meals) {
        expect(["fresh", "leftover", "quick"]).toContain(m.type);
        expect(m.scaledServings).toBeGreaterThan(0);
        expect(slotOf(p, m.cookSlotId)).toBeDefined();
        if (m.type === "leftover") expect(m.sourceCookSlotId).toBe(m.cookSlotId);
        else expect(m.sourceCookSlotId).toBeUndefined();
        expect(m.scaledServings).toBe(slotOf(p, m.cookSlotId)!.servings);
      }
      expect(p.days.map((d) => d.date)).toEqual([TUE, WEEK[2], THU, WEEK[4], SAT, SUN, NEXT_MON]);
      for (const d of p.days) {
        expect(d.isCookingDay).toBe(TTS.includes(d.date));
        expect(typeof d.estimatedCookingMinutes).toBe("number");
        expect(typeof d.spans).toBe("string");
        if (d.isCookingDay) expect(d.spans.split(",")).toContain(d.date);
        else expect(d.spans).toBe("");
      }
      expect(p.summary.totalCookingDays).toBe(3);
      expect(p.summary.distinctRecipes).toBe(new Set(p.meals.map((m) => m.recipeId)).size);
    }
  });

  it("T11: total cooking minutes counts cooked batches only, never leftovers", () => {
    expect(tts.plans.some((p) => p.meals.some((m) => m.kind === "leftover"))).toBe(true);
    for (const p of tts.plans) {
      const batchMin = p.cookSlots.reduce((s, c) => s + c.recipe.activeMin, 0);
      const perMealMin = p.meals.reduce((s, m) => s + ids30.get(m.recipeId)!.activeMin, 0);
      const firstEatenMin = p.meals.filter((m) => m.kind === "cook").reduce((s, m) => s + ids30.get(m.recipeId)!.activeMin, 0);
      const reheats = p.meals.filter((m) => m.kind === "leftover").length;
      expect(p.summary.totalCookingMinutes).toBe(batchMin);
      expect(p.days.reduce((s, d) => s + d.estimatedCookingMinutes, 0)).toBe(batchMin);
      expect(batchMin).toBe(firstEatenMin);
      if (reheats > 0) expect(batchMin).toBeLessThan(perMealMin);
      expect(p.summary.totalCookingHours).toBe(Math.round(batchMin / 6) / 10);
      expect(p.summary.avgCookingMinutesPerCookingDay).toBe(Math.round(batchMin / p.summary.totalCookingDays));
      for (const d of p.days.filter((x) => !x.isCookingDay)) {
        const quickMin = p.cookSlots.filter((c) => c.date === d.date).reduce((s, c) => s + c.recipe.activeMin, 0);
        expect(d.estimatedCookingMinutes).toBe(quickMin);
      }
    }
  });

  it("T12: a 3-day span gets at least 2 different dinner recipes", () => {
    for (const p of [...tts.plans, ...ttsDinner.plans]) {
      const dinners = p.meals.filter((m) => m.mealType === "dinner" && [SAT, SUN, NEXT_MON].includes(m.date));
      expect(dinners).toHaveLength(3);
      expect(new Set(dinners.map((m) => m.recipeId)).size).toBeGreaterThanOrEqual(2);
    }
  });
});
