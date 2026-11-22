import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { consumePantryBatches } from "../../../../packages/core/src/planner/pantry";
import type { ConsumeOutcome, PantryBatch } from "../../../../packages/core/src/planner/pantry";

export interface StoredPantryBatch {
  id: string;
  ingredientId: string;
  qty: number | null;
  unit: "g" | "ml" | "pcs";
  confirmed: boolean;
  expiresAt: string; // ISO date YYYY-MM-DD
  addedAt: string;   // ISO datetime
}

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function toCoreBatch(b: StoredPantryBatch): PantryBatch {
  return {
    ingredientId: b.ingredientId,
    qty: b.qty,
    confirmed: b.confirmed,
    expiresAt: new Date(b.expiresAt),
  };
}

interface PantryStoreState {
  batches: StoredPantryBatch[];
  cookedSlotIds: string[];
  _hasHydrated: boolean;
  addBatch: (input: Omit<StoredPantryBatch, "id" | "addedAt">) => void;
  updateBatch: (id: string, updates: Partial<Omit<StoredPantryBatch, "id">>) => void;
  deleteBatch: (id: string) => void;
  consumeIngredient: (ingredientId: string, qty: number) => ConsumeOutcome;
  /** Idempotent: if slotId already cooked, returns ok:true without consuming. */
  markCooked: (
    slotId: string,
    consumptions: { ingredientId: string; qty: number }[],
  ) => { ok: boolean; error?: string };
  clearAll: () => void;
  setHasHydrated: (val: boolean) => void;
}

export const usePantryStore = create<PantryStoreState>()(
  persist(
    (set, get) => ({
      batches: [],
      cookedSlotIds: [],
      _hasHydrated: false,

      addBatch: (input) =>
        set((s) => ({
          batches: [...s.batches, { ...input, id: uid(), addedAt: new Date().toISOString() }],
        })),

      updateBatch: (id, updates) =>
        set((s) => ({
          batches: s.batches.map((b) => (b.id === id ? { ...b, ...updates } : b)),
        })),

      deleteBatch: (id) =>
        set((s) => ({ batches: s.batches.filter((b) => b.id !== id) })),

      consumeIngredient: (ingredientId, qty) => {
        const { batches } = get();
        const coreBatches = batches.map(toCoreBatch);
        const outcome = consumePantryBatches(coreBatches, ingredientId, qty, new Date());
        if (!outcome.ok) return outcome;
        // Map updated core batches back to stored batches (qty may have changed)
        const updated = batches.map((b, i) => ({ ...b, qty: outcome.batches[i].qty }));
        set({ batches: updated });
        return outcome;
      },

      markCooked: (slotId, consumptions) => {
        const { cookedSlotIds, batches } = get();
        if (cookedSlotIds.includes(slotId)) return { ok: true };

        const coreBatches = batches.map(toCoreBatch);
        const now = new Date();

        // Check all consumptions are possible before mutating
        for (const { ingredientId, qty } of consumptions) {
          const check = consumePantryBatches(coreBatches, ingredientId, qty, now);
          if (!check.ok) {
            return {
              ok: false,
              error: `INSUFFICIENT:${ingredientId}:available=${check.available}`,
            };
          }
        }

        // Apply consumptions sequentially
        let currentCoreBatches = coreBatches;
        for (const { ingredientId, qty } of consumptions) {
          const result = consumePantryBatches(currentCoreBatches, ingredientId, qty, now);
          if (!result.ok) return { ok: false, error: `INSUFFICIENT:${ingredientId}` };
          currentCoreBatches = result.batches;
        }

        // Write back: preserve stored fields, only update qty
        const updatedBatches = batches.map((b, i) => ({
          ...b,
          qty: currentCoreBatches[i].qty,
        }));

        set({ batches: updatedBatches, cookedSlotIds: [...cookedSlotIds, slotId] });
        return { ok: true };
      },

      clearAll: () => set({ batches: [], cookedSlotIds: [] }),

      setHasHydrated: (val) => set({ _hasHydrated: val }),
    }),
    {
      name: "pantry-store",
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
