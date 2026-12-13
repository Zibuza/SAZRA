// Claude Sonnet 5.5 rejects forced tool_choice ("tool"/"any") with a 400; Haiku 5.5 accepts it.
// On Sonnet we send "auto" with a strict tool and the prompt's "Answer only through the tool";
// a reply without the tool call is handled like a validation failure (one retry).
import type { ModelId } from "./cost.ts";
import { ANSWER_TOOL } from "./retry.ts";

export type ToolChoice =
  | { type: "tool"; name: string; disable_parallel_tool_use: true }
  | { type: "auto"; disable_parallel_tool_use: true };

export function toolChoiceFor(model: ModelId): ToolChoice {
  return model === "claude-haiku-5-5"
    ? { type: "tool", name: ANSWER_TOOL, disable_parallel_tool_use: true }
    : { type: "auto", disable_parallel_tool_use: true };
}
