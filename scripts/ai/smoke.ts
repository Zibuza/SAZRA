// npm run ai:smoke [-- <runId>]: a 2-request Haiku batch with the ping schema.
// Pass a runId to resume a run that was interrupted.
import { aiClientFromEnv, type BatchRequest } from "./lib/client.ts";

const MODEL = "claude-haiku-5-5";

const request = (customId: string): BatchRequest => ({
  customId,
  system: "You are a health check. Call the answer tool with ok set to true.",
  user: "ping",
  schema: "ping",
  toolDescription: "Return the health check result.",
  maxTokens: 1024,
});

const usd = (microUsd: number) => `$${(microUsd / 1_000_000).toFixed(6)}`;

async function main() {
  const ai = aiClientFromEnv({ onPoll: (status) => console.log(`batch ${status}, checking again in 30 s`) });
  let runId = process.argv[2];
  if (!runId) {
    const run = await ai.createBatch([request("ping-1"), request("ping-2")], { fn: "ai:smoke", model: MODEL });
    runId = run.runId;
    console.log(`submitted ${run.batchId} (run ${runId})`);
  }
  const results = await ai.finishRun(runId);
  for (const r of results) {
    console.log(
      `${r.customId}: ${r.status}  data=${JSON.stringify(r.data ?? null)}  ` +
        `tokens in=${r.inputTokens} out=${r.outputTokens}  cost=${usd(r.costMicroUsd)}`,
    );
    if (r.reason) console.log(`  ${r.reason}`);
  }
  // Final attempts only; a first-round attempt that was retried is logged in ai_call_log.
  const total = results.reduce((sum, r) => sum + r.costMicroUsd, 0);
  const valid = results.filter((r) => r.status === "ok").length;
  console.log(`valid ${valid}/${results.length}, total cost ${usd(total)}`);
  if (valid !== results.length) process.exitCode = 1;
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
