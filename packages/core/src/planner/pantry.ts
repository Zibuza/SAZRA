import type { IngredientDemand } from "./demand";

export type ConsumeOutcome =
  | { ok: true; batches: PantryBatch[] }
  | { ok: false; error: "INSUFFICIENT"; available: number };

export interface PantryBatch {
  ingredientId: string;
  /** null means quantity unknown */
  qty: number | null;
  confirmed: boolean;
  expiresAt: Date;
}

export interface PantryOffsetResult {
  netDemand: IngredientDemand[];
  /** reservation map keyed by revisionId → ingredientId → usedQty */
  reservations: Map<string, Map<string, number>>;
  flags: string[];
}

export interface PantryOffsetInput {
  demand: IngredientDemand[];
  pantry: PantryBatch[];
  slotDate: Date;
  revisionId: string;
  /** Reservations from other revisions already in flight (do not count them again) */
  existingReservations?: Map<string, Map<string, number>>;
}

/**
 * Offset demand using usable pantry batches for a given plan revision.
 * Usable = confirmed, qty not null, not expired on slotDate.
 * Offset = min(need, usable - reservedByOtherRevisions).
 * Reservations are keyed by revisionId so switching revision recomputes cleanly.
 */
export function applyPantryOffset(input: PantryOffsetInput): PantryOffsetResult {
  const { demand, pantry, slotDate, revisionId, existingReservations } = input;

  const flags: string[] = [];

  // Build usable qty map: ingredientId → available qty
  const usable = new Map<string, number>();
  for (const batch of pantry) {
    if (!batch.confirmed || batch.qty === null) {
      if (!batch.confirmed || batch.qty === null) {
        flags.push("PANTRY_QUANTITY_UNCONFIRMED");
      }
      continue;
    }
    if (batch.expiresAt <= slotDate) continue; // expired

    const current = usable.get(batch.ingredientId) ?? 0;
    usable.set(batch.ingredientId, current + batch.qty);
  }

  // Compute qty already reserved by other revisions (not this one)
  const reservedByOthers = new Map<string, number>();
  if (existingReservations) {
    for (const [rid, resMap] of existingReservations) {
      if (rid === revisionId) continue;
      for (const [ingId, qty] of resMap) {
        reservedByOthers.set(ingId, (reservedByOthers.get(ingId) ?? 0) + qty);
      }
    }
  }

  // Compute offsets and build net demand
  const thisRevReservations = new Map<string, number>();
  const netDemand: IngredientDemand[] = [];

  for (const d of demand) {
    const available = usable.get(d.ingredientId) ?? 0;
    const alreadyReserved = reservedByOthers.get(d.ingredientId) ?? 0;
    const freeToUse = Math.max(0, available - alreadyReserved);
    const offset = Math.min(d.qty, freeToUse);

    if (offset > 0) {
      thisRevReservations.set(d.ingredientId, offset);
    }

    netDemand.push({ ...d, qty: d.qty - offset });
  }

  // Build updated reservations map
  const reservations: Map<string, Map<string, number>> = new Map(existingReservations ?? []);
  reservations.set(revisionId, thisRevReservations);

  // Deduplicate flags
  const uniqueFlags = [...new Set(flags)];

  return { netDemand, reservations, flags: uniqueFlags };
}

/**
 * Consume qty of ingredientId from batches, draining soonest-expiring first.
 * Only confirmed, non-expired batches with known qty count toward available.
 * Returns INSUFFICIENT if available < requested (no partial consumption).
 */
export function consumePantryBatches(
  batches: PantryBatch[],
  ingredientId: string,
  qty: number,
  now: Date,
): ConsumeOutcome {
  type Eligible = { b: PantryBatch & { qty: number }; idx: number };
  const eligible = batches.reduce<Eligible[]>((acc, b, idx) => {
    if (
      b.ingredientId === ingredientId &&
      b.confirmed &&
      b.qty !== null &&
      b.expiresAt > now
    ) {
      acc.push({ b: b as PantryBatch & { qty: number }, idx });
    }
    return acc;
  }, []);

  const available = eligible.reduce((sum, { b }) => sum + b.qty, 0);
  if (available < qty) {
    return { ok: false, error: "INSUFFICIENT", available };
  }

  const sorted = [...eligible].sort(
    (a, b) => a.b.expiresAt.getTime() - b.b.expiresAt.getTime(),
  );
  const updated = new Map<number, number>();
  let remaining = qty;
  for (const { b, idx } of sorted) {
    if (remaining <= 0) break;
    const take = Math.min(b.qty, remaining);
    updated.set(idx, b.qty - take);
    remaining -= take;
  }

  const newBatches = batches.map((b, idx) =>
    updated.has(idx) ? { ...b, qty: updated.get(idx)! } : b,
  );
  return { ok: true, batches: newBatches };
}
