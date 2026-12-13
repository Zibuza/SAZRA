// Node client for batch jobs: runSync, createBatch, waitForBatch, getResults, finishRun.
// Every call checks ai_enabled and the monthly budget first, and is logged to ai_call_log.
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { config } from "dotenv";
import { callTool, type CallLogRow, type ToolCallResult } from "../../../supabase/functions/_shared/anthropic.ts";
import { decideBudget, monthStartUtc, parseAiConfig } from "../../../supabase/functions/_shared/budget.ts";
import type { ModelId } from "../../../supabase/functions/_shared/cost.ts";
import { createAiDb, type AiDb } from "../../../supabase/functions/_shared/db.ts";
import { classify, SCHEMAS, toParams, type BatchRequest, type BatchResult, type ResultLine } from "./request.ts";
import { appendResult, loadRun, newRunId, readResults, saveRun, type RunMeta } from "./store.ts";

export type { BatchRequest, ResultLine, SchemaName } from "./request.ts";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../../..");
const POLL_MS = 30_000;

/** The part of `client.messages.batches` used here. */
export type BatchesApi = {
  create(body: {
    requests: { custom_id: string; params: Anthropic.MessageCreateParamsNonStreaming }[];
  }): Promise<{ id: string }>;
  retrieve(id: string): Promise<{ processing_status: string }>;
  results(id: string): Promise<AsyncIterable<{ custom_id: string; result: BatchResult }>>;
};

export type ClientDeps = {
  batches: BatchesApi;
  db: Pick<AiDb, "configRows" | "spentSince" | "insertLog">;
  apiKey: string;
  runsDir: string;
  sleep?: (ms: number) => Promise<void>;
  onPoll?: (status: string) => void;
};

export type RunOptions = { fn: string; model: ModelId };

export function createAiClient(d: ClientDeps) {
  const sleep = d.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function guard() {
    const cfg = parseAiConfig(await d.db.configRows());
    const monthSpentMicroUsd = cfg.aiEnabled ? await d.db.spentSince(monthStartUtc()) : 0;
    return decideBudget({ config: cfg, monthSpentMicroUsd });
  }

  async function submit(requests: BatchRequest[], o: RunOptions, round: 1 | 2): Promise<RunMeta> {
    const ids = new Set(requests.map((r) => r.customId));
    if (!requests.length || ids.size !== requests.length) throw new Error("need requests with unique customIds");
    const gate = await guard();
    if (!gate.allow) throw new Error(`AI call denied: ${gate.code}`);
    const batch = await d.batches.create({
      requests: requests.map((r) => ({ custom_id: r.customId, params: toParams(r, o.model) })),
    });
    const meta: RunMeta = { runId: newRunId(o.fn), batchId: batch.id, fn: o.fn, model: o.model, round, requests };
    saveRun(d.runsDir, meta);
    return meta;
  }

  async function waitForBatch(runId: string): Promise<void> {
    const { batchId } = loadRun(d.runsDir, runId);
    for (;;) {
      const { processing_status } = await d.batches.retrieve(batchId);
      if (processing_status === "ended") return;
      d.onPoll?.(processing_status);
      await sleep(POLL_MS);
    }
  }

  /** Validates, logs and stores each result once; results already on disk are not logged again. */
  async function getResults(runId: string): Promise<ResultLine[]> {
    const meta = loadRun(d.runsDir, runId);
    const done = new Set(readResults(d.runsDir, runId).map((r) => r.customId));
    if (done.size < meta.requests.length) {
      for await (const { custom_id, result } of await d.batches.results(meta.batchId)) {
        const req = meta.requests.find((r) => r.customId === custom_id);
        if (!req || done.has(custom_id)) continue;
        const line = classify(req, result, meta.model, meta.round);
        await d.db.insertLog({
          fn: meta.fn,
          model: meta.model,
          input_tokens: line.inputTokens,
          output_tokens: line.outputTokens,
          cost_micro_usd: line.costMicroUsd,
          status: line.status,
          device_hash: null,
        });
        appendResult(d.runsDir, runId, line);
        done.add(custom_id);
      }
    }
    // batch results arrive in any order; return them in request order
    const byId = new Map(readResults(d.runsDir, runId).map((r) => [r.customId, r]));
    return meta.requests.flatMap((r) => byId.get(r.customId) ?? []);
  }

  return {
    createBatch: (requests: BatchRequest[], o: RunOptions) => submit(requests, o, 1),
    waitForBatch,
    getResults,

    /** Waits, reads results and runs the one retry round. Safe to call again for the same runId. */
    async finishRun(runId: string): Promise<ResultLine[]> {
      await waitForBatch(runId);
      const first = await getResults(runId);
      const retries = first.flatMap((r) => r.retry ?? []);
      if (!retries.length) return first;

      const meta = loadRun(d.runsDir, runId);
      if (!meta.retryRunId) {
        meta.retryRunId = (await submit(retries, meta, 2)).runId;
        saveRun(d.runsDir, meta);
      }
      await waitForBatch(meta.retryRunId);
      const second = new Map((await getResults(meta.retryRunId)).map((r) => [r.customId, r]));
      return first.map((r) => second.get(r.customId) ?? r);
    },

    /** One immediate call, for a job that cannot wait for a batch. Logged by callTool. */
    async runSync(r: Omit<BatchRequest, "customId" | "followUp">, o: RunOptions): Promise<ToolCallResult<unknown>> {
      const result = await callTool<unknown>({
        ...o,
        apiKey: d.apiKey,
        system: r.system,
        user: r.user,
        schema: SCHEMAS[r.schema],
        toolDescription: r.toolDescription,
        maxTokens: r.maxTokens,
        guard,
        log: (row: CallLogRow) => d.db.insertLog(row),
      });
      appendResult(d.runsDir, "sync", { fn: o.fn, at: new Date().toISOString(), ...result });
      return result;
    },
  };
}

/** Real client from .env. Errors name the missing variable, never its value. */
export function aiClientFromEnv(extra: Pick<ClientDeps, "onPoll"> = {}) {
  config({ path: resolve(ROOT, ".env"), quiet: true });
  const env = (name: string) => {
    const v = process.env[name];
    if (!v) throw new Error(`missing ${name} in .env`);
    return v;
  };
  const apiKey = env("SAZRA_ANTHROPIC_KEY");
  // baseURL and authToken are pinned so ANTHROPIC_* shell variables cannot redirect the key.
  const sdk = new Anthropic({ apiKey, authToken: null, baseURL: "https://api.anthropic.com" });
  return createAiClient({
    ...extra,
    apiKey,
    batches: sdk.messages.batches,
    db: createAiDb(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")),
    runsDir: resolve(ROOT, "data/ai-runs"),
  });
}
