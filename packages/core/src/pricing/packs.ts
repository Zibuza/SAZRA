import type { Sku } from "../types";

export type PricedOption = {
  sku: Sku;
  priceTetri: number; // positive integer; price for sku.net_amount of sku.unit
};

export type PackLine = {
  skuId: string;
  packCount: number;
  lineTetri: number;
};

export type PackSolution = {
  status: "PRICED";
  lines: PackLine[];
  totalTetri: number;
  leftoverBaseUnits: number;
};

export type WeightSolution = {
  status: "PRICED";
  skuId: string;
  orderedBaseUnits: number;
  expectedTetri: number;
  minTetri: number;
  maxTetri: number;
};

export type UnknownSolution = {
  status: "UNKNOWN";
  totalTetri: null;
};

export type PacksResult = PackSolution | WeightSolution | UnknownSolution;

const UNKNOWN: UnknownSolution = { status: "UNKNOWN", totalTetri: null };

export function cheapestPacks(
  neededBaseUnits: number,
  options: PricedOption[],
  weightTolerance = 0.1,
): PacksResult {
  if (options.length === 0) return UNKNOWN;

  if (options[0]!.sku.sold_by === "weight") {
    return solveWeight(neededBaseUnits, options[0]!, weightTolerance);
  }

  return solvePacks(neededBaseUnits, options);
}

function solveWeight(
  needed: number,
  opt: PricedOption,
  tol: number,
): WeightSolution {
  const inc = opt.sku.sale_increment;
  const ordered = Math.ceil(needed / inc) * inc;
  const rate = opt.priceTetri / opt.sku.net_amount; // tetri per base unit
  return {
    status: "PRICED",
    skuId: opt.sku.id,
    orderedBaseUnits: ordered,
    expectedTetri: Math.round(ordered * rate),
    minTetri: Math.round(ordered * (1 - tol) * rate),
    maxTetri: Math.round(ordered * (1 + tol) * rate),
  };
}

type Candidate = {
  lines: PackLine[];
  totalTetri: number;
  leftoverBaseUnits: number;
};

function solvePacks(needed: number, options: PricedOption[]): PacksResult {
  const candidates: Candidate[] = [];

  // Single-sku solutions
  for (const opt of options) {
    const n = Math.ceil(needed / opt.sku.net_amount);
    candidates.push({
      lines: [{ skuId: opt.sku.id, packCount: n, lineTetri: n * opt.priceTetri }],
      totalTetri: n * opt.priceTetri,
      leftoverBaseUnits: n * opt.sku.net_amount - needed,
    });
  }

  // Two-sku combinations (bounded: n_a from 1 to ceil(needed/size_a))
  for (let i = 0; i < options.length; i++) {
    for (let j = i + 1; j < options.length; j++) {
      const a = options[i]!;
      const b = options[j]!;
      const maxNa = Math.ceil(needed / a.sku.net_amount);
      for (let na = 1; na <= maxNa; na++) {
        const coveredByA = na * a.sku.net_amount;
        const remaining = needed - coveredByA;
        const nb = remaining > 0 ? Math.ceil(remaining / b.sku.net_amount) : 0;
        if (coveredByA + nb * b.sku.net_amount < needed) continue;
        const lines: PackLine[] = [
          { skuId: a.sku.id, packCount: na, lineTetri: na * a.priceTetri },
        ];
        if (nb > 0) {
          lines.push({ skuId: b.sku.id, packCount: nb, lineTetri: nb * b.priceTetri });
        }
        const totalTetri = na * a.priceTetri + nb * b.priceTetri;
        candidates.push({
          lines,
          totalTetri,
          leftoverBaseUnits: coveredByA + nb * b.sku.net_amount - needed,
        });
      }
    }
  }

  if (candidates.length === 0) return UNKNOWN;

  candidates.sort((x, y) =>
    x.totalTetri !== y.totalTetri
      ? x.totalTetri - y.totalTetri
      : x.leftoverBaseUnits - y.leftoverBaseUnits,
  );

  const best = candidates[0]!;
  return {
    status: "PRICED",
    lines: best.lines,
    totalTetri: best.totalTetri,
    leftoverBaseUnits: best.leftoverBaseUnits,
  };
}
