import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlanRequest } from "@sazra/core";
import type { BasketResult } from "../../../../packages/core/src/pricing/basket";
import type { BudgetResult } from "../../../../packages/core/src/planner/budget";
import type { WeightProfile } from "../../../../packages/core/src/planner/search";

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
  _hasHydrated: boolean;
  savePlan: (request: PlanRequest) => void;
  saveRevision: (revision: PlanRevision) => void;
  clearPlan: () => void;
  setHasHydrated: (val: boolean) => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set) => ({
      savedPlan: null,
      currentRevision: null,
      _hasHydrated: false,
      savePlan: (request) => set({ savedPlan: request }),
      saveRevision: (revision) => set({ currentRevision: revision }),
      clearPlan: () => set({ savedPlan: null, currentRevision: null }),
      setHasHydrated: (val) => set({ _hasHydrated: val }),
    }),
    {
      name: "saved-plan",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        savedPlan: state.savedPlan,
        currentRevision: state.currentRevision,
      }),
      onRehydrateStorage: () => () => {
        usePlanStore.getState().setHasHydrated(true);
      },
    },
  ),
);
