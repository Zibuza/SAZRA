import { describe, it, expect } from "vitest";
import { z } from "zod";
import { costMicroUsd, WEB_SEARCH_MICRO_USD } from "../../../supabase/functions/_shared/cost.ts";
import {
  decideBudget,
  monthStartUtc,
  hourAgo,
  parseAiConfig,
  DEFAULT_MONTHLY_BUDGET_MICRO_USD,
} from "../../../supabase/functions/_shared/budget.ts";
import { buildRetryMessage, buildNoToolMessage } from "../../../supabase/functions/_shared/retry.ts";
import {
  PingSchema,
  NutritionMatchSchema,
  ProductMapSchema,
  PriceEstimateSchema,
  RecipeDraftSchema,
  SearchIntentSchema,
} from "../../../supabase/functions/_shared/schemas.ts";
import { toJsonSchema } from "../../../supabase/functions/_shared/json-schema.ts";
import { toolChoiceFor } from "../../../supabase/functions/_shared/tool-choice.ts";
import { RecipeSchema } from "../src/recipes/schema";

describe("cost", () => {
  it("prices Haiku sync input and output in whole micro-USD, rounded up", () => {
    // 1000 in × $0.10/M = 100 µ$, 500 out × $0.50/M = 250 µ$
    expect(costMicroUsd("claude-haiku-5-5", { input_tokens: 1000, output_tokens: 500 })).toBe(350);
    // 1 token in = 0.1 µ$ → rounds up to 1, never down to 0
    expect(costMicroUsd("claude-haiku-5-5", { input_tokens: 1, output_tokens: 0 })).toBe(1);
  });

  it("prices Sonnet with cache write and cache read", () => {
    const c = costMicroUsd("claude-sonnet-5-5", {
      input_tokens: 1000, // 2000
      output_tokens: 1000, // 10000
      cache_creation_input_tokens: 1000, // 2500
      cache_read_input_tokens: 1000, // 100
    });
    expect(c).toBe(14600);
  });

  it("halves token cost for batch", () => {
    const u = { input_tokens: 10_000, output_tokens: 2_000 };
    expect(costMicroUsd("claude-sonnet-5-5", u)).toBe(40_000);
    expect(costMicroUsd("claude-sonnet-5-5", u, { batch: true })).toBe(20_000);
  });

  it("adds web search per request at $10 per 1000", () => {
    expect(WEB_SEARCH_MICRO_USD).toBe(10_000);
    const c = costMicroUsd("claude-haiku-5-5", {
      input_tokens: 0,
      output_tokens: 0,
      server_tool_use: { web_search_requests: 2 },
    });
    expect(c).toBe(20_000);
  });

  it("uses the long-prompt Haiku rate above 100k input tokens", () => {
    // 200k in at $0.50/M = 100000 µ$, 1000 out at $2.50/M = 2500 µ$
    expect(costMicroUsd("claude-haiku-5-5", { input_tokens: 200_000, output_tokens: 1000 })).toBe(102_500);
  });

  it("returns a safe integer and rejects unknown models", () => {
    const c = costMicroUsd("claude-haiku-5-5", { input_tokens: 123, output_tokens: 77 });
    expect(Number.isSafeInteger(c)).toBe(true);
    expect(() => costMicroUsd("claude-opus-5-5" as never, { input_tokens: 1, output_tokens: 1 })).toThrow();
  });
});

