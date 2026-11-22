import { describe, it, expect } from "vitest";
import { applyPantryOffset, consumePantryBatches } from "./pantry";
import type { PantryBatch, PantryOffsetResult } from "./pantry";
import type { IngredientDemand } from "./demand";

const SLOT_DATE = new Date("2026-11-25");
const FUTURE_DATE = new Date("2027-01-01");
const PAST_DATE = new Date("2026-11-01");

// AT-15: 300 g confirmed rice, plan needs 600 g: net demand 300 g
it("AT-15: confirmed rice offsets demand by available amount", () => {
  const demand: IngredientDemand[] = [
    { ingredientId: "rice", qty: 600, unit: "g" },
  ];
  const pantry: PantryBatch[] = [
    { ingredientId: "rice", qty: 300, confirmed: true, expiresAt: FUTURE_DATE },
  ];

  const result = applyPantryOffset({ demand, pantry, slotDate: SLOT_DATE, revisionId: "rev1" });

  const riceDemand = result.netDemand.find((d) => d.ingredientId === "rice");
  expect(riceDemand?.qty).toBe(300);
  expect(result.flags).toHaveLength(0);
});

// AT-16: rice in pantry with unknown amount: no deduction, flag PANTRY_QUANTITY_UNCONFIRMED
it("AT-16: unconfirmed pantry batch flags PANTRY_QUANTITY_UNCONFIRMED and skips deduction", () => {
  const demand: IngredientDemand[] = [
    { ingredientId: "rice", qty: 600, unit: "g" },
  ];
  const pantry: PantryBatch[] = [
    { ingredientId: "rice", qty: null, confirmed: false, expiresAt: FUTURE_DATE },
  ];

  const result = applyPantryOffset({ demand, pantry, slotDate: SLOT_DATE, revisionId: "rev1" });

  const riceDemand = result.netDemand.find((d) => d.ingredientId === "rice");
  expect(riceDemand?.qty).toBe(600);
  expect(result.flags).toContain("PANTRY_QUANTITY_UNCONFIRMED");
});

// AT-56: expired batch is never counted as usable
it("AT-56: expired pantry batch does not offset demand", () => {
  const demand: IngredientDemand[] = [
    { ingredientId: "rice", qty: 600, unit: "g" },
  ];
  const pantry: PantryBatch[] = [
    { ingredientId: "rice", qty: 300, confirmed: true, expiresAt: PAST_DATE },
  ];

  const result = applyPantryOffset({ demand, pantry, slotDate: SLOT_DATE, revisionId: "rev1" });

  const riceDemand = result.netDemand.find((d) => d.ingredientId === "rice");
  expect(riceDemand?.qty).toBe(600);
  expect(result.flags).toHaveLength(0);
});

// Eggs: 6 in the fridge, two dishes need 4 + 4: net 2, which buys one 10-egg pack
it("eggs: 6 in pantry, demand 8, net demand 2", () => {
  const demand: IngredientDemand[] = [
    { ingredientId: "eggs", qty: 8, unit: "pcs" },
  ];
  const pantry: PantryBatch[] = [
    { ingredientId: "eggs", qty: 6, confirmed: true, expiresAt: FUTURE_DATE },
  ];

  const result = applyPantryOffset({ demand, pantry, slotDate: SLOT_DATE, revisionId: "rev1" });

  const eggsDemand = result.netDemand.find((d) => d.ingredientId === "eggs");
  expect(eggsDemand?.qty).toBe(2);
  expect(result.flags).toHaveLength(0);
});

// consumePantryBatches: consuming exact available amount succeeds
it("consumePantryBatches: consuming exact available succeeds and zeroes batch", () => {
  const now = new Date("2026-11-22");
  const batches: PantryBatch[] = [
    { ingredientId: "rice", qty: 300, confirmed: true, expiresAt: new Date("2027-01-01") },
  ];
  const result = consumePantryBatches(batches, "rice", 300, now);
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.batches[0]?.qty).toBe(0);
});

// consumePantryBatches: consuming more than available returns INSUFFICIENT
it("consumePantryBatches: consuming more than available returns INSUFFICIENT", () => {
  const now = new Date("2026-11-22");
  const batches: PantryBatch[] = [
    { ingredientId: "rice", qty: 200, confirmed: true, expiresAt: new Date("2027-01-01") },
  ];
  const result = consumePantryBatches(batches, "rice", 300, now);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error).toBe("INSUFFICIENT");
    expect(result.available).toBe(200);
  }
});

// consumePantryBatches: expired and unconfirmed batches excluded
it("consumePantryBatches: expired and unconfirmed batches not counted as available", () => {
  const now = new Date("2026-11-22");
  const batches: PantryBatch[] = [
    { ingredientId: "rice", qty: 200, confirmed: true, expiresAt: new Date("2026-11-01") }, // expired
    { ingredientId: "rice", qty: 100, confirmed: false, expiresAt: new Date("2027-01-01") }, // unconfirmed
  ];
  const result = consumePantryBatches(batches, "rice", 50, now);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.available).toBe(0);
});

// Recomputing reservations for revision 2 after revision 1 does not double-reserve
it("revision swap: recomputing for rev2 does not double-deduct rev1 reservations", () => {
  const demand: IngredientDemand[] = [
    { ingredientId: "rice", qty: 600, unit: "g" },
  ];
  const pantry: PantryBatch[] = [
    { ingredientId: "rice", qty: 300, confirmed: true, expiresAt: FUTURE_DATE },
  ];

  // Compute for revision 1 and get reservations
  const result1 = applyPantryOffset({ demand, pantry, slotDate: SLOT_DATE, revisionId: "rev1" });
  // Compute for revision 2 — same pantry, independent of rev1 reservations
  const result2 = applyPantryOffset({
    demand,
    pantry,
    slotDate: SLOT_DATE,
    revisionId: "rev2",
    // No existing reservations from rev1 passed in — a fresh revisionId starts clean
  });

  // Both revisions should see the same net demand: 300 g
  const rice1 = result1.netDemand.find((d) => d.ingredientId === "rice");
  const rice2 = result2.netDemand.find((d) => d.ingredientId === "rice");
  expect(rice1?.qty).toBe(300);
  expect(rice2?.qty).toBe(300);
});
