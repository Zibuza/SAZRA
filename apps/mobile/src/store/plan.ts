import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlanRequest } from "@sazra/core";
import type { BasketResult, Demand } from "../../../../packages/core/src/pricing/basket";
import type { BudgetResult } from "../../../../packages/core/src/planner/budget";
import { evaluateBudget } from "../../../../packages/core/src/planner/budget";
import type { MealSlotType, PlanDay, PlanSummary, UncoveredDay, WeightProfile } from "../../../../packages/core/src/planner/search";
import type { Recipe } from "../../../../packages/core/src/recipes/schema";
import type { SwapCandidate } from "../../../../packages/core/src/planner/swap";

export interface SerializedCookSlot {
  /** engine cook slot id; absent on revisions saved before S6.6 */
  id?: string;
  date: string;
  mealType: string;
  recipeId: string;
  recipeTitle_ka: string;
  recipeTitle_en: string;
  servings: number;
  /** eating dates the batch feeds (S6.6+) */
  feeds?: string[];
  /** meal types the batch is eaten as (S6.6+) */
  eatenAs?: string[];
  type?: "fresh" | "quick";
}

/** Swap key of a cook slot: its id, or "date|mealType" for slots saved before ids existed */
export function cookSlotKey(s: SerializedCookSlot): string {
  return s.id ?? `${s.date}|${s.mealType}`;
}

/** One eaten meal: fresh = cooked that day, leftover = cooked on cookDate, quick = no-cook or quick breakfast */
export interface SerializedMeal {
  date: string;
  mealType: string;
  recipeId: string;
  recipeTitle_ka: string;
  recipeTitle_en: string;
  type: MealSlotType;
  cookDate: string;
  cookSlotId: string;
  scaledServings: number;
}

export interface PlanRevision {
  id: string;
  createdAt: string;
  request: PlanRequest;
  profile: WeightProfile;
  cookSlots: SerializedCookSlot[];
  /** absent on revisions saved before S6.6: the week view then falls back to cookSlots */
  meals?: SerializedMeal[];
  days?: PlanDay[];
  summary?: PlanSummary;
  /** eating days the chosen cooking days cannot feed (S6.9+); absent on older revisions */
  uncoveredDays?: UncoveredDay[];
  basket: BasketResult;
  budget: BudgetResult;
  warnings: string[];
  /** Demands passed to priceBasket; stored for reprice (S7.2+). Absent on older revisions. */
  basketDemands?: Demand[];
}

interface PlanState {
  savedPlan: PlanRequest | null;
  currentRevision: PlanRevision | null;
  previousRevision: PlanRevision | null;
  alternatives: PlanRevision[];
  selectedAlternativeIndex: number;
  _hasHydrated: boolean;
  savePlan: (request: PlanRequest) => void;
  saveRevision: (revision: PlanRevision) => void;
  saveAlternatives: (revisions: PlanRevision[]) => void;
  selectAlternative: (index: number) => void;
  applySwap: (slotKey: string, candidate: SwapCandidate, fullRecipe: Recipe) => void;
  undoSwap: () => void;
  clearPlan: () => void;
  setHasHydrated: (val: boolean) => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => ({
      savedPlan: null,
      currentRevision: null,
      previousRevision: null,
      alternatives: [],
      selectedAlternativeIndex: 0,
      _hasHydrated: false,
      savePlan: (request) => set({ savedPlan: request }),
      saveRevision: (revision) => set({ currentRevision: revision }),
      saveAlternatives: (revisions) =>
        set({ alternatives: revisions, selectedAlternativeIndex: 0, currentRevision: revisions[0] ?? null, previousRevision: null }),
      selectAlternative: (index) =>
        set((state) => ({
          selectedAlternativeIndex: index,
          currentRevision: state.alternatives[index] ?? state.currentRevision,
          previousRevision: null,
        })),
      applySwap: (slotKey, candidate, fullRecipe) => {
        const current = get().currentRevision;
        if (!current) return;

        const swapped = { recipeId: fullRecipe.id, recipeTitle_ka: fullRecipe.title_ka, recipeTitle_en: fullRecipe.title_en };
        const swappedIds = new Set<string>();
        const newCookSlots: SerializedCookSlot[] = current.cookSlots.map((s) => {
          if (cookSlotKey(s) !== slotKey) return s;
          if (s.id) swappedIds.add(s.id);
          return { ...s, ...swapped };
        });
        // every meal eaten from the swapped batch (fresh and its leftovers) shows the new recipe
        const newMeals = current.meals?.map((m) => (swappedIds.has(m.cookSlotId) ? { ...m, ...swapped } : m));

        const contingencyTetri = Math.round(
          candidate.basket.knownSubtotalTetri * (current.request.contingencyPercent / 100),
        );
        const newBudget = evaluateBudget(candidate.basket, current.request.budgetTetri, contingencyTetri);

        const newRevision: PlanRevision = {
          id: `${current.id}-swap-${Date.now()}`,
          createdAt: new Date().toISOString(),
          request: current.request,
          profile: current.profile,
          cookSlots: newCookSlots,
          meals: newMeals,
          days: current.days,
          summary: current.summary,
          uncoveredDays: current.uncoveredDays,
          basket: candidate.basket,
          budget: newBudget,
          warnings: current.warnings,
        };

        set({ previousRevision: current, currentRevision: newRevision });
      },
      undoSwap: () => {
        const prev = get().previousRevision;
        if (!prev) return;
        set({ currentRevision: prev, previousRevision: null });
      },
      clearPlan: () => set({ savedPlan: null, currentRevision: null, previousRevision: null, alternatives: [], selectedAlternativeIndex: 0 }),
      setHasHydrated: (val) => set({ _hasHydrated: val }),
    }),
    {
      name: "saved-plan",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        savedPlan: state.savedPlan,
        currentRevision: state.currentRevision,
        previousRevision: state.previousRevision,
        alternatives: state.alternatives,
        selectedAlternativeIndex: state.selectedAlternativeIndex,
      }),
      onRehydrateStorage: () => () => {
        usePlanStore.getState().setHasHydrated(true);
      },
    },
  ),
);
