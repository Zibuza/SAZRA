import { z } from "zod";
import type { Unit } from "../units";

const UNITS: [Unit, ...Unit[]] = ["g", "kg", "ml", "L", "pcs"];

export const RecipeIngredientSchema = z.object({
  ingredientId: z.string().min(1),
  qty: z.number().positive(),
  unit: z.enum(UNITS),
  state: z.string().optional(),
  optional: z.boolean().default(false),
  component: z.enum(["main", "sauce", "garnish"]),
  substituteGroup: z.string().optional(),
});

export const RecipeStepSchema = z.object({
  n: z.number().int().positive(),
  text_ka: z.string().min(1),
  text_en: z.string().min(1),
  ingredientRefs: z.array(z.string()).default([]),
});

export const RecipeSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  revision: z.number().int().nonnegative(),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  title_ka: z.string().min(1),
  title_en: z.string().min(1),
  cuisine: z.string().min(1),
  dishType: z.string().min(1),
  mealSlots: z.array(z.string()).min(1),
  baseServings: z.number().int().positive(),
  activeMin: z.number().int().positive(),
  totalMin: z.number().int().positive(),
  equipment: z.object({
    required: z.array(z.string()),
  }),
  ingredients: z.array(RecipeIngredientSchema).min(1),
  steps: z.array(RecipeStepSchema),
  declaredAllergens: z.array(z.string()),
  dietTags: z.array(z.string()),
  fridgeDays: z.number().int().nonnegative(),
  reheat: z.boolean(),
  source: z.string(),
  license: z.string(),
  reviewedBy: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  /** main protein, used for weekly diversity scoring (soft) */
  protein: z.enum(["chicken", "beef", "pork", "fish", "legumes", "eggs", "dairy", "none"]).optional(),
  /** seasons the dish suits; absent = neutral */
  seasons: z.array(z.enum(["winter", "spring", "summer", "autumn"])).optional(),
  /** travels well in a lunch box */
  portable: z.boolean().optional(),
  /** assembled without cooking; allowed on non-cooking days */
  noCook: z.boolean().optional(),
});

export type RecipeIngredient = z.infer<typeof RecipeIngredientSchema>;
export type RecipeStep = z.infer<typeof RecipeStepSchema>;
export type Recipe = z.infer<typeof RecipeSchema>;
