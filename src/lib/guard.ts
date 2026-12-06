// The guard: one Jupiter quote, checked against CoinGecko data before anyone signs.
//
// CoinGecko calls per check (KIT.md section 3):
//   /onchain/simple/networks/solana/token_price/{in,out}   onchain price, 24h change, liquidity
//   /onchain/networks/solana/tokens/{mint}?include=top_pools  name, logo, decimals, pools
//   /onchain/networks/solana/tokens/{mint}/info              GT Score, mint and freeze authority, holders
// Every score and verdict below is computed by Swap Guard, not a CoinGecko field.

import "server-only";
import { tokenPrices, tokenWithPools, tokenInfo, cgTry, type TokenInfo } from "@/lib/cg";
import { jupQuote, routeLabel, type JupQuote } from "@/lib/jupiter";
import { mintDecimals } from "./chain";
import { sanitizePolicy, type Policy } from "./policy";
import { PRESETS, STABLES } from "./tokens";

export type Status = "pass" | "warn" | "block" | "info";
export type Check = { id: string; label: string; status: Status; detail: string; source: string };

export type GuardReport = {
  id: string;
  at: string;
  input: TokenSide;
  output: TokenSide & { minOut: number; liquidityUsd: number | null; topPool: string | null; poolCount: number };
  quote: { route: string; priceImpactPct: number; slippageBps: number; hops: number };
  market: { gapPct: number | null; quoteRate: number; marketRate: number | null };
  checks: Check[];
  verdict: "pass" | "warn" | "block";
  summary: string;
  sources: string[];
  policy: Policy;
};

type TokenSide = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  decimals: number;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  change24h: number | null;
};

const rank: Record<Status, number> = { info: 0, pass: 0, warn: 1, block: 2 };
const fmt = (v: number, d = 2) => (Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(d));

