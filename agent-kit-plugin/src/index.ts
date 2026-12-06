// Swap Guard plugin for Solana Agent Kit.
// Adds the guardCheck method and a GUARDED_SWAP action description. The plugin only talks to the
// Swap Guard server, so no CoinGecko key is needed in the agent process.
// Types are loose on purpose so it works across Agent Kit v2 releases.

export type GuardOptions = { url: string; apiKey: string };
export type GuardInput = { inputMint: string; outputMint: string; amount: number; maxGapPct?: number };
export type GuardResult = { verdict: "pass" | "warn" | "block"; allowed: boolean; summary: string; gapPct: number | null; checks: { status: string; label: string; detail: string }[] };

async function guardCheck(opts: GuardOptions, input: GuardInput): Promise<GuardResult> {
  const res = await fetch(`${opts.url.replace(/\/$/, "")}/api/v1/check`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({ ...input, policy: input.maxGapPct ? { blockGapPct: input.maxGapPct } : undefined }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Swap Guard ${res.status}: ${body.error || "request failed"}`);
  return { verdict: body.verdict, allowed: body.allowed, summary: body.report.summary, gapPct: body.report.market.gapPct, checks: body.report.checks };
}

export default function SwapGuardPlugin(opts: GuardOptions) {
  return {
    name: "swap-guard",
    methods: {
      guardCheck: async (_agent: unknown, input: GuardInput) => guardCheck(opts, input),
      guardedSwap: async (agent: any, input: GuardInput) => {
        const r = await guardCheck(opts, input);
        if (!r.allowed) throw new Error(`Swap Guard blocked the swap: ${r.summary}`);
        if (typeof agent?.methods?.trade !== "function") throw new Error("Agent has no trade method. Add the Token plugin.");
        return agent.methods.trade(agent, input.outputMint, input.amount, input.inputMint);
      },
    },
    actions: [
      {
        name: "GUARDED_SWAP",
        similes: ["safe swap", "checked swap", "swap with guard"],
        description: "Check a swap against CoinGecko prices and token safety, then trade only if allowed.",
        examples: [],
        schema: { type: "object", properties: { inputMint: { type: "string" }, outputMint: { type: "string" }, amount: { type: "number" } }, required: ["inputMint", "outputMint", "amount"] },
        handler: async (agent: any, input: GuardInput) => {
          const r = await guardCheck(opts, input);
          if (!r.allowed) return { status: "blocked", message: r.summary, checks: r.checks };
          const tx = await agent.methods.trade(agent, input.outputMint, input.amount, input.inputMint);
          return { status: "success", signature: tx, guard: r.summary };
        },
      },
    ],
    initialize: () => {},
  };
}
