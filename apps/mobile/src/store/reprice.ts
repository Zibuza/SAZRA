// Reprice store: holds the current repriced basket separately from the frozen plan basket.
// Not persisted — resets on app restart; the planned basket is always the source of truth.

import { create } from "zustand";
import type { BasketResult, Demand } from "../../../../packages/core/src/pricing/basket";
import { priceBasket } from "../../../../packages/core/src/pricing/basket";
import type { Catalog } from "../../../../packages/core/src/pricing/basket";

interface RepriceState {
  /** Latest repriced basket; null means "not yet repriced, use the planned basket". */
  currentBasket: BasketResult | null;
  /** Monotonically increasing; older responses with a lower number are discarded. */
  requestNo: number;
  isRepricing: boolean;
  repriceError: string | null;
  lastRepricedAt: string | null;
  reprice: (demands: Demand[], catalog: Catalog, branchId: string) => void;
  reset: () => void;
}

export const useRepriceStore = create<RepriceState>()((set, get) => ({
  currentBasket: null,
  requestNo: 0,
  isRepricing: false,
  repriceError: null,
  lastRepricedAt: null,

  reprice: (demands, catalog, branchId) => {
    const reqNo = get().requestNo + 1;
    set({ requestNo: reqNo, isRepricing: true, repriceError: null });

    try {
      const basket = priceBasket(demands, catalog, branchId, new Date());
      // Guard: discard if a newer request has already started.
      if (get().requestNo !== reqNo) return;
      set({ currentBasket: basket, isRepricing: false, lastRepricedAt: new Date().toISOString() });
    } catch (e) {
      if (get().requestNo !== reqNo) return;
      set({ isRepricing: false, repriceError: e instanceof Error ? e.message : "REPRICE_ERROR" });
    }
  },

  reset: () =>
    set({ currentBasket: null, requestNo: 0, isRepricing: false, repriceError: null, lastRepricedAt: null }),
}));
