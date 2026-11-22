import type { Sku, Offer, PriceStatus } from "../types";
import type { PricePolicy } from "./status";
import { ageStatus } from "./status";
import { cheapestPacks } from "./packs";
import type { PricedOption } from "./packs";

export type Demand = {
  ingredientId: string;
  neededBaseUnits: number;
  required: boolean;
  includeInFoodBudget?: boolean; // defaults to true
};

export type Catalog = {
  skus: Sku[];
  offers: Offer[];
};

export type BasketLine = {
  ingredientId: string;
  skuId: string | null;
  packCount: number;
  unitPriceTetri: number | null;
  lineTetri: number | null;
  status: PriceStatus;
  includeInFoodBudget: boolean;
  /** ISO 8601 timestamp when the best offer was observed; null if no price. */
  observedAt?: string | null;
};

export type BasketResult = {
  lines: BasketLine[];
  knownSubtotalTetri: number;
  completeTotalTetri: number | null;
  foodSubtotalTetri: number | null;
  coverage: { pricedLines: number; requiredLines: number };
};

export type LineDelta = {
  ingredientId: string;
  plannedLineTetri: number | null;
  currentLineTetri: number | null;
  deltaTetri: number | null;
};

function worstStatus(statuses: PriceStatus[]): PriceStatus {
  const rank: Record<PriceStatus, number> = {
    RECENT_OBSERVATION: 0,
    ESTIMATED: 1,
    STALE: 2,
    UNKNOWN: 3,
  };
  return statuses.reduce<PriceStatus>(
    (w, s) => (rank[s] > rank[w] ? s : w),
    "RECENT_OBSERVATION",
  );
}

