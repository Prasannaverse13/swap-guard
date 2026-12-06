"use client";
import { useEffect, useState } from "react";
import { useAddress, useToast } from "@/components/AppShell";
import { DEFAULT_POLICY, sanitizePolicy, type Policy } from "@/lib/policy";
import { Check } from "lucide-react";
import { Reveal, Switch } from "@/components/ui";
import { loadPolicy, savePolicy } from "@/lib/store";

type NumKey = { [K in keyof Policy]: Policy[K] extends number ? K : never }[keyof Policy];

const FIELDS: { key: NumKey; label: string; help: string; unit: string; step: number }[] = [
  { key: "warnGapPct", label: "Warn when quote is under market by", help: "Quote value vs CoinGecko onchain price of both tokens.", unit: "%", step: 0.1 },
  { key: "blockGapPct", label: "Block when quote is under market by", help: "Hard stop. The swap button stays locked.", unit: "%", step: 0.1 },
  { key: "maxPriceImpactPct", label: "Max route price impact", help: "As reported by the Jupiter route.", unit: "%", step: 0.1 },
  { key: "slippageBps", label: "Slippage tolerance", help: "Sent to Jupiter. 50 bps = 0.5%.", unit: "bps", step: 5 },
  { key: "minLiquidityUsd", label: "Min liquidity of the token you buy", help: "Total pool reserves tracked by CoinGecko.", unit: "USD", step: 1000 },
  { key: "maxTradeShareOfLiquidityPct", label: "Warn when trade is above this share of liquidity", help: "Big trades in thin pools move price.", unit: "%", step: 0.1 },
  { key: "minGtScore", label: "Warn below GT Score", help: "CoinGecko GeckoTerminal trust score, 0 to 100.", unit: "", step: 1 },
  { key: "maxTop10HoldersPct", label: "Warn when top 10 holders own more than", help: "Holder distribution from CoinGecko token info.", unit: "%", step: 1 },
];

const PRESETS: Record<string, Partial<Policy>> = {
  Strict: { warnGapPct: 0.5, blockGapPct: 1.5, maxPriceImpactPct: 1, minLiquidityUsd: 250_000, minGtScore: 60, maxTop10HoldersPct: 50, slippageBps: 30 },
  Balanced: DEFAULT_POLICY,
  Degen: { warnGapPct: 3, blockGapPct: 8, maxPriceImpactPct: 6, minLiquidityUsd: 10_000, minGtScore: 20, maxTop10HoldersPct: 90, blockMintAuthority: false, slippageBps: 150 },
};

export default function PolicyPage() {
  const address = useAddress();
  const toast = useToast();
  const [p, setP] = useState<Policy>(DEFAULT_POLICY);
  useEffect(() => setP(loadPolicy(address)), [address]);

  function save(next = p) {
    const clean = sanitizePolicy(next);
    if (clean.blockGapPct <= clean.warnGapPct) clean.blockGapPct = clean.warnGapPct + 0.5;
    savePolicy(address, clean);
    setP(clean);
    toast("Policy saved. New checks use it right away.");
  }

  const bools: { key: "blockMintAuthority" | "blockFreezeAuthority"; label: string; help: string }[] = [
    { key: "blockMintAuthority", label: "Block live mint authority on unverified tokens", help: "Off means warn only. Verified issuer tokens (USDC, xStocks) are shown as info, never blocked." },
    { key: "blockFreezeAuthority", label: "Block live freeze authority on unverified tokens", help: "A freeze authority can lock your tokens in your wallet. Off means warn only." },
  ];
  return (
    <>
      <Reveal className="hero">
        <h1 className="display">Your rules.<br /><span className="dim">Enforced on every quote.</span></h1>
        <div className="row-wrap">
          {Object.entries(PRESETS).map(([name, v]) => (
            <button key={name} className="chip" onClick={() => save({ ...DEFAULT_POLICY, ...v } as Policy)}>{name}</button>
          ))}
        </div>
      </Reveal>
      <Reveal delay={0.08}>
        {FIELDS.map((f) => (
          <div key={f.key} className="pol-row">
            <div>
              <label className="h-card" htmlFor={`f-${f.key}`} style={{ fontSize: 16 }}>{f.label}</label>
              <div className="small">{f.help}</div>
            </div>
            <div className="pol-val">
              <input id={`f-${f.key}`} className="input mono" type="number" step={f.step} value={p[f.key]} onChange={(e) => setP({ ...p, [f.key]: Number(e.target.value) })} />
              <span className="pol-unit">{f.unit}</span>
            </div>
          </div>
        ))}
        {bools.map((b) => (
          <div key={b.key} className="pol-row">
            <div>
              <span className="h-card" style={{ fontSize: 16 }}>{b.label}</span>
              <div className="small">{b.help}</div>
            </div>
            <div className="pol-val">
              <span className={`mono small ${p[b.key] ? "c-pass" : ""}`}>{p[b.key] ? "BLOCK" : "WARN"}</span>
              <Switch checked={p[b.key]} onChange={(v) => setP({ ...p, [b.key]: v })} label={b.label} />
            </div>
          </div>
        ))}
      </Reveal>
      <div className="section-tight" style={{ borderTop: "1px solid var(--rule)", borderBottom: 0 }}>
        <div className="row-wrap">
          <button className="cmd cmd-primary cmd-lg" onClick={() => save()}><Check className="icn" aria-hidden />Save policy</button>
          <button className="cmd cmd-lg" onClick={() => save(DEFAULT_POLICY)}>Restore defaults</button>
        </div>
        <p className="attr" style={{ marginTop: 12 }}>Limits are applied to quotes using data from CoinGecko API. Verdicts are Swap Guard's own calculation.</p>
      </div>
    </>
  );
}
