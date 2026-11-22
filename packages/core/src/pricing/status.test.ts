import { describe, it, expect } from "vitest";
import { ageStatus } from "./status";

const NOW = new Date("2024-01-10T12:00:00Z");

describe("ageStatus", () => {
  it("under 24 h → RECENT_OBSERVATION", () => {
    const observed = new Date(NOW.getTime() - 23 * 60 * 60 * 1000).toISOString();
    expect(ageStatus(observed, NOW)).toBe("RECENT_OBSERVATION");
  });

  it("exactly at 24 h boundary → ESTIMATED", () => {
    const observed = new Date(NOW.getTime() - 24 * 60 * 60 * 1000).toISOString();
    expect(ageStatus(observed, NOW)).toBe("ESTIMATED");
  });

  it("between 24 h and 72 h → ESTIMATED", () => {
    const observed = new Date(NOW.getTime() - 48 * 60 * 60 * 1000).toISOString();
    expect(ageStatus(observed, NOW)).toBe("ESTIMATED");
  });

  it("AT-23: 5 days old → STALE", () => {
    const observed = new Date(NOW.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();
    expect(ageStatus(observed, NOW)).toBe("STALE");
  });

  it("exactly at 72 h boundary → STALE", () => {
    const observed = new Date(NOW.getTime() - 72 * 60 * 60 * 1000).toISOString();
    expect(ageStatus(observed, NOW)).toBe("STALE");
  });

  it("custom policy overrides thresholds", () => {
    const observed = new Date(NOW.getTime() - 2 * 60 * 60 * 1000).toISOString();
    // With 1 h recent threshold, 2 h old is ESTIMATED
    expect(ageStatus(observed, NOW, { recentThresholdMs: 1 * 60 * 60 * 1000 })).toBe("ESTIMATED");
  });
});
