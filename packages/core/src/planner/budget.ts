import type { BasketResult } from "../pricing/basket";

export type BudgetStatus =
  | "ESTIMATED_UNDER_BUDGET"
  | "ESTIMATED_OVER_BUDGET"
  | "AFFORDABILITY_UNDETERMINED"
  | "BUDGET_NOT_FEASIBLE";

export interface BudgetResult {
  status: BudgetStatus;
  /** budget - total - contingency; null when undetermined */
  headroomTetri: number | null;
  /** known subtotal when completeTotalTetri is null */
  lowerBoundTetri: number | null;
  budgetTetri: number;
  contingencyTetri: number;
  totalTetri: number | null;
}

export function evaluateBudget(
  basket: BasketResult,
  budgetTetri: number,
  contingencyTetri: number,
): BudgetResult {
  const total = basket.completeTotalTetri;

  if (total === null) {
    return {
      status: "AFFORDABILITY_UNDETERMINED",
      headroomTetri: null,
      lowerBoundTetri: basket.knownSubtotalTetri,
      budgetTetri,
      contingencyTetri,
      totalTetri: null,
    };
  }

  const headroom = budgetTetri - total - contingencyTetri;

  if (headroom < 0) {
    return {
      status: "ESTIMATED_OVER_BUDGET",
      headroomTetri: headroom,
      lowerBoundTetri: null,
      budgetTetri,
      contingencyTetri,
      totalTetri: total,
    };
  }

  return {
    status: "ESTIMATED_UNDER_BUDGET",
    headroomTetri: headroom,
    lowerBoundTetri: null,
    budgetTetri,
    contingencyTetri,
    totalTetri: total,
  };
}

/** Strict ceiling check: a total over budget - contingency by even 1 tetri does not fit.
 *  An unknown total (null) never fits, because it cannot be verified. */
export function fitsBudget(
  totalTetri: number | null,
  budgetTetri: number,
  contingencyTetri: number,
): boolean {
  if (totalTetri === null) return false;
  return totalTetri <= budgetTetri - contingencyTetri;
}
