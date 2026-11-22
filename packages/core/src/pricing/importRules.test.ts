import { describe, it, expect, beforeEach } from "vitest";
import { classifyPriceRow } from "./importRules";
import type { ActiveOffer, PriceRow } from "./importRules";

const KNOWN_SKUS = new Set(["sku_001", "sku_002"]);
const ACTIVE: ActiveOffer = { price_tetri: 1990, observed_at: "2024-01-05T10:00:00Z" };
const NEWER = "2024-01-10T10:00:00Z";
const OLDER = "2024-01-01T10:00:00Z";

function row(overrides: Partial<PriceRow> = {}): PriceRow {
  return {
    sku_id: "sku_001",
    price_gel: "19.90",
    observed_at: NEWER,
    ...overrides,
  };
}

let seen: Map<string, true>;
beforeEach(() => { seen = new Map(); });

describe("AT-27: negative price is quarantined", () => {
  it("rejects a negative price string", () => {
    const r = classifyPriceRow(row({ price_gel: "-1.00" }), null, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
  });

  it("rejects zero price", () => {
    const r = classifyPriceRow(row({ price_gel: "0" }), null, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
  });

  it("rejects empty price string", () => {
    const r = classifyPriceRow(row({ price_gel: "" }), null, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
  });
});

describe("AT-28: 19.90 → 0.19 is quarantined as anomaly", () => {
  it("quarantines a >60% price drop", () => {
    const r = classifyPriceRow(row({ price_gel: "0.19" }), ACTIVE, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
    if (r.outcome === "quarantined") {
      expect(r.reason).toMatch(/threshold/);
    }
  });

  it("accepts a price change within bounds (+50%)", () => {
    const r = classifyPriceRow(row({ price_gel: "29.85" }), ACTIVE, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("accepted");
  });

  it("quarantines a >100% price increase", () => {
    // 19.90 * 2.01 = 40.00 (rounded)
    const r = classifyPriceRow(row({ price_gel: "40.00" }), ACTIVE, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
  });
});

describe("AT-29: same row twice gives one accepted change", () => {
  it("first occurrence is accepted, second is duplicate", () => {
    const r1 = classifyPriceRow(row(), ACTIVE, KNOWN_SKUS, seen);
    const r2 = classifyPriceRow(row(), ACTIVE, KNOWN_SKUS, seen);
    expect(r1.outcome).toBe("accepted");
    expect(r2.outcome).toBe("duplicate");
  });

  it("different observed_at is not a duplicate", () => {
    const r1 = classifyPriceRow(row({ observed_at: NEWER }), ACTIVE, KNOWN_SKUS, seen);
    const r2 = classifyPriceRow(
      row({ observed_at: "2024-01-11T10:00:00Z" }),
      ACTIVE,
      KNOWN_SKUS,
      seen,
    );
    expect(r1.outcome).toBe("accepted");
    expect(r2.outcome).toBe("accepted");
  });
});

describe("AT-30: older observation does not overwrite active offer", () => {
  it("returns unchanged when observed_at is older than active offer", () => {
    const r = classifyPriceRow(row({ observed_at: OLDER }), ACTIVE, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("unchanged");
  });

  it("returns unchanged when observed_at equals active offer", () => {
    const r = classifyPriceRow(
      row({ observed_at: ACTIVE.observed_at }),
      ACTIVE,
      KNOWN_SKUS,
      seen,
    );
    expect(r.outcome).toBe("unchanged");
  });

  it("accepts a newer observation", () => {
    const r = classifyPriceRow(row({ observed_at: NEWER }), ACTIVE, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("accepted");
  });
});

describe("Unknown sku_id is quarantined", () => {
  it("quarantines a row with an unknown sku_id", () => {
    const r = classifyPriceRow(row({ sku_id: "sku_999" }), null, KNOWN_SKUS, seen);
    expect(r.outcome).toBe("quarantined");
    if (r.outcome === "quarantined") {
      expect(r.reason).toContain("sku_999");
    }
  });
});