describe("budget", () => {
  const cfg = parseAiConfig([
    { key: "ai_enabled", value: true },
    { key: "monthly_budget_micro_usd", value: 10_000_000 },
    { key: "per_device_hourly_limit", value: 30 },
  ]);

  it("parses ai_config rows", () => {
    expect(cfg).toEqual({ aiEnabled: true, monthlyBudgetMicroUsd: 10_000_000, perDeviceHourlyLimit: 30 });
  });

  it("fails closed when ai_enabled is missing, defaults the budget to $10", () => {
    const c = parseAiConfig([]);
    expect(c.aiEnabled).toBe(false);
    expect(c.monthlyBudgetMicroUsd).toBe(DEFAULT_MONTHLY_BUDGET_MICRO_USD);
    expect(DEFAULT_MONTHLY_BUDGET_MICRO_USD).toBe(10_000_000);
  });

  it("ignores malformed values", () => {
    const c = parseAiConfig([
      { key: "ai_enabled", value: "yes" },
      { key: "monthly_budget_micro_usd", value: -5 },
      { key: "per_device_hourly_limit", value: 2.5 },
    ]);
    expect(c.aiEnabled).toBe(false);
    expect(c.monthlyBudgetMicroUsd).toBe(10_000_000);
    expect(c.perDeviceHourlyLimit).toBe(30);
  });

  it("allows a call under budget and limit", () => {
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 0, deviceCallsLastHour: 0 })).toEqual({ allow: true });
  });

  it("denies when AI is disabled, before anything else", () => {
    const off = { ...cfg, aiEnabled: false };
    expect(decideBudget({ config: off, monthSpentMicroUsd: 99_000_000, deviceCallsLastHour: 999 })).toEqual({
      allow: false,
      code: "AI_DISABLED",
    });
  });

  it("denies when the month is spent or the estimate would overshoot", () => {
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 10_000_000 }).allow).toBe(false);
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 9_999_000, estimateMicroUsd: 2_000 })).toEqual({
      allow: false,
      code: "BUDGET_EXCEEDED",
    });
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 9_998_000, estimateMicroUsd: 2_000 }).allow).toBe(true);
  });

  it("denies a device at its hourly limit; batch calls (no device) skip the limit", () => {
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 0, deviceCallsLastHour: 30 })).toEqual({
      allow: false,
      code: "RATE_LIMITED",
    });
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 0, deviceCallsLastHour: 29 }).allow).toBe(true);
    expect(decideBudget({ config: cfg, monthSpentMicroUsd: 0 }).allow).toBe(true);
  });

  it("computes UTC month start and one hour ago", () => {
    const now = new Date("2026-12-13T05:30:00Z");
    expect(monthStartUtc(now)).toBe("2026-12-01T00:00:00.000Z");
    expect(hourAgo(now)).toBe("2026-12-13T04:30:00.000Z");
  });
});

describe("retry message", () => {
  it("lists each zod issue with its path", () => {
    const r = PriceEstimateSchema.safeParse({
      items: [{ skuId: "s1", expectedTetri: 100, lowTetri: 200, highTetri: 300, confidence: 1.5 }],
    });
    expect(r.success).toBe(false);
    if (r.success) return;
    const msg = buildRetryMessage(r.error);
    expect(msg).toContain("items.0.confidence");
    expect(msg).toContain("items.0");
    expect(msg).toMatch(/answer tool again/i);
  });

  it("caps a long issue list", () => {
    const r = z.array(z.number()).safeParse(Array.from({ length: 50 }, () => "x"));
    if (r.success) throw new Error("expected failure");
    const msg = buildRetryMessage(r.error);
    expect(msg.split("\n").filter((l) => l.startsWith("- ")).length).toBe(20);
    expect(msg).toContain("30 more");
  });

  it("builds a message when no tool call came back", () => {
    expect(buildNoToolMessage()).toMatch(/answer tool/i);
  });
});

