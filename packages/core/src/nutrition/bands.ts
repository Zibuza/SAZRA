import type { RecipeNutrition } from "./compute";

/** Standalone meal bands per adult serving (docs/phase2/architecture-ai.md, "Nutrition"). */
export const SLOT_BANDS = {
  breakfast: { minKcal: 250, maxKcal: 750, minProteinG: 8, maxSaltG: 2 },
  lunch: { minKcal: 400, maxKcal: 950, minProteinG: 15, maxSaltG: 2 },
  dinner: { minKcal: 400, maxKcal: 950, minProteinG: 15, maxSaltG: 2 },
} as const;

export type BandSlot = keyof typeof SLOT_BANDS;

export interface SlotFit {
  inBand: boolean;
  kcalStatus: "low" | "ok" | "high";
  proteinWarn: boolean;
  saltWarn: boolean;
}

export function isBandSlot(slot: string): slot is BandSlot {
  return Object.prototype.hasOwnProperty.call(SLOT_BANDS, slot);
}

/** An unknown protein or salt value warns: it cannot be shown to meet the guide. */
export function slotFit(n: RecipeNutrition, slot: BandSlot): SlotFit {
  const band = SLOT_BANDS[slot];
  const kcalStatus = n.kcal < band.minKcal ? "low" : n.kcal > band.maxKcal ? "high" : "ok";
  return {
    inBand: kcalStatus === "ok",
    kcalStatus,
    proteinWarn: n.proteinG === null || n.proteinG < band.minProteinG,
    saltWarn: n.saltG === null || n.saltG > band.maxSaltG,
  };
}
