import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { rebuildSession } from "../../../../packages/core/src/shopping/session";
import type { ShoppingEvent, ShoppingSessionState } from "../../../../packages/core/src/shopping/session";

interface ShoppingState {
  events: ShoppingEvent[];
  _hasHydrated: boolean;
  addEvent: (event: ShoppingEvent) => void;
  clearEvents: () => void;
  getLineStates: () => ShoppingSessionState;
  setHasHydrated: (val: boolean) => void;
}

export const useShoppingStore = create<ShoppingState>()(
  persist(
    (set, get) => ({
      events: [],
      _hasHydrated: false,

      addEvent: (event) =>
        set((state) => {
          if (state.events.some((e) => e.id === event.id)) return state;
          return { events: [...state.events, event] };
        }),

      clearEvents: () => set({ events: [] }),

      getLineStates: () => rebuildSession(get().events),

      setHasHydrated: (val) => set({ _hasHydrated: val }),
    }),
    {
      name: "shopping-session",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ events: state.events }),
      onRehydrateStorage: () => () => {
        useShoppingStore.getState().setHasHydrated(true);
      },
    },
  ),
);
