// npm run nutrition:match [-- --limit N] [--ids ing_001,ing_002] [--dry-run] [--run <runId>]
// The model only picks an fdcId; every value in data/nutrition.csv is copied from the USDA files.
// Ingredients already in data/nutrition.csv are skipped, so label rows and hand fixes are never overwritten.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { NutritionMatch } from "../../supabase/functions/_shared/schemas.ts";
import { aiClientFromEnv } from "./lib/client.ts";
import {
  decide, matchRequest, negligibleRow, NUTRITION_COLS, nutritionRow, readRows, REVIEW_COLS, writeRows, type Row,
} from "./lib/match.ts";
import { loadRun } from "./lib/store.ts";
import { findCandidates, loadAmounts, loadFoods, valuesFor, type UsdaFood } from "./lib/usda.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MODEL = "claude-haiku-5-5";
const NUTRITION = resolve(ROOT, "data/nutrition.csv");
const REVIEW = resolve(ROOT, "data/review/nutrition-review.csv");
const usd = (microUsd: number) => `$${(microUsd / 1_000_000).toFixed(6)}`;

async function main() {
  const { values: args } = parseArgs({
    options: {
      limit: { type: "string" }, ids: { type: "string" }, run: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const limit = args.limit === undefined ? Infinity : Number(args.limit);
  if (!(limit > 0)) throw new Error("--limit must be a positive number");

  const ingredients = readRows(resolve(ROOT, "data/ingredients.csv"));
  const nutrition = new Map(readRows(NUTRITION).map((r) => [r.ingredient_id!, r]));
  const review = new Map(readRows(REVIEW).map((r) => [r.ingredient_id!, r]));
  const usda = loadFoods(resolve(ROOT, "data/usda"));
  if (usda.missing.length) console.warn(`WARNING: incomplete USDA download, skipped: ${usda.missing.join(", ")}`);

  const ids = args.ids?.split(",");
  const resumed = args.run ? loadRun(resolve(ROOT, "data/ai-runs"), args.run) : null;
  const picked = resumed
    ? ingredients.filter((i) => resumed.requests.some((r) => r.customId === i.id))
    : ingredients.filter((i) => (!ids || ids.includes(i.id!)) && !nutrition.has(i.id!)).slice(0, limit);

  const spices = picked.filter((i) => i.nutrition_group === "spice");
  for (const i of spices) nutrition.set(i.id!, negligibleRow(i.id!));
  const candidates = new Map<string, UsdaFood[]>(
    picked
      .filter((i) => i.nutrition_group !== "spice")
      .map((i) => [i.id!, findCandidates(i.title_en!, i.form!, usda.foods)]),
  );
  const toReview = (i: Row, reason: string, fdcId: number | null = null) =>
    review.set(i.id!, {
      ingredient_id: i.id!, title_en: i.title_en!, form: i.form!, reason,
      picked_fdc_id: fdcId === null ? "" : String(fdcId),
      candidates: (candidates.get(i.id!) ?? []).map((c) => `${c.fdcId}: ${c.description}`).join(" | "),
    });

  const lookups = picked.filter((i) => candidates.get(i.id!)?.length);
  const unmatched = picked.filter((i) => candidates.get(i.id!)?.length === 0);
  console.log(`${picked.length} ingredients: ${lookups.length} to match, ${unmatched.length} without candidates, ${spices.length} negligible`);

  if (args["dry-run"]) {
    for (const i of lookups) {
      console.log(`${i.id} ${i.title_en} (${i.form})`);
      for (const c of candidates.get(i.id!)!) console.log(`    ${c.fdcId}  ${c.description}`);
    }
    return;
  }

  for (const i of unmatched) toReview(i, "no candidates");

  let cost = 0;
  let accepted = 0;
  if (lookups.length) {
    const ai = aiClientFromEnv({ onPoll: (status) => console.log(`batch ${status}, checking again in 30 s`) });
    let runId = args.run;
    if (!runId) {
      const system = readFileSync(resolve(ROOT, "supabase/functions/_shared/prompts/nutrition-matcher.md"), "utf-8");
      const requests = lookups.map((i) => matchRequest(i, candidates.get(i.id!)!, system));
      const run = await ai.createBatch(requests, { fn: "nutrition:match", model: MODEL });
      runId = run.runId;
      console.log(`submitted ${run.batchId} (run ${runId}; resume with --run)`);
    }
    const results = new Map((await ai.finishRun(runId)).map((r) => [r.customId, r]));

    const ok: { i: Row; m: NutritionMatch }[] = [];
    for (const i of lookups) {
      const line = results.get(i.id!);
      cost += line?.costMicroUsd ?? 0;
      if (line?.status !== "ok") {
        toReview(i, `AI ${line?.status ?? "no result"}: ${line?.reason ?? ""}`);
        continue;
      }
      const m = line.data as NutritionMatch;
      const reason = decide(i.id!, m, candidates.get(i.id!)!);
      if (reason) toReview(i, `${reason}; ${m.note}`, m.fdcId);
      else ok.push({ i, m });
    }

    const amounts = await loadAmounts(usda.dirs, new Set(ok.map((x) => x.m.fdcId!)));
    for (const { i, m } of ok) {
      const v = valuesFor(amounts.get(m.fdcId!) ?? new Map(), usda.nutrientIds);
      // A food without the core values is not usable; keep it for a hand fix instead of guessing.
      if ([v.kcal, v.protein_g, v.fat_g, v.carbs_g].includes(null)) {
        toReview(i, "USDA food lacks energy or macros", m.fdcId);
        continue;
      }
      nutrition.set(i.id!, nutritionRow(i.id!, m.fdcId!, v, m.approximate, m.note));
      review.delete(i.id!);
      accepted++;
    }
  }
  for (const id of nutrition.keys()) review.delete(id);

  writeRows(NUTRITION, NUTRITION_COLS, [...nutrition.values()]);
  writeRows(REVIEW, REVIEW_COLS, [...review.values()]);
  const reviewed = picked.filter((i) => review.has(i.id!)).length;
  console.log(`accepted ${accepted}, review ${reviewed}, negligible ${spices.length}, cost ${usd(cost)}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
