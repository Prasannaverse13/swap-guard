import { runGuard, type GuardReport } from "@/lib/guard";
import { PRESETS, SOL } from "@/lib/tokens";
import { limited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Public, read only demo of one guard check. No sign in, no wallet, no transaction.
// The pair is fixed (0.1 SOL to BONK) so visitors cannot pick tokens or spend CoinGecko and Jupiter quota.
// The result is cached for 2 minutes and shared, and each IP gets 10 calls a minute.
const BONK = PRESETS.find((p) => p.symbol === "BONK")!.mint;
const AMOUNT = 0.1;
const TTL = 120_000;
let cache: { at: number; report: GuardReport } | null = null;
let inflight: Promise<GuardReport> | null = null;

export async function GET(req: Request) {
  if (limited(req, "demo", 10)) return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429, headers: { "retry-after": "60" } });
  try {
    if (!cache || Date.now() - cache.at > TTL) {
      inflight ??= runGuard({ inputMint: SOL, outputMint: BONK, amount: AMOUNT }).then(({ report }) => report).finally(() => { inflight = null; });
      try {
        cache = { at: Date.now(), report: await inflight };
      } catch (e) {
        if (!cache) throw e; // keep serving the last good report if a refresh fails
      }
    }
    return Response.json({ report: cache!.report, demo: true, cachedAt: cache!.at, note: "Read only demo. Fixed sample pair. Swapping needs a wallet sign in." }, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Demo check failed" }, { status: 502 });
  }
}
