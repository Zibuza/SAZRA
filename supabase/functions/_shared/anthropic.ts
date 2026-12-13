// Messages API call that returns validated tool input. One forced/strict tool, cached system block,
// one retry with the zod errors, then quarantine. Every attempt is logged through `log`.
// No Deno or Node globals: the caller passes the key, the logger and the pre-call guard.
import type { z } from "zod";
import { costMicroUsd, totalInputTokens, type ModelId, type Usage } from "./cost.ts";
import { toJsonSchema } from "./json-schema.ts";
import { ANSWER_TOOL, buildNoToolMessage, buildRetryMessage } from "./retry.ts";
import { toolChoiceFor } from "./tool-choice.ts";
import type { DenyCode } from "./budget.ts";

const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";

export type CallStatus = "ok" | "invalid" | "quarantine" | "refused" | "http_error" | "denied";

export type CallLogRow = {
  fn: string;
  model: ModelId;
  input_tokens: number;
  output_tokens: number;
  cost_micro_usd: number;
  status: CallStatus;
  device_hash: string | null;
};

export type ToolCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: DenyCode | "INVALID_OUTPUT" | "AI_REFUSED" | "UPSTREAM_ERROR" };

export type ToolCallOptions<T> = {
  apiKey: string;
  fn: string;
  model: ModelId;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  toolDescription: string;
  maxTokens?: number;
  deviceHash?: string | null;
  /** Runs before every attempt (ai_enabled, budget, device limit). */
  guard: () => Promise<{ allow: true } | { allow: false; code: DenyCode }>;
  log: (row: CallLogRow) => Promise<void>;
  fetchImpl?: typeof fetch;
};

type Block = { type: string; name?: string; id?: string; input?: unknown };
type ApiResponse = { content: Block[]; stop_reason: string; usage: Usage };
type Message = { role: "user" | "assistant"; content: unknown };

export async function callTool<T>(o: ToolCallOptions<T>): Promise<ToolCallResult<T>> {
  const doFetch = o.fetchImpl ?? fetch;
  const body = {
    model: o.model,
    max_tokens: o.maxTokens ?? 4096,
    system: [{ type: "text", text: o.system, cache_control: { type: "ephemeral" } }],
    tools: [{ name: ANSWER_TOOL, description: o.toolDescription, input_schema: toJsonSchema(o.schema), strict: true }],
    tool_choice: toolChoiceFor(o.model),
  };
  const messages: Message[] = [{ role: "user", content: o.user }];
  const row = (status: CallStatus, usage?: Usage): CallLogRow => ({
    fn: o.fn,
    model: o.model,
    input_tokens: usage ? totalInputTokens(usage) : 0,
    output_tokens: usage?.output_tokens ?? 0,
    cost_micro_usd: usage ? costMicroUsd(o.model, usage) : 0,
    status,
    device_hash: o.deviceHash ?? null,
  });

  for (let attempt = 0; attempt < 2; attempt++) {
    const gate = await o.guard();
    if (!gate.allow) return { ok: false, code: gate.code };

    const res = await doFetch(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": o.apiKey, "anthropic-version": API_VERSION },
      body: JSON.stringify({ ...body, messages }),
    });
    if (!res.ok) {
      // Log status only: an error body may echo request text.
      console.error(`anthropic ${o.fn}: HTTP ${res.status}`);
      await o.log(row("http_error"));
      return { ok: false, code: "UPSTREAM_ERROR" };
    }
    const msg = (await res.json()) as ApiResponse;

    if (msg.stop_reason === "refusal") {
      await o.log(row("refused", msg.usage));
      return { ok: false, code: "AI_REFUSED" };
    }

    const call = msg.content.find((b) => b.type === "tool_use" && b.name === ANSWER_TOOL);
    const parsed = call ? o.schema.safeParse(call.input) : null;
    if (parsed?.success) {
      await o.log(row("ok", msg.usage));
      return { ok: true, data: parsed.data };
    }

    const last = attempt === 1;
    await o.log(row(last ? "quarantine" : "invalid", msg.usage));
    if (last) return { ok: false, code: "INVALID_OUTPUT" };

    // One retry: echo the assistant turn unchanged, then the errors.
    messages.push({ role: "assistant", content: msg.content });
    if (call?.id && parsed) {
      messages.push({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: call.id, is_error: true, content: buildRetryMessage(parsed.error) }],
      });
    } else {
      messages.push({ role: "user", content: buildNoToolMessage() });
    }
  }
  return { ok: false, code: "INVALID_OUTPUT" };
}
