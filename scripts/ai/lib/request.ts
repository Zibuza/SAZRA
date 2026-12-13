// Builds Messages params for one batch request and classifies its result.
// Same tool, caching and retry rules as _shared/anthropic.ts (the sync path).
import type Anthropic from "@anthropic-ai/sdk";
import type { CallStatus } from "../../../supabase/functions/_shared/anthropic.ts";
import { costMicroUsd, totalInputTokens, type ModelId } from "../../../supabase/functions/_shared/cost.ts";
import { toJsonSchema } from "../../../supabase/functions/_shared/json-schema.ts";
import { ANSWER_TOOL, buildNoToolMessage, buildRetryMessage } from "../../../supabase/functions/_shared/retry.ts";
import * as s from "../../../supabase/functions/_shared/schemas.ts";
import { toolChoiceFor } from "../../../supabase/functions/_shared/tool-choice.ts";

/** Schemas are named, not passed, so a run can be resumed from batch.json. */
export const SCHEMAS = {
  ping: s.PingSchema,
  nutritionMatch: s.NutritionMatchSchema,
  productMap: s.ProductMapSchema,
  priceEstimate: s.PriceEstimateSchema,
  recipeDraft: s.RecipeDraftSchema,
  searchIntent: s.SearchIntentSchema,
};
export type SchemaName = keyof typeof SCHEMAS;

export type BatchRequest = {
  customId: string;
  system: string;
  user: string;
  schema: SchemaName;
  toolDescription: string;
  maxTokens?: number;
  /** Retry round only: the failed assistant turn and the correction. */
  followUp?: Anthropic.MessageParam[];
};

export type ResultLine = {
  customId: string;
  status: CallStatus;
  data?: unknown;
  reason?: string;
  inputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
  /** Set when this request belongs in the retry round. */
  retry?: BatchRequest;
};

export function toParams(r: BatchRequest, model: ModelId): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model,
    max_tokens: r.maxTokens ?? 4096,
    system: [{ type: "text", text: r.system, cache_control: { type: "ephemeral" } }],
    tools: [
      {
        name: ANSWER_TOOL,
        description: r.toolDescription,
        input_schema: toJsonSchema(SCHEMAS[r.schema]) as Anthropic.Tool.InputSchema,
        strict: true,
      },
    ],
    tool_choice: toolChoiceFor(model),
    messages: [{ role: "user", content: r.user }, ...(r.followUp ?? [])],
  };
}

export type BatchResult = Anthropic.Messages.MessageBatchResult;

/** `round` 1 may be retried; round 2 failures are final. */
export function classify(req: BatchRequest, result: BatchResult, model: ModelId, round: 1 | 2): ResultLine {
  const line: ResultLine = { customId: req.customId, status: "ok", inputTokens: 0, outputTokens: 0, costMicroUsd: 0 };
  const retryable = round === 1;

  if (result.type !== "succeeded") {
    const err = result.type === "errored" ? result.error.error : null;
    line.status = "http_error";
    line.reason = err ? `${err.type}: ${err.message}` : result.type;
    const resubmit = result.type === "expired" || (err !== null && err.type !== "invalid_request_error");
    if (retryable && resubmit) line.retry = req;
    return line;
  }

  const msg = result.message;
  line.inputTokens = totalInputTokens(msg.usage);
  line.outputTokens = msg.usage.output_tokens;
  line.costMicroUsd = costMicroUsd(model, msg.usage, { batch: true });
  if (msg.stop_reason === "refusal") return { ...line, status: "refused", reason: "refusal" };

  const call = msg.content.find((b) => b.type === "tool_use" && b.name === ANSWER_TOOL);
  const tool = call?.type === "tool_use" ? call : null;
  const parsed = tool ? SCHEMAS[req.schema].safeParse(tool.input) : null;
  if (parsed?.success) return { ...line, data: parsed.data };

  line.status = retryable ? "invalid" : "quarantine";
  line.reason = parsed ? buildRetryMessage(parsed.error) : `no tool call (stop_reason ${msg.stop_reason})`;
  if (retryable) {
    const correction: Anthropic.MessageParam =
      tool && parsed
        ? {
            role: "user",
            content: [
              { type: "tool_result", tool_use_id: tool.id, is_error: true, content: buildRetryMessage(parsed.error) },
            ],
          }
        : { role: "user", content: buildNoToolMessage() };
    line.retry = { ...req, followUp: [{ role: "assistant", content: msg.content }, correction] };
  }
  return line;
}
