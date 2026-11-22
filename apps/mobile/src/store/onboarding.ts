import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Language } from "../i18n";

export interface OnboardingDraft {
  language: Language;
  city: string | null;
  branchId: string | null;
  adults: number;
  children: number;
  mealTypes: string[];
  eatingDays: number[];
  cookingDays: number[];
  leftovers: boolean;
  kitchen: {
    stove: boolean;
    oven: boolean;
    microwave: boolean;
    fridge: boolean;
    freezer: boolean;
    airFryer: boolean;
  };
  diets: string[];
  cuisinePreferences: string[];
  maxCookingMinutes: number | null;
  allergies: string[];
  allergyStrictMode: boolean;
  dislikes: Array<{ ingredientId: string; level: "never" | "avoid" }>;
  budgetTetri: number | null;
  contingencyPercent: number;
}

interface OnboardingState {
  draft: OnboardingDraft;
  setField: <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) => void;
  reset: () => void;
}

const defaultDraft: OnboardingDraft = {
  language: "ka",
  city: null,
  branchId: null,
  adults: 2,
  children: 0,
  mealTypes: [],
  eatingDays: [],
  cookingDays: [],
  leftovers: true,
  kitchen: {
    stove: true,
    oven: false,
    microwave: false,
    fridge: true,
    freezer: false,
    airFryer: false,
  },
  diets: [],
  cuisinePreferences: [],
  maxCookingMinutes: null,
  allergies: [],
  allergyStrictMode: true,
  dislikes: [],
  budgetTetri: null,
  contingencyPercent: 10,
};

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      draft: defaultDraft,
      setField: (key, value) =>
        set((state) => ({ draft: { ...state.draft, [key]: value } })),
      reset: () => set({ draft: defaultDraft }),
    }),
    {
      name: "onboarding-draft",
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        const p = persisted as Partial<OnboardingState> | undefined;
        return {
          ...current,
          draft: { ...current.draft, ...(p?.draft ?? {}) },
        };
      },
    }
  )
);
