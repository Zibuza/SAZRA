// ai-gateway: the only interactive entry point to the Claude API.
// POST { route, deviceHash, ... } → { ok: true, data } | { ok: false, code }.
// Today only route "ping". Every call is gated by ai_enabled, the monthly budget and the per-device limit.
import { z } from "zod";
import { callTool } from "../_shared/anthropic.ts";
import { decideBudget, hourAgo, monthStartUtc, parseAiConfig } from "../_shared/budget.ts";
import { createAiDb } from "../_shared/db.ts";
import { PingSchema } from "../_shared/schemas.ts";

const RequestSchema = z.object({
  route: z.enum(["ping"]),
  deviceHash: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
});

// Health check only; real prompts are loaded from _shared/prompts/*.md.
const PING_SYSTEM = "You are a health check. Call the answer tool with ok set to true.";

const STATUS: Record<string, number> = {
  BAD_REQUEST: 400,
  METHOD_NOT_ALLOWED: 405,
  RATE_LIMITED: 429,
  AI_DISABLED: 503,
  BUDGET_EXCEEDED: 503,
  AI_REFUSED: 422,
  INVALID_OUTPUT: 502,
  UPSTREAM_ERROR: 502,
  INTERNAL: 500,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const fail = (code: string) => json({ ok: false, code }, STATUS[code] ?? 500);

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail("METHOD_NOT_ALLOWED");
  let input: z.infer<typeof RequestSchema>;
  try {
    const parsed = RequestSchema.safeParse(await req.json());
    if (!parsed.success) return fail("BAD_REQUEST");
    input = parsed.data;
  } catch {
    return fail("BAD_REQUEST");
  }

  try {
    const serviceKey = Deno.env.get("SAZRA_SUPABASE_SECRET_KEY") ?? env("SUPABASE_SERVICE_ROLE_KEY");
    const db = createAiDb(env("SUPABASE_URL"), serviceKey);

    const guard = async () => {
      const config = parseAiConfig(await db.configRows());
      if (!config.aiEnabled) return decideBudget({ config, monthSpentMicroUsd: 0 });
      const [monthSpentMicroUsd, deviceCallsLastHour] = await Promise.all([
        db.spentSince(monthStartUtc()),
        db.deviceCallsSince(input.deviceHash, hourAgo()),
      ]);
      return decideBudget({ config, monthSpentMicroUsd, deviceCallsLastHour });
    };

    // route === "ping"
    const result = await callTool({
      apiKey: env("SAZRA_ANTHROPIC_KEY"),
      fn: "ai-gateway:ping",
      model: "claude-haiku-5-5",
      system: PING_SYSTEM,
      user: "ping",
      schema: PingSchema,
      toolDescription: "Return the health check result.",
      maxTokens: 1024,
      deviceHash: input.deviceHash,
      guard,
      log: async (row) => {
        try {
          await db.insertLog(row);
        } catch (e) {
          console.error(String(e));
        }
      },
    });
    return result.ok ? json(result) : fail(result.code);
  } catch (e) {
    console.error(`ai-gateway: ${e instanceof Error ? e.message : String(e)}`);
    return fail("INTERNAL");
  }
});
