// Guard policy. Shared by the browser (settings page) and the server (which clamps it).
export type Policy = {
  warnGapPct: number;          // quote worse than market by this much: warn
  blockGapPct: number;         // ... by this much: block
  maxPriceImpactPct: number;   // Jupiter price impact above this: block
  minLiquidityUsd: number;     // output token liquidity across pools below this: block
  maxTradeShareOfLiquidityPct: number; // trade size vs liquidity above this: warn
  minGtScore: number;          // CoinGecko GT Score below this: warn
  maxTop10HoldersPct: number;  // top 10 holders above this: warn
  blockMintAuthority: boolean; // live mint authority on an unverified token: block
  blockFreezeAuthority: boolean; // live freeze authority on an unverified token: block
  slippageBps: number;
};

export const DEFAULT_POLICY: Policy = {
  warnGapPct: 1,
  blockGapPct: 3,
  maxPriceImpactPct: 2,
  minLiquidityUsd: 50_000,
  maxTradeShareOfLiquidityPct: 2,
  minGtScore: 40,
  maxTop10HoldersPct: 70,
  blockMintAuthority: true,
  blockFreezeAuthority: true,
  slippageBps: 50,
};

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;
};

export function sanitizePolicy(p: Partial<Policy> | undefined): Policy {
  const d = DEFAULT_POLICY;
  const q = p || {};
  return {
    warnGapPct: clamp(q.warnGapPct, 0.1, 20, d.warnGapPct),
    blockGapPct: clamp(q.blockGapPct, 0.2, 50, d.blockGapPct),
    maxPriceImpactPct: clamp(q.maxPriceImpactPct, 0.1, 50, d.maxPriceImpactPct),
    minLiquidityUsd: clamp(q.minLiquidityUsd, 0, 1e9, d.minLiquidityUsd),
    maxTradeShareOfLiquidityPct: clamp(q.maxTradeShareOfLiquidityPct, 0.01, 100, d.maxTradeShareOfLiquidityPct),
    minGtScore: clamp(q.minGtScore, 0, 100, d.minGtScore),
    maxTop10HoldersPct: clamp(q.maxTop10HoldersPct, 1, 100, d.maxTop10HoldersPct),
    blockMintAuthority: q.blockMintAuthority ?? d.blockMintAuthority,
    blockFreezeAuthority: q.blockFreezeAuthority ?? d.blockFreezeAuthority,
    slippageBps: Math.round(clamp(q.slippageBps, 1, 1000, d.slippageBps)),
  };
}
