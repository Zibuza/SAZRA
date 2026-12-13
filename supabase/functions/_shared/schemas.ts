// zod schemas for the active prompts in docs/phase2/ai-prompts.md (P1, P2, P4, P5, P7) and the ping route.
// Every model output is parsed with one of these before it is written anywhere.
import { z } from "zod";

const confidence = z.number().min(0).max(1);

export const PingSchema = z.object({ ok: z.literal(true) });

/** P7 nutrition-matcher */
export const NutritionMatchSchema = z.object({
  ingredientId: z.string().min(1),
  fdcId: z.number().int().nullable(),
  approximate: z.boolean(),
  confidence,
  note: z.string().max(100),
});

/** P1 product-mapper */
export const ProductMapSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string().min(1),
      ingredientId: z.string().min(1).nullable(),
      packAmount: z.number().positive().nullable(),
      packUnit: z.enum(["g", "ml", "pcs"]).nullable(),
      soldBy: z.enum(["pack", "weight"]),
      isProcessed: z.boolean(),
      confidence,
      reason: z.string().max(80),
    }),
  ),
});

/** P2 price-estimator: all three prices positive integers or all null; low ≤ expected ≤ high ≤ 3 × low. */
const tetri = z.number().int().positive().nullable();
export const PriceEstimateItemSchema = z
  .object({
    skuId: z.string().min(1),
    expectedTetri: tetri,
    lowTetri: tetri,
    highTetri: tetri,
    confidence,
    note: z.string().max(80).optional(),
  })
  .superRefine((v, ctx) => {
    const { expectedTetri: e, lowTetri: l, highTetri: h } = v;
    const nulls = [e, l, h].filter((x) => x === null).length;
    if (nulls === 3) return;
    if (nulls > 0 || e === null || l === null || h === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "expectedTetri, lowTetri and highTetri must be all numbers or all null" });
      return;
    }
    if (!(l <= e && e <= h)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "need lowTetri ≤ expectedTetri ≤ highTetri" });
    }
    if (h > 3 * l) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "highTetri must be at most 3 × lowTetri; narrow the range" });
    }
  });
export const PriceEstimateSchema = z.object({ items: z.array(PriceEstimateItemSchema) });

/**
 * P4 recipe-generator: the recipe schema of packages/core/src/recipes/schema.ts without status,
 * declaredAllergens, reviewedBy and reviewedAt, plus missingIngredients. Mirrored here because Deno
 * cannot import packages/core; ai-shared.test.ts keeps the field lists in step.
 */
const UNITS = ["g", "kg", "ml", "L", "pcs"] as const;
export const RecipeDraftSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  revision: z.number().int().nonnegative(),
  title_ka: z.string().min(1),
  title_en: z.string().min(1),
  cuisine: z.string().min(1),
  dishType: z.string().min(1),
  mealSlots: z.array(z.string()).min(1),
  baseServings: z.number().int().positive(),
  activeMin: z.number().int().positive(),
  totalMin: z.number().int().positive(),
  equipment: z.object({ required: z.array(z.string()) }),
  ingredients: z
    .array(
      z.object({
        ingredientId: z.string().min(1),
        qty: z.number().positive(),
        unit: z.enum(UNITS),
        state: z.string().optional(),
        optional: z.boolean().default(false),
        component: z.enum(["main", "sauce", "garnish"]),
        substituteGroup: z.string().optional(),
      }),
    )
    .min(1),
  steps: z.array(
    z.object({
      n: z.number().int().positive(),
      text_ka: z.string().min(1),
      text_en: z.string().min(1),
      ingredientRefs: z.array(z.string()).default([]),
    }),
  ),
  dietTags: z.array(z.string()),
  fridgeDays: z.number().int().nonnegative(),
  reheat: z.boolean(),
  source: z.string(),
  license: z.string(),
  protein: z.enum(["chicken", "beef", "pork", "fish", "legumes", "eggs", "dairy", "none"]).optional(),
  seasons: z.array(z.enum(["winter", "spring", "summer", "autumn"])).optional(),
  portable: z.boolean().optional(),
  noCook: z.boolean().optional(),
  missingIngredients: z.array(z.object({ name: z.string().min(1), qty: z.number().positive(), unit: z.string().min(1) })),
});

/** P5 search-intent */
export const SearchIntentSchema = z.object({
  includeIngredients: z.array(z.string()),
  excludeIngredients: z.array(z.string()),
  maxTotalMinutes: z.number().int().positive().nullable(),
  mealSlots: z.array(z.enum(["breakfast", "lunch", "dinner"])),
  cuisines: z.array(z.string()),
  dietTags: z.array(z.string()),
  noCook: z.boolean().nullable(),
  freeText: z.string().max(120),
});

export type Ping = z.infer<typeof PingSchema>;
export type NutritionMatch = z.infer<typeof NutritionMatchSchema>;
export type ProductMap = z.infer<typeof ProductMapSchema>;
export type PriceEstimate = z.infer<typeof PriceEstimateSchema>;
export type RecipeDraft = z.infer<typeof RecipeDraftSchema>;
export type SearchIntent = z.infer<typeof SearchIntentSchema>;
