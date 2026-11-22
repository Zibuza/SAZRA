import { describe, it, expect } from "vitest";
import { CORE_VERSION } from "../src/index.js";

describe("@sazra/core scaffold", () => {
  it("exposes a version marker", () => {
    expect(CORE_VERSION).toBe("0.0.0");
  });
});