export function priceBasket(
  demands: Demand[],
  catalog: Catalog,
  branchId: string,
  now: Date,
  policy: PricePolicy = {},
): BasketResult {
  // Filter to this branch's active offers only
  const branchOffers = catalog.offers.filter(
    (o) => o.branch_id === branchId && o.state === "ACTIVE",
  );

  const lines: BasketLine[] = [];

  for (const demand of demands) {
    const inFood = demand.includeInFoodBudget ?? true;

    const ingredientSkus = catalog.skus.filter(
      (s) => s.ingredient_id === demand.ingredientId && s.active,
    );

    // Best (most recent) active offer per SKU at this branch
    type PricedOpt = PricedOption & { observedAt: string };
    const pricedOpts: PricedOpt[] = [];
    for (const sku of ingredientSkus) {
      const skuOffers = branchOffers
        .filter((o) => o.sku_id === sku.id)
        .sort(
          (a, b) =>
            new Date(b.observed_at).getTime() - new Date(a.observed_at).getTime(),
        );
      if (skuOffers.length > 0) {
        const offer = skuOffers[0]!;
        pricedOpts.push({
          sku,
          priceTetri: offer.price_tetri,
          observedAt: offer.observed_at,
        });
      }
    }

    if (pricedOpts.length === 0) {
      lines.push({
        ingredientId: demand.ingredientId,
        skuId: null,
        packCount: 0,
        unitPriceTetri: null,
        lineTetri: null,
        status: "UNKNOWN",
        includeInFoodBudget: inFood,
        observedAt: null,
      });
      continue;
    }

    const result = cheapestPacks(demand.neededBaseUnits, pricedOpts);

    if (result.status === "UNKNOWN") {
      lines.push({
        ingredientId: demand.ingredientId,
        skuId: null,
        packCount: 0,
        unitPriceTetri: null,
        lineTetri: null,
        status: "UNKNOWN",
        includeInFoodBudget: inFood,
        observedAt: null,
      });
      continue;
    }

    let skuId: string;
    let packCount: number;
    let lineTetri: number;
    let usedSkuIds: string[];

    if ("lines" in result) {
      // PackSolution
      skuId = result.lines[0]!.skuId;
      packCount = result.lines.reduce((s, l) => s + l.packCount, 0);
      lineTetri = result.totalTetri;
      usedSkuIds = result.lines.map((l) => l.skuId);
    } else {
      // WeightSolution
      skuId = result.skuId;
      packCount = 1;
      lineTetri = result.expectedTetri;
      usedSkuIds = [result.skuId];
    }

    const statuses = usedSkuIds.map((id) => {
      const opt = pricedOpts.find((p) => p.sku.id === id);
      return opt ? ageStatus(opt.observedAt, now, policy) : ("UNKNOWN" as PriceStatus);
    });
    const lineStatus = worstStatus(statuses);

    const unitPriceTetri =
      pricedOpts.find((p) => p.sku.id === skuId)?.priceTetri ?? null;
    const observedAt =
      pricedOpts.find((p) => p.sku.id === skuId)?.observedAt ?? null;

    lines.push({
      ingredientId: demand.ingredientId,
      skuId,
      packCount,
      unitPriceTetri,
      lineTetri,
      status: lineStatus,
      includeInFoodBudget: inFood,
      observedAt,
    });
  }

  // knownSubtotalTetri: sum of all lines with a non-null price (any status)
  let knownSubtotalTetri = 0;
  for (const line of lines) {
    if (line.lineTetri !== null) {
      knownSubtotalTetri += line.lineTetri;
    }
  }

  // completeTotalTetri: null if any required line is STALE, UNKNOWN, or unpriced
  let completeTotalTetri: number | null = 0;
  for (const demand of demands.filter((d) => d.required)) {
    const line = lines.find((l) => l.ingredientId === demand.ingredientId);
    if (!line || line.lineTetri === null || line.status === "STALE" || line.status === "UNKNOWN") {
      completeTotalTetri = null;
      break;
    }
    completeTotalTetri += line.lineTetri;
  }

  // foodSubtotalTetri: completeTotalTetri restricted to food lines
  let foodSubtotalTetri: number | null = 0;
  for (const demand of demands.filter((d) => d.required)) {
    const line = lines.find((l) => l.ingredientId === demand.ingredientId);
    if (!line || !line.includeInFoodBudget) continue;
    if (line.lineTetri === null || line.status === "STALE" || line.status === "UNKNOWN") {
      foodSubtotalTetri = null;
      break;
    }
    foodSubtotalTetri = (foodSubtotalTetri ?? 0) + line.lineTetri;
  }
  // Add optional food lines with known price
  if (foodSubtotalTetri !== null) {
    for (const demand of demands.filter((d) => !d.required)) {
      const line = lines.find((l) => l.ingredientId === demand.ingredientId);
      if (line?.lineTetri !== null && line?.lineTetri !== undefined && line.includeInFoodBudget) {
        foodSubtotalTetri += line.lineTetri;
      }
    }
  }

  // coverage: required lines that have any price (not UNKNOWN)
  const requiredLines = demands.filter((d) => d.required).length;
  const pricedLines = lines.filter((l) => {
    const demand = demands.find((d) => d.ingredientId === l.ingredientId);
    return demand?.required && l.status !== "UNKNOWN" && l.lineTetri !== null;
  }).length;

  return {
    lines,
    knownSubtotalTetri,
    completeTotalTetri,
    foodSubtotalTetri,
    coverage: { pricedLines, requiredLines },
  };
}

export function diffBaskets(planned: BasketResult, current: BasketResult): LineDelta[] {
  const ids = new Set([
    ...planned.lines.map((l) => l.ingredientId),
    ...current.lines.map((l) => l.ingredientId),
  ]);
  return Array.from(ids).map((id) => {
    const p = planned.lines.find((l) => l.ingredientId === id)?.lineTetri ?? null;
    const c = current.lines.find((l) => l.ingredientId === id)?.lineTetri ?? null;
    return {
      ingredientId: id,
      plannedLineTetri: p,
      currentLineTetri: c,
      deltaTetri: p !== null && c !== null ? c - p : null,
    };
  });
}
