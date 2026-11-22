/**
 * import-prices.ts
 * Validates and imports a price CSV into Supabase for a given branch.
 * Usage: npx tsx scripts/import-prices.ts <csv> --branch <id> [--apply]
 * Without --apply: dry-run (prints counts, no DB writes).
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (only when --apply or anomaly check).
 *
 * CSV columns: sku_id, price_gel, observed_at
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyPriceRow } from "../packages/core/src/pricing/importRules.js";
import type { ActiveOffer } from "../packages/core/src/pricing/importRules.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ---- Arg parsing ----

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const branchIdx = args.indexOf("--branch");
const branchId = branchIdx !== -1 ? args[branchIdx + 1] : undefined;
const csvPath = args.find((a) => !a.startsWith("--") && a !== branchId);

if (!csvPath) {
  console.error("Usage: npx tsx scripts/import-prices.ts <csv> --branch <id> [--apply]");
  process.exit(1);
}
if (!branchId) {
  console.error("Error: --branch <id> is required");
  process.exit(1);
}

// ---- CSV parser ----

function parseCSV(rel: string): Record<string, string>[] {
  const text = readFileSync(resolve(ROOT, rel), "utf-8");
  const lines = text.trim().split(/\r?\n/);
  const headers = (lines[0] ?? "").split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(",");
    return Object.fromEntries(headers.map((h, i) => [h, (vals[i] ?? "").trim()]));
  });
}

// ---- Main ----

async function main() {
  // Load known SKU IDs from local seed data (no network needed)
  const skus = parseCSV("data/skus.csv");
  const knownSkuIds = new Set(skus.map((r) => r["id"] ?? "").filter(Boolean));

  // Load price CSV
  const rows = parseCSV(csvPath!);

  // Fetch active offers (optional — only when Supabase credentials exist)
  const supabaseUrl = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  const activeOffers = new Map<string, ActiveOffer>();

  if (supabaseUrl && serviceKey) {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data, error } = await db
      .from("offers")
      .select("sku_id, price_tetri, observed_at")
      .eq("branch_id", branchId!)
      .eq("state", "ACTIVE");
    if (error) {
      console.warn(`Warning: could not fetch active offers — ${error.message}`);
      console.warn("Anomaly and staleness checks will be skipped.");
    } else if (data) {
      for (const o of data as { sku_id: string; price_tetri: number; observed_at: string }[]) {
        activeOffers.set(o.sku_id, { price_tetri: o.price_tetri, observed_at: o.observed_at });
      }
    }
  } else if (apply) {
    console.error("ERROR: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env");
    process.exit(1);
  } else {
    console.warn("Note: no Supabase credentials — anomaly and staleness checks skipped.\n");
  }

  // ---- Classify rows ----

  const seen = new Map<string, true>();
  let accepted = 0;
  let quarantined = 0;
  let unchanged = 0;
  let duplicate = 0;
  const quarantineLog: { line: number; sku_id: string; reason: string }[] = [];
  const acceptedRows: { sku_id: string; price_tetri: number; observed_at: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const lineNum = i + 2; // +1 for header, +1 for 1-based

    const result = classifyPriceRow(
      {
        sku_id: row["sku_id"] ?? "",
        price_gel: row["price_gel"] ?? "",
        observed_at: row["observed_at"] ?? "",
      },
      activeOffers.get(row["sku_id"] ?? "") ?? null,
      knownSkuIds,
      seen,
    );

    switch (result.outcome) {
      case "accepted":
        accepted++;
        acceptedRows.push({
          sku_id: row["sku_id"]!,
          price_tetri: result.price_tetri,
          observed_at: row["observed_at"]!,
        });
        break;
      case "quarantined":
        quarantined++;
        quarantineLog.push({ line: lineNum, sku_id: row["sku_id"] ?? "", reason: result.reason });
        break;
      case "unchanged":
        unchanged++;
        break;
      case "duplicate":
        duplicate++;
        break;
    }
  }

  // ---- Summary ----

  const total = rows.length;
  console.log(
    apply
      ? `Importing prices (branch ${branchId})...`
      : `Dry run (branch ${branchId}, no changes written):`,
  );
  console.log(`  Total rows  : ${total}`);
  console.log(`  Accepted    : ${accepted}`);
  console.log(`  Quarantined : ${quarantined}`);
  console.log(`  Unchanged   : ${unchanged}`);
  console.log(`  Duplicate   : ${duplicate}`);

  if (quarantineLog.length > 0) {
    console.log("\nQuarantined rows:");
    for (const q of quarantineLog) {
      console.log(`  line ${q.line}: ${q.sku_id} — ${q.reason}`);
    }
  }

  if (!apply) {
    console.log("\nRun with --apply to write accepted rows to Supabase.");
    return;
  }

  // ---- Apply: write accepted rows as ACTIVE offers, supersede previous ----

  if (accepted === 0) {
    console.log("\nNo accepted rows to write.");
    return;
  }

  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(supabaseUrl!, serviceKey!, { auth: { persistSession: false } });

  let written = 0;
  let supersededCount = 0;

  for (const r of acceptedRows) {
    const { error: supErr } = await db
      .from("offers")
      .update({ state: "SUPERSEDED" })
      .eq("sku_id", r.sku_id)
      .eq("branch_id", branchId!)
      .eq("state", "ACTIVE");
    if (supErr) {
      console.warn(`  Warning: could not supersede offer for ${r.sku_id}: ${supErr.message}`);
    } else {
      supersededCount++;
    }

    const { error: insErr } = await db.from("offers").insert({
      sku_id: r.sku_id,
      branch_id: branchId!,
      channel: "IN_STORE",
      price_tetri: r.price_tetri,
      source: "manual_observation",
      observed_at: r.observed_at,
      valid_until: null,
      state: "ACTIVE",
    });
    if (insErr) {
      console.error(`  ERROR inserting offer for ${r.sku_id}: ${insErr.message}`);
    } else {
      written++;
    }
  }

  console.log(`\n  Offers written   : ${written}`);
  console.log(`  Offers superseded: ${supersededCount}`);
  console.log("\nPrice import complete.");
}

main().catch((e) => { console.error(e); process.exit(1); });
