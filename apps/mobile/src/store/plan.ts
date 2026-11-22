import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PlanRequest } from "@sazra/core";

interface PlanState {
  savedPlan: PlanRequest | null;
  savePlan: (request: PlanRequest) => void;
  clearPlan: () => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set) => ({
      savedPlan: null,
      savePlan: (request) => set({ savedPlan: request }),
      clearPlan: () => set({ savedPlan: null }),
    }),
    {
      name: "saved-plan",
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
