// data/ai-runs/<runId>/{batch.json, results.jsonl}. Git-ignored; lets an interrupted run resume.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { ModelId } from "../../../supabase/functions/_shared/cost.ts";
import type { BatchRequest, ResultLine } from "./request.ts";

export type RunMeta = {
  runId: string;
  batchId: string;
  fn: string;
  model: ModelId;
  round: 1 | 2;
  requests: BatchRequest[];
  retryRunId?: string;
};

export function newRunId(fn: string, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return `${stamp}-${fn.replace(/[^A-Za-z0-9_-]/g, "-")}-${randomUUID().slice(0, 6)}`;
}

export function saveRun(runsDir: string, meta: RunMeta): void {
  mkdirSync(join(runsDir, meta.runId), { recursive: true });
  writeFileSync(join(runsDir, meta.runId, "batch.json"), JSON.stringify(meta, null, 2));
}

export function loadRun(runsDir: string, runId: string): RunMeta {
  return JSON.parse(readFileSync(join(runsDir, runId, "batch.json"), "utf-8")) as RunMeta;
}

export function readResults(runsDir: string, runId: string): ResultLine[] {
  const file = join(runsDir, runId, "results.jsonl");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as ResultLine);
}

export function appendResult(runsDir: string, runId: string, line: object): void {
  mkdirSync(join(runsDir, runId), { recursive: true });
  appendFileSync(join(runsDir, runId, "results.jsonl"), `${JSON.stringify(line)}\n`);
}
