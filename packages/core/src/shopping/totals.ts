// Shopping totals: planned (frozen), current estimate, paid so far, remaining estimate.

import type { BasketResult } from "../pricing/basket";
import { diffBaskets } from "../pricing/basket";
import type { LineDelta } from "../pricing/basket";
import type { ShoppingSessionState } from "./session";

export type { LineDelta };

export interface SpendingResult {
  /** Frozen basket total saved when the plan was created. Never changes after reprice. */
  plannedTotalTetri: number | null;
  /** Latest priced total using refreshed offers and the same demands. */
  currentTotalTetri: number | null;
  /** Sum of paidTetri from all PAID and WEIGHED events in the session. */
  paidSoFarTetri: number;
  /**
   * Current estimated cost for lines not yet bought.
   * Null when any unbought line has no price or is marked not_available.
   */
  remainingEstimateTetri: number | null;
  /** Per-line difference between planned and current prices. */
  lineDeltas: LineDelta[];
}

/**
 * Compute the three spending amounts from frozen planned basket, current repriced basket
 * and the live shopping session state.
 */
export function computeSpending(
  plannedBasket: BasketResult,
  currentBasket: BasketResult,
  sessionState: ShoppingSessionState,
): SpendingResult {
  const plannedTotalTetri = plannedBasket.completeTotalTetri;
  const currentTotalTetri = currentBasket.completeTotalTetri;

  // Paid so far: sum all paidTetri from shopping events, regardless of line status.
  let paidSoFarTetri = 0;
  for (const lineState of sessionState.values()) {
    if (lineState.paidTetri !== null) {
      paidSoFarTetri += lineState.paidTetri;
    }
  }

  // Remaining estimate: current price for lines that are still to buy.
  // Excludes: checked (bought), pantry-covered (packCount=0), not_available.
  // Null when any unbought line has no price (lineTetri===null) or is not_available.
  let remainingEstimateTetri: number | null = 0;
  for (const line of currentBasket.lines) {
    if (line.packCount === 0) continue; // at home / pantry-covered
    const lineState = sessionState.get(line.ingredientId);
    const status = lineState?.status ?? "pending";
    if (status === "checked") continue; // already bought
    if (status === "not_available") {
      remainingEstimateTetri = null; // can't buy it; total is partial
      continue;
    }
    // pending
    if (line.lineTetri === null) {
      remainingEstimateTetri = null; // no price known
      continue;
    }
    if (remainingEstimateTetri !== null) {
      remainingEstimateTetri += line.lineTetri;
    }
  }

  const lineDeltas = diffBaskets(plannedBasket, currentBasket);

  return {
    plannedTotalTetri,
    currentTotalTetri,
    paidSoFarTetri,
    remainingEstimateTetri,
    lineDeltas,
  };
}
