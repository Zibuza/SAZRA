// Service-role access to ai_config and ai_call_log through PostgREST (plain fetch, no supabase-js).
// Server side only: never import this from apps/.
import type { CallLogRow } from "./anthropic.ts";

const PAGE = 1000;

export type AiDb = ReturnType<typeof createAiDb>;

export function createAiDb(url: string, serviceKey: string, fetchImpl: typeof fetch = fetch) {
  const headers: Record<string, string> = { apikey: serviceKey, "content-type": "application/json" };
  // Legacy service_role keys are JWTs and go in Authorization too; new sb_secret_ keys go in apikey only.
  if (serviceKey.startsWith("eyJ")) headers.authorization = `Bearer ${serviceKey}`;
  const rest = `${url.replace(/\/$/, "")}/rest/v1`;

  async function get(path: string, extra: Record<string, string> = {}, method = "GET"): Promise<Response> {
    const res = await fetchImpl(`${rest}/${path}`, { method, headers: { ...headers, ...extra } });
    if (!res.ok) throw new Error(`db ${method} ${path.split("?")[0]}: HTTP ${res.status}`);
    return res;
  }

  return {
    async configRows(): Promise<{ key: string; value: unknown }[]> {
      return (await get("ai_config?select=key,value")).json();
    },

    /** Sum of cost_micro_usd since `sinceIso`, paged so the server's max-rows cap cannot truncate it. */
    async spentSince(sinceIso: string): Promise<number> {
      let total = 0;
      for (let from = 0; ; from += PAGE) {
        const res = await get(
          `ai_call_log?select=cost_micro_usd&created_at=gte.${encodeURIComponent(sinceIso)}&order=id`,
          { range: `${from}-${from + PAGE - 1}` },
        );
        const rows = (await res.json()) as { cost_micro_usd: number }[];
        for (const r of rows) total += Number(r.cost_micro_usd);
        if (rows.length < PAGE) return total;
      }
    },

    async deviceCallsSince(deviceHash: string, sinceIso: string): Promise<number> {
      const res = await get(
        `ai_call_log?select=id&device_hash=eq.${encodeURIComponent(deviceHash)}&created_at=gte.${encodeURIComponent(sinceIso)}`,
        { prefer: "count=exact", range: "0-0" },
        "HEAD",
      );
      const total = res.headers.get("content-range")?.split("/")[1];
      return total && total !== "*" ? Number(total) : 0;
    },

    async insertLog(row: CallLogRow): Promise<void> {
      const res = await fetchImpl(`${rest}/ai_call_log`, {
        method: "POST",
        headers: { ...headers, prefer: "return=minimal" },
        body: JSON.stringify(row),
      });
      if (!res.ok) throw new Error(`db insert ai_call_log: HTTP ${res.status}`);
    },
  };
}
