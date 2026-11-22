import type { Sku, Offer } from "../types";
import type { Catalog } from "../pricing/basket";
import { cheapestPacks } from "../pricing/packs";
import type { PricedOption } from "../pricing/packs";
import type { GeneratePlansRequest } from "./search-types";

/** SKU is safe for the household: no avoided allergen, and not "unknown" in strict allergen mode. */
function skuSafe(sku: Sku, avoided: Set<string>, strict: boolean): boolean {
  if (avoided.size === 0) return true;
  if (sku.allergens.some((a) => avoided.has(a))) return false;
  return !(strict && sku.allergen_status === "unknown");
}

/** Drop pack SKUs dominated by another (>= size for <= price). Keeps the 1-2 SKU optimum unchanged. */
function prune(opts: PricedOption[]): PricedOption[] {
  if (opts.some((o) => o.sku.sold_by === "weight")) return opts; // weight solver uses options[0] as-is
  const bySize = [...opts].sort(
    (a, b) => b.sku.net_amount - a.sku.net_amount || a.priceTetri - b.priceTetri || (a.sku.id < b.sku.id ? -1 : 1),
  );
  const kept: PricedOption[] = [];
  let best = Infinity;
  for (const o of bySize) {
    if (o.priceTetri < best) {
      kept.push(o);
      best = o.priceTetri;
    }
  }
  return kept.reverse();
}

/**
 * Whole-pack cost per ingredient, indexed once per request.
 * cost(ing, need) = cheapest whole-pack price for need minus confirmed pantry, memoised.
 */
export class PackCoster {
  readonly safeCatalog: Catalog;
  private readonly options: (PricedOption[] | null)[];
  private readonly pantry: Float64Array;
  private readonly memo: Map<number, number | null>[];

  constructor(req: GeneratePlansRequest, ingredientIds: string[]) {
    const avoided = new Set(req.household.allergens);
    const strict = req.household.strictAllergen === true;
    const skus = req.catalog.skus.filter((s) => s.active && skuSafe(s, avoided, strict));
    this.safeCatalog = { skus, offers: req.catalog.offers };

    const latest = new Map<string, Offer>(); // offer-by-sku at this branch
    for (const o of req.catalog.offers) {
      if (o.branch_id !== req.branchId || o.state !== "ACTIVE") continue;
      const prev = latest.get(o.sku_id);
      if (!prev || new Date(o.observed_at).getTime() > new Date(prev.observed_at).getTime()) latest.set(o.sku_id, o);
    }
    const byIngredient = new Map<string, PricedOption[]>(); // sku-by-ingredient
    for (const sku of skus) {
      const offer = latest.get(sku.id);
      if (!offer) continue;
      const list = byIngredient.get(sku.ingredient_id) ?? [];
      list.push({ sku, priceTetri: offer.price_tetri });
      byIngredient.set(sku.ingredient_id, list);
    }
    this.options = ingredientIds.map((id) => {
      const opts = byIngredient.get(id);
      return opts && opts.length > 0 ? prune(opts) : null;
    });

    this.pantry = new Float64Array(ingredientIds.length);
    const pos = new Map(ingredientIds.map((id, i) => [id, i]));
    for (const b of req.pantryBatches) {
      if (!b.confirmed || b.qty === null || b.expiresAt <= req.now) continue;
      const i = pos.get(b.ingredientId);
      if (i !== undefined) this.pantry[i] = this.pantry[i]! + b.qty;
    }
    this.memo = ingredientIds.map(() => new Map());
  }

  /** null = no priced SKU (missing price is never 0) */
  cost(ing: number, need: number): number | null {
    const net = Math.round((need - this.pantry[ing]!) * 1e6) / 1e6;
    if (net <= 0) return 0;
    const opts = this.options[ing];
    if (!opts) return null;
    const memo = this.memo[ing]!;
    const hit = memo.get(net);
    if (hit !== undefined) return hit;
    const r = cheapestPacks(net, opts);
    const v = r.status === "UNKNOWN" ? null : "lines" in r ? r.totalTetri : r.expectedTetri;
    memo.set(net, v);
    return v;
  }
}
