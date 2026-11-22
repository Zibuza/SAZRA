// Shopping session: event-sourced offline state for a single shopping trip.

export type ShoppingEventType =
  | "CHECK"
  | "UNCHECK"
  | "QTY"
  | "PAID"
  | "NOT_AVAILABLE"
  | "WEIGHED";

export interface ShoppingEvent {
  /** Client-generated UUID. Applying the same id twice is a no-op. */
  id: string;
  /** References a basket line by ingredientId. */
  lineId: string;
  type: ShoppingEventType;
  /** Ingredient the line is for. Set on NOT_AVAILABLE so swaps know what to avoid. */
  ingredientId?: string;
  /** Base units actually taken (QTY) or weighed (WEIGHED). */
  quantity?: number;
  /** Integer tetri actually paid (PAID, WEIGHED). */
  paidTetri?: number;
  /** ISO 8601 device local time. */
  localTime: string;
}

export type LineStatus = "pending" | "checked" | "not_available";

export interface ShoppingLineState {
  lineId: string;
  status: LineStatus;
  /** Integer tetri actually paid; null until a PAID or WEIGHED event lands. */
  paidTetri: number | null;
  /** Actual base-unit quantity from a WEIGHED or QTY event; null otherwise. */
  actualQuantity: number | null;
  /** Ingredient of this line, as recorded by the latest event that named one; absent if none did. */
  ingredientId?: string;
}

export type ShoppingSessionState = Map<string, ShoppingLineState>;

/** Rebuild session state from scratch; skips duplicate event ids (idempotent). */
export function rebuildSession(events: readonly ShoppingEvent[]): ShoppingSessionState {
  const seen = new Set<string>();
  const state: ShoppingSessionState = new Map();
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    _applyEvent(state, event);
  }
  return state;
}

function _applyEvent(state: ShoppingSessionState, event: ShoppingEvent): void {
  const stored: ShoppingLineState = state.get(event.lineId) ?? {
    lineId: event.lineId,
    status: "pending",
    paidTetri: null,
    actualQuantity: null,
  };
  const prev: ShoppingLineState = event.ingredientId !== undefined ? { ...stored, ingredientId: event.ingredientId } : stored;

  switch (event.type) {
    case "CHECK":
      state.set(event.lineId, { ...prev, status: "checked" });
      break;
    case "UNCHECK":
      state.set(event.lineId, { ...prev, status: "pending" });
      break;
    case "QTY":
      state.set(event.lineId, {
        ...prev,
        actualQuantity: event.quantity ?? null,
      });
      break;
    case "PAID":
      state.set(event.lineId, {
        ...prev,
        paidTetri: event.paidTetri ?? null,
      });
      break;
    case "NOT_AVAILABLE":
      state.set(event.lineId, { ...prev, status: "not_available" });
      break;
    case "WEIGHED":
      state.set(event.lineId, {
        ...prev,
        status: "checked",
        actualQuantity: event.quantity ?? null,
        paidTetri: event.paidTetri ?? null,
      });
      break;
  }
}

/** Ingredient ids whose line is currently NOT_AVAILABLE (falls back to lineId, which is the ingredientId). */
export function unavailableIngredientIds(state: ShoppingSessionState): string[] {
  const ids = new Set<string>();
  for (const line of state.values()) {
    if (line.status === "not_available") ids.add(line.ingredientId ?? line.lineId);
  }
  return [...ids].sort();
}

/** Returns count of unique events actually applied (deduplicated). */
export function countUniqueEvents(events: readonly ShoppingEvent[]): number {
  return new Set(events.map((e) => e.id)).size;
}
