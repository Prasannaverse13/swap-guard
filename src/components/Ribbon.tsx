"use client";
import { useEffect, useState } from "react";
import { DEFAULT_POLICY, type Policy } from "@/lib/policy";
import { loadLog, loadPolicy } from "@/lib/store";
import { pct } from "@/lib/format";

type Item = { text: string; state: string; cls: string };

const rules = (p: Policy): Item[] => [
  { text: `Price gap vs CoinGecko warn ${p.warnGapPct}% block ${p.blockGapPct}%`, state: "armed", cls: "c-pass" },
  { text: `Route price impact max ${p.maxPriceImpactPct}%`, state: "armed", cls: "c-pass" },
  { text: `Liquidity min $${p.minLiquidityUsd.toLocaleString("en-US")}`, state: "armed", cls: "c-pass" },
  { text: `Mint authority ${p.blockMintAuthority ? "block" : "warn"}`, state: p.blockMintAuthority ? "block" : "warn", cls: p.blockMintAuthority ? "c-block" : "c-warn" },
  { text: `Freeze authority ${p.blockFreezeAuthority ? "block" : "warn"}`, state: p.blockFreezeAuthority ? "block" : "warn", cls: p.blockFreezeAuthority ? "c-block" : "c-warn" },
  { text: `GT Score warn below ${p.minGtScore}`, state: "armed", cls: "c-pass" },
  { text: `Top 10 holders warn above ${p.maxTop10HoldersPct}%`, state: "armed", cls: "c-pass" },
];

/** Assurance ribbon: your active policy checks and your latest guard decisions, 40s linear loop. */
export function Ribbon({ address }: { address: string }) {
  const [items, setItems] = useState<Item[]>(rules(DEFAULT_POLICY));
  useEffect(() => {
    const build = () => {
      const recent: Item[] = loadLog(address).slice(0, 4).map((l) => ({
        text: `${l.pair} price gap ${pct(l.gapPct)} impact ${l.impactPct.toFixed(2)}%`,
        state: l.verdict,
        cls: l.verdict === "pass" ? "c-pass" : l.verdict === "warn" ? "c-warn" : "c-block",
      }));
      setItems([...recent, ...rules(loadPolicy(address))]);
    };
    build();
    const id = setInterval(build, 8000);
    return () => clearInterval(id);
  }, [address]);

  const row = (suffix: string, hidden?: boolean) =>
    items.map((it, i) => (
      <span className="ribbon-item" key={suffix + i} aria-hidden={hidden || undefined}>
        {it.text} <b className={it.cls}>{it.state}</b>
      </span>
    ));
  return (
    <div className="ribbon" role="region" aria-label="Live guard checks">
      <div className="ribbon-track">
        {row("a")}
        {row("b", true)}
      </div>
    </div>
  );
}
