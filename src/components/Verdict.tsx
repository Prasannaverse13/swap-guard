"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { GuardReport } from "@/lib/guard";
import { num, pct, usd } from "@/lib/format";

const WORD = { pass: "PASS", warn: "WARN", block: "BLOCK", info: "INFO" } as const;
const CLS = { pass: "c-pass", warn: "c-warn", block: "c-block", info: "muted" } as const;

/** Swap Guard's own 0 to 100 score: pass counts 1, warn 0.5, block 0 across the scored checks. */
export function guardScore(r: GuardReport) {
  const scored = r.checks.filter((c) => c.status !== "info");
  if (!scored.length) return 100;
  const pts = scored.reduce((s, c) => s + (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0), 0);
  return Math.round((pts / scored.length) * 100);
}

export function GuardReportView({ r, checking, error }: { r: GuardReport | null; checking: boolean; error: string | null }) {
  const rm = useReducedMotion();
  const total = r?.checks.length ?? 0;
  const [resolved, setResolved] = useState(0);

  // Scan beam sweeps the route row, then each check resolves in turn.
  useEffect(() => {
    if (!r) { setResolved(0); return; }
    if (rm) { setResolved(total); return; }
    setResolved(0);
    let n = 0;
    let iv: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      iv = setInterval(() => {
        n += 1;
        setResolved(n);
        if (n >= total && iv) clearInterval(iv);
      }, 70);
    }, 700);
    return () => { clearTimeout(start); if (iv) clearInterval(iv); };
  }, [r?.id, total, rm]); // eslint-disable-line react-hooks/exhaustive-deps

  const score = useMemo(() => (r ? guardScore(r) : 0), [r]);

  if (!r) {
    return (
      <div className="report" aria-busy={checking}>
        <div className="row between">
          <span className="label">Guard report</span>
          <span className="label">{checking ? "scanning quote" : "idle"}</span>
        </div>
        <div className="plate">
          <div className="plate-word idle num">{checking ? "···" : "—"}</div>
          <div className="prog"><span style={{ transform: "scaleX(0)" }} /></div>
        </div>
        {error ? (
          <p className="notice notice-error" role="alert">{error}</p>
        ) : checking ? (
          <div className="stack" style={{ marginTop: 16 }}>
            <div className="sk" style={{ height: 52 }} />
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="sk" style={{ height: 40, opacity: 1 - i * 0.12 }} />)}
          </div>
        ) : (
          <>
            <p className="small" style={{ margin: "12px 0 16px" }}>
              Every quote is checked before the swap command unlocks: market gap, price impact, liquidity, mint and freeze authority, GT Score and holder concentration. Edit the limits on the Policy page.
            </p>
            {["Price gap vs CoinGecko", "Route price impact", "Liquidity depth", "Mint and freeze authority", "GT Score", "Holder concentration"].map((t) => (
              <div key={t} className="check info" style={{ opacity: 0.55 }}>
                <span className="ck" style={{ background: "transparent", borderColor: "var(--rule)" }} />
                <div><div className="ct" style={{ color: "var(--muted)" }}>{t}</div><div className="ph-line" style={{ width: "55%", marginTop: 6 }} /></div>
                <span className="cs muted">wait</span>
              </div>
            ))}
          </>
        )}
      </div>
    );
  }

  const gap = r.market.gapPct;
  return (
    <div className="report">
      <div className="row between">
        <span className="label">Guard report</span>
        <span className="label">{checking ? "re-scanning" : `checked ${new Date(r.at).toLocaleTimeString()}`}</span>
      </div>

      <div className="plate">
        <div className={`plate-word num ${CLS[r.verdict]}`} role="status" aria-label={`Verdict ${r.verdict}`}>{WORD[r.verdict]}</div>
        <div className="prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label="Guard score">
          <motion.span key={r.id} initial={rm ? { opacity: 0 } : { scaleX: 0 }} animate={rm ? { opacity: 1 } : { scaleX: score / 100 }} transition={{ duration: rm ? 0.2 : 0.9, ease: [0.16, 1, 0.3, 1], delay: rm ? 0 : 0.7 }} />
        </div>
        <div className="row between small">
          <span><span className="num" style={{ color: "var(--text)" }}>{score}</span> / 100 · Swap Guard's own calculation</span>
        </div>
      </div>
      <p className="small" style={{ margin: "10px 0 0", color: "var(--text)" }}>{r.summary}</p>

      <div className="route" aria-label="Route">
        {!rm && <motion.span key={r.id} className="beam" initial={{ x: "-100%", opacity: 1 }} animate={{ x: "0%", opacity: [1, 1, 0] }} transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1], opacity: { duration: 1.1, times: [0, 0.82, 1] } }} />}
        <span className="label">Route · {r.quote.hops} hop{r.quote.hops === 1 ? "" : "s"}</span>
        <span className="route-main">{r.quote.route}</span>
      </div>

      <div className="metrics">
        <div><span className="label">Quote vs market</span><span className="v">{pct(gap)}</span></div>
        <div><span className="label">Price impact</span><span className="v">{r.quote.priceImpactPct.toFixed(3)}%</span></div>
        <div><span className="label">Min out</span><span className="v">{num(r.output.minOut, false)} {r.output.symbol}</span></div>
      </div>
      <div className="small" style={{ marginBottom: 8 }}>
        Pay {num(r.input.amount, false)} {r.input.symbol} ({usd(r.input.valueUsd)}) · slippage {(r.quote.slippageBps / 100).toFixed(2)}%
      </div>

      <div>
        {r.checks.map((c, i) => {
          const done = i < resolved;
          return (
            <div key={c.id} className={`check ${done ? c.status : "info"}`}>
              <span className="ck" style={done ? undefined : { background: "transparent", borderColor: "var(--rule)" }} />
              <div>
                <div className="ct" style={done ? undefined : { color: "var(--muted)" }}>{c.label}</div>
                {done ? <div className="cd">{c.detail}</div> : <div className="ph-line" style={{ width: "55%", marginTop: 6 }} />}
              </div>
              <span className={`cs ${done ? CLS[c.status] : "muted"}`} title={c.source}>{done ? WORD[c.status] : "···"}</span>
            </div>
          );
        })}
      </div>
      <p className="attr" style={{ marginTop: 8 }}>
        Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a>. Checks, score and verdict are Swap Guard's own calculation. Quote from Jupiter.
      </p>
    </div>
  );
}
