import { describe, it, expect } from "vitest";
import { validateSchedule } from "./schedule-validation";

describe("validateSchedule", () => {
  it("T1: eating days without cooking days is an error", () => {
    const r = validateSchedule({ eatingDays: [0, 1, 2], cookingDays: [], leftovers: true });
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe("NO_COOKING");
  });

  it("T2: eating Mon-Fri, cooking Fri, leftovers on → Mon-Thu uncovered", () => {
    const r = validateSchedule({
      eatingDays: [0, 1, 2, 3, 4],
      cookingDays: [4],
      leftovers: true,
    });
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe("EATING_BEFORE_FIRST_COOK");
    if (r.error?.code === "EATING_BEFORE_FIRST_COOK") {
      expect(r.error.uncoveredDays).toEqual([0, 1, 2, 3]);
      expect(r.error.firstCookingDay).toBe(4);
    }
  });

  it("T3: eating Mon-Wed, cooking Mon, leftovers on → valid", () => {
    const r = validateSchedule({ eatingDays: [0, 1, 2], cookingDays: [0], leftovers: true });
    expect(r.ok).toBe(true);
    expect(r.error).toBeUndefined();
  });

  it("T4: eating Mon/Wed/Fri, cooking Mon, leftovers off → Wed and Fri mismatch", () => {
    const r = validateSchedule({ eatingDays: [0, 2, 4], cookingDays: [0], leftovers: false });
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe("LEFTOVERS_OFF_MISMATCH");
    if (r.error?.code === "LEFTOVERS_OFF_MISMATCH") {
      expect(r.error.mismatchDays).toEqual([2, 4]);
    }
  });

  it("T5: eating Mon/Wed/Fri, cooking Mon/Wed/Fri, leftovers off → valid", () => {
    const r = validateSchedule({
      eatingDays: [0, 2, 4],
      cookingDays: [0, 2, 4],
      leftovers: false,
    });
    expect(r.ok).toBe(true);
    expect(r.error).toBeUndefined();
  });

  it("T6: no eating days → error", () => {
    const r = validateSchedule({ eatingDays: [], cookingDays: [0, 2], leftovers: true });
    expect(r.ok).toBe(false);
    expect(r.error?.code).toBe("NO_EATING");
  });

  it("gap warning: cooking only Mon, leftovers on, eating Mon → long gap warning", () => {
    const r = validateSchedule({ eatingDays: [0], cookingDays: [0], leftovers: true });
    expect(r.ok).toBe(true);
    expect(r.warning?.code).toBe("LONG_GAP");
  });

  it("no gap warning: cooking Mon/Wed/Fri", () => {
    const r = validateSchedule({
      eatingDays: [0, 2, 4],
      cookingDays: [0, 2, 4],
      leftovers: true,
    });
    expect(r.ok).toBe(true);
    expect(r.warning).toBeUndefined();
  });
});
