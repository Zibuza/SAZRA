// Run: npx vitest run scripts/ai   (fake Batches API and database, no network)
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAiClient, type BatchRequest, type BatchesApi } from "./client.ts";
import type { CallLogRow } from "../../../supabase/functions/_shared/anthropic.ts";

const MODEL = "claude-haiku-5-5";
const usage = { input_tokens: 1000, output_tokens: 100 };
const reply = (input: unknown) => ({
  type: "succeeded",
  message: { content: [{ type: "tool_use", id: "tu_1", name: "answer", input }], stop_reason: "tool_use", usage },
});
const ping = (customId: string): BatchRequest => ({
  customId,
  system: "sys",
  user: "ping",
  schema: "ping",
  toolDescription: "health",
});

let dir: string;
let logs: CallLogRow[];
let created: { custom_id: string; params: any }[][];
let answers: Record<string, unknown>[];
let enabled: boolean;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "ai-runs-"));
  logs = [];
  created = [];
  answers = [];
  enabled = true;
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function makeClient(polls = 0) {
  let remaining = polls;
  const sleeps: number[] = [];
  const batches: BatchesApi = {
    async create({ requests }) {
      created.push(requests);
      return { id: `msgbatch_${created.length}` };
    },
    async retrieve() {
      return { processing_status: remaining-- > 0 ? "in_progress" : "ended" };
    },
    async results(id) {
      const round = Number(id.split("_")[1]) - 1;
      return (async function* () {
        for (const [custom_id, result] of Object.entries(answers[round] ?? {})) {
          yield { custom_id, result: result as any };
        }
      })();
    },
  };
  const db = {
    configRows: async () => [{ key: "ai_enabled", value: enabled }],
    spentSince: async () => 0,
    insertLog: async (row: CallLogRow) => void logs.push(row),
  };
  const client = createAiClient({ batches, db, apiKey: "test", runsDir: dir, sleep: async (ms) => void sleeps.push(ms) });
  return { client, sleeps };
}

const opts = { fn: "test", model: MODEL } as const;

describe("batch client", () => {
  it("validates results and logs each one once at the batch rate, also on resume", async () => {
    answers = [{ a: reply({ ok: true }), b: reply({ ok: true }) }];
    const { client, sleeps } = makeClient(2);
    const run = await client.createBatch([ping("a"), ping("b")], opts);
    await client.waitForBatch(run.runId);
    expect(sleeps).toEqual([30_000, 30_000]);
    const first = await client.getResults(run.runId);
    // a new client has only what is on disk
    const again = await makeClient().client.getResults(run.runId);
    expect(again).toEqual(first);
    expect(first.map((r) => [r.customId, r.status, r.data])).toEqual([
      ["a", "ok", { ok: true }],
      ["b", "ok", { ok: true }],
    ]);
    // (1000 × $0.10 + 100 × $0.50) / MTok, halved for batch = 75 µ$
    expect(logs.map((l) => l.cost_micro_usd)).toEqual([75, 75]);
  });

  it("retries an invalid result once with the validation errors, then quarantines", async () => {
    answers = [{ a: reply({ ok: false }), b: reply({ ok: true }) }, { a: reply({ ok: false }) }];
    const { client } = makeClient();
    const run = await client.createBatch([ping("a"), ping("b")], opts);
    const out = await client.finishRun(run.runId);
    expect(created).toHaveLength(2);
    expect(created[1]!.map((r) => r.custom_id)).toEqual(["a"]);
    const retry = created[1]![0]!.params.messages;
    expect(retry).toHaveLength(3);
    expect(retry[2].content[0]).toMatchObject({ type: "tool_result", tool_use_id: "tu_1", is_error: true });
    expect(out.map((r) => [r.customId, r.status])).toEqual([
      ["a", "quarantine"],
      ["b", "ok"],
    ]);
    expect(logs.map((l) => l.status)).toEqual(["invalid", "ok", "quarantine"]);
    // finishing again submits and logs nothing new
    await client.finishRun(run.runId);
    expect(created).toHaveLength(2);
    expect(logs).toHaveLength(3);
  });

  it("resubmits an expired request and reports an invalid_request error without retrying", async () => {
    const bad = { type: "errored", error: { error: { type: "invalid_request_error", message: "nope" } } };
    answers = [{ a: { type: "expired" }, b: bad }, { a: reply({ ok: true }) }];
    const { client } = makeClient();
    const out = await client.finishRun((await client.createBatch([ping("a"), ping("b")], opts)).runId);
    expect(created[1]!.map((r) => r.custom_id)).toEqual(["a"]);
    expect(out.map((r) => [r.customId, r.status])).toEqual([
      ["a", "ok"],
      ["b", "http_error"],
    ]);
    expect(out[1]!.reason).toContain("nope");
  });

  it("submits nothing when AI is off", async () => {
    enabled = false;
    const { client } = makeClient();
    await expect(client.createBatch([ping("a")], opts)).rejects.toThrow("AI_DISABLED");
    expect(created).toHaveLength(0);
  });
});