describe("schemas", () => {
  it("ping accepts only ok: true", () => {
    expect(PingSchema.safeParse({ ok: true }).success).toBe(true);
    expect(PingSchema.safeParse({ ok: false }).success).toBe(false);
  });

  it("P2 enforces all-or-none, ordering and the 3x spread", () => {
    const item = (e: number | null, l: number | null, h: number | null) => ({
      items: [{ skuId: "s", expectedTetri: e, lowTetri: l, highTetri: h, confidence: 0.5 }],
    });
    expect(PriceEstimateSchema.safeParse(item(250, 200, 300)).success).toBe(true);
    expect(PriceEstimateSchema.safeParse(item(null, null, null)).success).toBe(true);
    expect(PriceEstimateSchema.safeParse(item(250, null, 300)).success).toBe(false);
    expect(PriceEstimateSchema.safeParse(item(0, 0, 0)).success).toBe(false);
    expect(PriceEstimateSchema.safeParse(item(250, 100, 301)).success).toBe(false);
    expect(PriceEstimateSchema.safeParse(item(250.5, 200, 300)).success).toBe(false);
  });

  it("P7 and P1 bound confidence and note length", () => {
    const base = { ingredientId: "i", fdcId: 1, approximate: false, confidence: 0.9, note: "" };
    expect(NutritionMatchSchema.safeParse(base).success).toBe(true);
    expect(NutritionMatchSchema.safeParse({ ...base, note: "x".repeat(101) }).success).toBe(false);
    const p = { productId: "p", ingredientId: null, packAmount: null, packUnit: null, soldBy: "pack",
      isProcessed: false, confidence: 0.2, reason: "not food" };
    expect(ProductMapSchema.safeParse({ items: [p] }).success).toBe(true);
    expect(ProductMapSchema.safeParse({ items: [{ ...p, packUnit: "kg" }] }).success).toBe(false);
  });

  it("P4 draft keeps the core recipe fields minus review fields, plus missingIngredients", () => {
    const omitted = ["status", "declaredAllergens", "reviewedBy", "reviewedAt"];
    const core = Object.keys(RecipeSchema.shape).filter((k) => !omitted.includes(k));
    expect(Object.keys(RecipeDraftSchema.shape).sort()).toEqual([...core, "missingIngredients"].sort());
    const coreIng = RecipeSchema.shape.ingredients.element.shape;
    const draftIng = RecipeDraftSchema.shape.ingredients.element.shape;
    expect(Object.keys(draftIng).sort()).toEqual(Object.keys(coreIng).sort());
    expect(Object.keys(RecipeDraftSchema.shape.steps.element.shape).sort()).toEqual(
      Object.keys(RecipeSchema.shape.steps.element.shape).sort(),
    );
  });

  it("P5 restricts meal slots", () => {
    const s = { includeIngredients: [], excludeIngredients: [], maxTotalMinutes: null, mealSlots: ["dinner"],
      cuisines: [], dietTags: [], noCook: null, freeText: "" };
    expect(SearchIntentSchema.safeParse(s).success).toBe(true);
    expect(SearchIntentSchema.safeParse({ ...s, mealSlots: ["snack"] }).success).toBe(false);
  });
});

describe("json schema for tools", () => {
  it("converts ping exactly", () => {
    expect(toJsonSchema(PingSchema)).toEqual({
      type: "object",
      properties: { ok: { type: "boolean", const: true } },
      required: ["ok"],
      additionalProperties: false,
    });
  });

  it("converts every prompt schema with closed objects and no unsupported constraints", () => {
    for (const s of [NutritionMatchSchema, ProductMapSchema, PriceEstimateSchema, RecipeDraftSchema, SearchIntentSchema]) {
      const js = JSON.stringify(toJsonSchema(s));
      expect(js).not.toMatch(/"(minimum|maximum|minLength|maxLength|exclusiveMinimum|exclusiveMaximum)"/);
      const objects = js.match(/"type":"object"/g)?.length ?? 0;
      const closed = js.match(/"additionalProperties":false/g)?.length ?? 0;
      expect(closed).toBe(objects);
    }
  });

  it("marks nullable, integer, optional and default fields correctly", () => {
    const js = toJsonSchema(NutritionMatchSchema) as { properties: Record<string, unknown>; required: string[] };
    expect(js.properties.fdcId).toEqual({ anyOf: [{ type: "integer" }, { type: "null" }] });
    const p2 = toJsonSchema(PriceEstimateSchema) as {
      properties: { items: { items: { required: string[] } } };
    };
    expect(p2.properties.items.items.required).not.toContain("note");
    const p4 = toJsonSchema(RecipeDraftSchema) as {
      properties: { ingredients: { items: { required: string[] } } };
    };
    expect(p4.properties.ingredients.items.required).not.toContain("optional");
  });
});

describe("tool choice", () => {
  it("forces the tool on Haiku, auto on Sonnet (which rejects forced tool use)", () => {
    expect(toolChoiceFor("claude-haiku-5-5")).toEqual({ type: "tool", name: "answer", disable_parallel_tool_use: true });
    expect(toolChoiceFor("claude-sonnet-5-5")).toEqual({ type: "auto", disable_parallel_tool_use: true });
  });
});