export async function runGuard(args: {
  inputMint: string;
  outputMint: string;
  amount: number;
  policy?: Partial<Policy>;
}): Promise<{ report: GuardReport; quote: JupQuote }> {
  const policy = sanitizePolicy(args.policy);
  const { inputMint, outputMint } = args;
  if (inputMint === outputMint) throw new Error("Pick two different tokens.");
  if (!(args.amount > 0)) throw new Error("Enter an amount above zero.");

  const sources = new Set<string>();
  sources.add("/onchain/simple/networks/solana/token_price/{addresses}");
  sources.add("/onchain/networks/solana/tokens/{address}?include=top_pools");
  if (inputMint === PRESETS[0].mint || outputMint === PRESETS[0].mint) sources.add("/simple/price?ids=solana");

  // Market data first (parallel), then decimals and the quote.
  const [prices, inTok, outTok] = await Promise.all([
    tokenPrices([inputMint, outputMint]),
    tokenWithPools(inputMint).catch(() => null),
    tokenWithPools(outputMint).catch(() => null),
  ]);
  const inDec = await mintDecimals(inputMint, inTok?.decimals);
  const outDec = await mintDecimals(outputMint, outTok?.decimals);
  const rawIn = BigInt(Math.floor(args.amount * 10 ** inDec)).toString();
  if (rawIn === "0") throw new Error("Amount is too small for this token.");

  const quote = await jupQuote({ inputMint, outputMint, amount: rawIn, slippageBps: policy.slippageBps });
  const outAmt = Number(quote.outAmount) / 10 ** outDec;
  const minOut = Number(quote.otherAmountThreshold) / 10 ** outDec;
  const impact = Number(quote.priceImpactPct || 0) * 100;

  const pIn = prices[inputMint]?.price ?? inTok?.priceUsd ?? null;
  const pOut = prices[outputMint]?.price ?? outTok?.priceUsd ?? null;
  const inUsd = pIn !== null ? args.amount * pIn : null;
  const outUsd = pOut !== null ? outAmt * pOut : null;
  const gapPct = inUsd && outUsd ? ((outUsd - inUsd) / inUsd) * 100 : null;
  const quoteRate = outAmt / args.amount;
  const marketRate = pIn && pOut ? pIn / pOut : null;

  const preset = (m: string) => PRESETS.find((p) => p.mint === m);
  const side = (mint: string, t: typeof inTok, amount: number, price: number | null, dec: number): TokenSide => ({
    mint,
    symbol: t?.symbol || preset(mint)?.symbol || mint.slice(0, 4),
    name: t?.name || preset(mint)?.name || "Unknown token",
    image: t?.image || null,
    decimals: dec,
    amount,
    priceUsd: price,
    valueUsd: price !== null ? amount * price : null,
    change24h: prices[mint]?.change24h ?? null,
  });

  const checks: Check[] = [];

  // 1. Quote against CoinGecko market price
  if (gapPct === null) {
    checks.push({ id: "gap", label: "Quote vs market price", status: "warn", detail: "CoinGecko has no onchain price for one side, so the quote can't be compared.", source: "/onchain/simple/networks/solana/token_price" });
  } else {
    const loss = -gapPct;
    const status: Status = loss >= policy.blockGapPct ? "block" : loss >= policy.warnGapPct ? "warn" : "pass";
    checks.push({
      id: "gap",
      label: "Quote vs market price",
      status,
      detail: `You get $${fmt(outUsd!)} for $${fmt(inUsd!)} at CoinGecko prices: ${gapPct >= 0 ? "+" : ""}${gapPct.toFixed(2)}%. Limit: warn at -${policy.warnGapPct}%, block at -${policy.blockGapPct}%.`,
      source: "/onchain/simple/networks/solana/token_price",
    });
  }

  // 2. Price impact reported by the route
  checks.push({
    id: "impact",
    label: "Route price impact",
    status: impact > policy.maxPriceImpactPct ? "block" : impact > policy.maxPriceImpactPct / 2 ? "warn" : "pass",
    detail: `${impact.toFixed(3)}% across ${quote.routePlan.length} hop${quote.routePlan.length === 1 ? "" : "s"} (${routeLabel(quote)}). Limit ${policy.maxPriceImpactPct}%.`,
    source: "Jupiter quote",
  });

  // 3. Liquidity of the token you receive, and trade size against it
  const liq = prices[outputMint]?.reserveUsd ?? outTok?.reserveUsd ?? null;
  if (!STABLES.has(outputMint) && outputMint !== PRESETS[0].mint) {
    checks.push({
      id: "liquidity",
      label: "Liquidity of what you receive",
      status: liq === null ? "warn" : liq < policy.minLiquidityUsd ? "block" : "pass",
      detail: liq === null ? "No liquidity figure from CoinGecko." : `$${fmt(liq, 0)} in pools tracked by CoinGecko. Minimum $${fmt(policy.minLiquidityUsd, 0)}.`,
      source: "/onchain/simple/networks/solana/token_price (total_reserve_in_usd)",
    });
    if (liq && inUsd) {
      const share = (inUsd / liq) * 100;
      checks.push({
        id: "size",
        label: "Trade size vs liquidity",
        status: share > policy.maxTradeShareOfLiquidityPct ? "warn" : "pass",
        detail: `This trade is ${share < 0.01 ? "<0.01" : share.toFixed(2)}% of the token's liquidity. Warn above ${policy.maxTradeShareOfLiquidityPct}%.`,
        source: "/onchain/simple/networks/solana/token_price",
      });
    }
  }

  // 4. Safety of every non stable, non SOL token in the trade
  const unknownSides = [inputMint, outputMint].filter((m) => !STABLES.has(m) && m !== PRESETS[0].mint);
  for (const mint of unknownSides) {
    sources.add("/onchain/networks/solana/tokens/{address}/info");
    const info: TokenInfo | null = await tokenInfo(mint).catch(() => null);
    const sym = info?.symbol || preset(mint)?.symbol || mint.slice(0, 4);
    if (!info) {
      checks.push({ id: `info-${mint}`, label: `${sym} token info`, status: "warn", detail: "CoinGecko has no token info for this mint yet.", source: "/onchain/networks/solana/tokens/{address}/info" });
      continue;
    }
    const verified = info.gtVerified;
    const mintLive = info.mintAuthority === "yes";
    const freezeLive = info.freezeAuthority === "yes";
    checks.push({
      id: `mint-${mint}`,
      label: `${sym} mint authority`,
      status: info.mintAuthority === null ? "info" : !mintLive ? "pass" : verified ? "info" : policy.blockMintAuthority ? "block" : "warn",
      detail: info.mintAuthority === null
        ? "Not reported by CoinGecko."
        : !mintLive
        ? "Renounced. Supply can't be inflated."
        : verified
        ? "Live, on a GeckoTerminal verified token (issuer controlled, as with tokenized stocks and stablecoins)."
        : "Live on an unverified token. The creator can mint more at any time.",
      source: "/onchain/networks/solana/tokens/{address}/info",
    });
    checks.push({
      id: `freeze-${mint}`,
      label: `${sym} freeze authority`,
      status: info.freezeAuthority === null ? "info" : !freezeLive ? "pass" : verified ? "info" : policy.blockFreezeAuthority ? "block" : "warn",
      detail: info.freezeAuthority === null ? "Not reported by CoinGecko." : !freezeLive ? "Renounced. Your balance can't be frozen." : verified ? "Live, on a verified issuer token." : "Live on an unverified token. Your tokens could be frozen.",
      source: "/onchain/networks/solana/tokens/{address}/info",
    });
    if (info.gtScore !== null) {
      checks.push({
        id: `gt-${mint}`,
        label: `${sym} GT Score`,
        status: info.gtScore < policy.minGtScore ? "warn" : "pass",
        detail: `${info.gtScore.toFixed(0)} / 100 (CoinGecko GeckoTerminal trust score). Warn below ${policy.minGtScore}.`,
        source: "/onchain/networks/solana/tokens/{address}/info",
      });
    }
    if (info.top10Pct !== null) {
      checks.push({
        id: `holders-${mint}`,
        label: `${sym} holder concentration`,
        status: info.top10Pct > policy.maxTop10HoldersPct ? "warn" : "pass",
        detail: `Top 10 wallets hold ${info.top10Pct.toFixed(1)}%. Warn above ${policy.maxTop10HoldersPct}%.`,
        source: "/onchain/networks/solana/tokens/{address}/info",
      });
    }
  }

  // 5. Price momentum (info only)
  const ch = prices[outputMint]?.change24h;
  if (ch !== null && ch !== undefined && Math.abs(ch) > 25) {
    checks.push({ id: "momentum", label: "24h move", status: "warn", detail: `${ch > 0 ? "+" : ""}${ch.toFixed(1)}% in 24h on what you receive. Expect fast moving quotes.`, source: "/onchain/simple/networks/solana/token_price" });
  }

  const worst = checks.reduce((w, c) => (rank[c.status] > rank[w] ? c.status : w), "pass" as Status);
  const verdict = (worst === "info" ? "pass" : worst) as GuardReport["verdict"];
  const blocks = checks.filter((c) => c.status === "block").map((c) => c.label.toLowerCase());
  const warns = checks.filter((c) => c.status === "warn").map((c) => c.label.toLowerCase());
  const summary =
    verdict === "block"
      ? `Blocked: ${blocks.join(", ")}.`
      : verdict === "warn"
      ? `Allowed with care: ${warns.join(", ")}.`
      : gapPct !== null
      ? `Clean quote. ${gapPct >= 0 ? "At or above" : `${(-gapPct).toFixed(2)}% under`} CoinGecko market price.`
      : "Clean quote.";

  const topPool = outTok?.pools?.[0]?.address || null;
  const report: GuardReport = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    input: side(inputMint, inTok, args.amount, pIn, inDec),
    output: { ...side(outputMint, outTok, outAmt, pOut, outDec), minOut, liquidityUsd: liq, topPool, poolCount: outTok?.pools?.length || 0 },
    quote: { route: routeLabel(quote), priceImpactPct: impact, slippageBps: quote.slippageBps, hops: quote.routePlan.length },
    market: { gapPct, quoteRate, marketRate },
    checks,
    verdict,
    summary,
    sources: [...sources],
    policy,
  };
  return { report, quote };
}

/** Pool search for the token picker. */
export async function searchTokens(query: string) {
  const d = await cgTry("/onchain/search/pools", { query, network: "solana", include: "base_token" }, 120);
  const seen = new Map<string, { mint: string; symbol: string; name: string; image: string | null; liquidityUsd: number | null }>();
  for (const inc of (d?.included || []) as any[]) {
    if (inc.type !== "token") continue;
    const a = inc.attributes || {};
    if (!seen.has(a.address)) seen.set(a.address, { mint: a.address, symbol: a.symbol, name: a.name, image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null, liquidityUsd: null });
  }
  for (const p of (d?.data || []) as any[]) {
    const base = (p.relationships?.base_token?.data?.id || "").replace(/^solana_/, "");
    const t = seen.get(base);
    if (t) t.liquidityUsd = Math.max(t.liquidityUsd || 0, Number(p.attributes?.reserve_in_usd || 0));
  }
  return [...seen.values()].sort((a, b) => (b.liquidityUsd || 0) - (a.liquidityUsd || 0)).slice(0, 12);
}
