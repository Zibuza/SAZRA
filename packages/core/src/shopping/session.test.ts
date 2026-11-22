import { describe, it, expect } from "vitest";
import { rebuildSession, countUniqueEvents, unavailableIngredientIds } from "./session";
import type { ShoppingEvent } from "./session";

function ev(overrides: Partial<ShoppingEvent> & { id: string; lineId: string; type: ShoppingEvent["type"] }): ShoppingEvent {
  return {
    quantity: undefined,
    paidTetri: undefined,
    localTime: "2024-01-10T10:00:00Z",
    ...overrides,
  };
}

// AT-43: check a line, restart (rebuild from same events), still checked; event exists once
describe("AT-43: offline check survives restart", () => {
  it("line is checked after rebuild from persisted events", () => {
    const events: ShoppingEvent[] = [
      ev({ id: "evt-1", lineId: "ing_001", type: "CHECK" }),
    ];
    const state = rebuildSession(events);
    expect(state.get("ing_001")?.status).toBe("checked");
  });

  it("re-applying the same event list produces the same state", () => {
    const events: ShoppingEvent[] = [
      ev({ id: "evt-1", lineId: "ing_001", type: "CHECK" }),
      ev({ id: "evt-2", lineId: "ing_002", type: "NOT_AVAILABLE" }),
    ];
    const s1 = rebuildSession(events);
    const s2 = rebuildSession(events);
    expect(s1.get("ing_001")?.status).toBe(s2.get("ing_001")?.status);
    expect(s1.get("ing_002")?.status).toBe(s2.get("ing_002")?.status);
  });
});

// AT-44 (local): same event applied twice must not double the paid quantity
describe("AT-44: idempotent event application", () => {
  it("duplicate PAID event id does not add to paidTetri", () => {
    const paidEvent = ev({ id: "pay-1", lineId: "ing_001", type: "PAID", paidTetri: 500 });
    const events = [paidEvent, paidEvent]; // duplicate
    const state = rebuildSession(events);
    expect(state.get("ing_001")?.paidTetri).toBe(500);
    expect(countUniqueEvents(events)).toBe(1); // only 1 unique id
  });

  it("duplicate CHECK event does not break state", () => {
    const checkEvent = ev({ id: "chk-1", lineId: "ing_001", type: "CHECK" });
    const state = rebuildSession([checkEvent, checkEvent, checkEvent]);
    expect(state.get("ing_001")?.status).toBe("checked");
  });

  it("duplicate WEIGHED event applies once", () => {
    const weighedEvent = ev({
      id: "wgh-1",
      lineId: "ing_001",
      type: "WEIGHED",
      quantity: 350,
      paidTetri: 420,
    });
    const state = rebuildSession([weighedEvent, weighedEvent]);
    expect(state.get("ing_001")?.paidTetri).toBe(420);
    expect(state.get("ing_001")?.actualQuantity).toBe(350);
  });
});

// Weighed line stores actual weight and paid amount, replacing the expected range
describe("WEIGHED event", () => {
  it("stores actualQuantity and paidTetri, marks status checked", () => {
    const state = rebuildSession([
      ev({ id: "w1", lineId: "ing_017", type: "WEIGHED", quantity: 650, paidTetri: 299 }),
    ]);
    const line = state.get("ing_017");
    expect(line?.status).toBe("checked");
    expect(line?.actualQuantity).toBe(650);
    expect(line?.paidTetri).toBe(299);
  });

  it("later WEIGHED event replaces earlier one", () => {
    const state = rebuildSession([
      ev({ id: "w1", lineId: "ing_017", type: "WEIGHED", quantity: 500, paidTetri: 230 }),
      ev({ id: "w2", lineId: "ing_017", type: "WEIGHED", quantity: 650, paidTetri: 299 }),
    ]);
    const line = state.get("ing_017");
    expect(line?.actualQuantity).toBe(650);
    expect(line?.paidTetri).toBe(299);
  });
});

// NOT_AVAILABLE makes remaining estimate partial, never zero
describe("NOT_AVAILABLE event", () => {
  it("marks line not_available", () => {
    const state = rebuildSession([
      ev({ id: "na1", lineId: "ing_010", type: "NOT_AVAILABLE" }),
    ]);
    expect(state.get("ing_010")?.status).toBe("not_available");
  });

  it("not_available does not set paidTetri to zero", () => {
    const state = rebuildSession([
      ev({ id: "na1", lineId: "ing_010", type: "NOT_AVAILABLE" }),
    ]);
    expect(state.get("ing_010")?.paidTetri).toBeNull();
  });

  it("can be overridden by a later CHECK", () => {
    const state = rebuildSession([
      ev({ id: "na1", lineId: "ing_010", type: "NOT_AVAILABLE" }),
      ev({ id: "chk1", lineId: "ing_010", type: "CHECK" }),
    ]);
    expect(state.get("ing_010")?.status).toBe("checked");
  });
});

// CHECK / UNCHECK round-trip
describe("CHECK / UNCHECK", () => {
  it("check then uncheck returns to pending", () => {
    const state = rebuildSession([
      ev({ id: "c1", lineId: "ing_001", type: "CHECK" }),
      ev({ id: "u1", lineId: "ing_001", type: "UNCHECK" }),
    ]);
    expect(state.get("ing_001")?.status).toBe("pending");
  });
});

// Lines not mentioned in events are absent from state (caller treats absent = pending)
it("line absent from events is not in state", () => {
  const state = rebuildSession([
    ev({ id: "c1", lineId: "ing_001", type: "CHECK" }),
  ]);
  expect(state.has("ing_999")).toBe(false);
});

// S8.x: NOT_AVAILABLE records which ingredient is missing
describe("NOT_AVAILABLE with ingredientId", () => {
  it("stores the ingredientId on the line state", () => {
    const state = rebuildSession([
      ev({ id: "n1", lineId: "coriander", type: "NOT_AVAILABLE", ingredientId: "coriander" }),
    ]);
    expect(state.get("coriander")).toMatchObject({ status: "not_available", ingredientId: "coriander" });
  });

  it("lists unavailable ingredients, dropping lines checked again later", () => {
    const state = rebuildSession([
      ev({ id: "n1", lineId: "coriander", type: "NOT_AVAILABLE", ingredientId: "coriander" }),
      ev({ id: "n2", lineId: "walnut", type: "NOT_AVAILABLE", ingredientId: "walnut" }),
      ev({ id: "n3", lineId: "beans", type: "NOT_AVAILABLE" }),
      ev({ id: "c1", lineId: "walnut", type: "CHECK" }),
    ]);
    expect(unavailableIngredientIds(state)).toEqual(["beans", "coriander"]);
    expect(state.get("walnut")?.ingredientId).toBe("walnut");
  });
});
