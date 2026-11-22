import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlanRequest } from "@sazra/core";
import type { BasketResult } from "../../../../packages/core/src/pricing/basket";
import type { BudgetResult } from "../../../../packages/core/src/planner/budget";
import { evaluateBudget } from "../../../../packages/core/src/planner/budget";
import type { WeightProfile } from "../../../../packages/core/src/planner/search";
import type { Recipe } from "../../../../packages/core/src/recipes/schema";
import type { SwapCandidate } from "../../../../packages/core/src/planner/swap";

export interface SerializedCookSlot {
  date: string;
  mealType: string;
  recipeId: string;
  recipeTitle_ka: string;
  recipeTitle_en: string;
  servings: number;
}

export interface PlanRevision {
  id: string;
  createdAt: string;
  request: PlanRequest;
  profile: WeightProfile;
  cookSlots: SerializedCookSlot[];
  basket: BasketResult;
  budget: BudgetResult;
  warnings: string[];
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

        const newCookSlots: SerializedCookSlot[] = current.cookSlots.map((s) => {
          if (`${s.date}|${s.mealType}` === slotKey) {
            return {
              ...s,
              recipeId: fullRecipe.id,
              recipeTitle_ka: fullRecipe.title_ka,
              recipeTitle_en: fullRecipe.title_en,
            };
          }
          return s;
        });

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
