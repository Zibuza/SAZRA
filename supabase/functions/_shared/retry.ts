// Builds the single retry message sent back to the model after a failed validation.
import type { ZodError } from "zod";

export const ANSWER_TOOL = "answer";
const MAX_ISSUES = 20;

export function buildRetryMessage(error: ZodError): string {
  const issues = error.issues;
  const lines = issues.slice(0, MAX_ISSUES).map((i) => {
    const path = i.path.length ? i.path.join(".") : "(root)";
    return `- ${path}: ${i.message}`;
  });
  const more = issues.length > MAX_ISSUES ? [`(and ${issues.length - MAX_ISSUES} more issues of the same kind)`] : [];
  return [
    "Your tool input failed validation:",
    ...lines,
    ...more,
    `Call the ${ANSWER_TOOL} tool again with the complete corrected input. Change only what the errors require.`,
  ].join("\n");
}

export function buildNoToolMessage(): string {
  return `You did not call the ${ANSWER_TOOL} tool. Answer only by calling the ${ANSWER_TOOL} tool with the complete input.`;
}
