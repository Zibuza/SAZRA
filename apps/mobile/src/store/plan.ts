import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlanRequest } from "@sazra/core";

interface PlanState {
  savedPlan: PlanRequest | null;
  _hasHydrated: boolean;
  savePlan: (request: PlanRequest) => void;
  clearPlan: () => void;
  setHasHydrated: (val: boolean) => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set) => ({
      savedPlan: null,
      _hasHydrated: false,
      savePlan: (request) => set({ savedPlan: request }),
      clearPlan: () => set({ savedPlan: null }),
      setHasHydrated: (val) => set({ _hasHydrated: val }),
    }),
    {
      name: "saved-plan",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ savedPlan: state.savedPlan }),
      onRehydrateStorage: () => () => {
        usePlanStore.getState().setHasHydrated(true);
      },
    },
  ),
);
