// P7 request building, acceptance rule and the two CSV files the matcher writes.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { NutritionMatch } from "../../../supabase/functions/_shared/schemas.ts";
import type { BatchRequest } from "./request.ts";
import { FIELDS, toObjects, type UsdaFood, type Values } from "./usda.ts";

export const ACCEPT_CONFIDENCE = 0.8;
export const NUTRITION_COLS = ["ingredient_id", "fdc_id", ...FIELDS, "source", "approximate", "note"];
export const REVIEW_COLS = ["ingredient_id", "title_en", "form", "reason", "picked_fdc_id", "candidates"];
export type Row = Record<string, string>;

export function matchRequest(ing: Row, candidates: UsdaFood[], system: string): BatchRequest {
  return {
    customId: ing.id!,
    system,
    user: JSON.stringify({
      ingredient: {
        id: ing.id, title_ka: ing.title_ka, title_en: ing.title_en, form: ing.form,
        nutritionGroup: ing.nutrition_group,
      },
      candidates: candidates.map((c) => ({ fdcId: c.fdcId, description: c.description, dataType: c.dataType })),
    }),
    schema: "nutritionMatch",
    toolDescription: "Return the matched USDA food for this ingredient, or fdcId null. Keep note under 80 characters.",
    maxTokens: 1024,
  };
}

/** null means accepted; otherwise the reason it goes to review. */
export function decide(ingredientId: string, m: NutritionMatch, candidates: UsdaFood[]): string | null {
  if (m.ingredientId !== ingredientId) return `answer is for ${m.ingredientId}`;
  if (m.fdcId === null) return "model found no match";
  if (!candidates.some((c) => c.fdcId === m.fdcId)) return `fdcId ${m.fdcId} is not a candidate`;
  if (m.confidence < ACCEPT_CONFIDENCE) return `low confidence ${m.confidence}`;
  return null;
}

export function nutritionRow(id: string, fdcId: number, values: Values, approximate: boolean, note: string): Row {
  return {
    ingredient_id: id,
    fdc_id: String(fdcId),
    ...Object.fromEntries(FIELDS.map((f) => [f, values[f] ?? ""])),
    source: "usda",
    approximate: String(approximate),
    note,
  };
}

export function negligibleRow(id: string): Row {
  return {
    ingredient_id: id, fdc_id: "", ...Object.fromEntries(FIELDS.map((f) => [f, ""])),
    source: "negligible", approximate: "false", note: "",
  };
}

export function readRows(file: string): Row[] {
  return existsSync(file) ? toObjects(readFileSync(file, "utf-8")) : [];
}

const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function writeRows(file: string, cols: string[], rows: Row[]): void {
  const sorted = [...rows].sort((a, b) => a.ingredient_id!.localeCompare(b.ingredient_id!));
  const lines = sorted.map((r) => cols.map((c) => cell((r[c] ?? "").replace(/\r?\n/g, " "))).join(","));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${[cols.join(","), ...lines].join("\n")}\n`);
}
