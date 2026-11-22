import { parseGelInput } from "../money";
import type { Tetri } from "../money";

export type PriceRow = {
  sku_id: string;
  price_gel: string;
  observed_at: string; // ISO 8601
};

export type ActiveOffer = {
  price_tetri: Tetri;
  observed_at: string; // ISO 8601
};

export type RowResult =
  | { outcome: "accepted"; price_tetri: Tetri }
  | { outcome: "quarantined"; reason: string }
  | { outcome: "unchanged" }
  | { outcome: "duplicate" };

/**
 * Classify a single price row against the current active offer.
 * Pass a mutable `seen` map across rows in one import batch for dedup (AT-29).
 * Rules (spec 4.5):
 *   - SKU must be in knownSkuIds
 *   - price parsed via parseGelInput; zero or non-parseable → quarantined
 *   - same sku_id + observed_at twice → duplicate (counts once)
 *   - observation older than active offer → unchanged (never replaces)
 *   - change > +100% or < −60% vs active → quarantined
 */
export function classifyPriceRow(
  row: PriceRow,
  activeOffer: ActiveOffer | null,
  knownSkuIds: ReadonlySet<string>,
  seen: Map<string, true>,
): RowResult {
  if (!knownSkuIds.has(row.sku_id)) {
    return { outcome: "quarantined", reason: `unknown sku_id "${row.sku_id}"` };
  }

  let price_tetri: Tetri;
  try {
    price_tetri = parseGelInput(row.price_gel);
  } catch {
    return { outcome: "quarantined", reason: `invalid price "${row.price_gel}"` };
  }
  if (price_tetri === 0) {
    return { outcome: "quarantined", reason: "price must be positive, got 0" };
  }

  const dedupKey = `${row.sku_id}|${row.observed_at}`;
  if (seen.has(dedupKey)) {
    return { outcome: "duplicate" };
  }
  seen.set(dedupKey, true);

  if (activeOffer) {
    if (new Date(row.observed_at) <= new Date(activeOffer.observed_at)) {
      return { outcome: "unchanged" };
    }

    const change = (price_tetri - activeOffer.price_tetri) / activeOffer.price_tetri;
    if (change > 1.0 || change < -0.6) {
      const pct = (change * 100).toFixed(0);
      return {
        outcome: "quarantined",
        reason: `price change ${pct}% exceeds threshold (−60% / +100%)`,
      };
    }
  }

  return { outcome: "accepted", price_tetri };
}
