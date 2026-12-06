"use client";
import { useEffect, useRef } from "react";
import type { LogEntry } from "@/lib/store";
import { pct } from "@/lib/format";
import { solscanTx } from "@/lib/tx";

const CLS = { pass: "c-pass", warn: "c-warn", block: "c-block" } as const;

/** Ruled log table. Rows added after first paint slide in with a lime left border that fades. Cards under 720px. */
export function LogTable({ rows, empty }: { rows: LogEntry[]; empty: string }) {
  const known = useRef<Set<string>>(new Set());
  const primed = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => { primed.current = true; rows.forEach((r) => known.current.add(r.id)); }, 900);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (primed.current) rows.forEach((r) => known.current.add(r.id));
  }, [rows]);

  return (
    <div className="table-wrap">
      <table className="table cards">
        <thead>
          <tr><th>Time</th><th>Mode</th><th>Verdict</th><th>Trade</th><th className="r">Vs market</th><th className="r">Impact</th><th>Reason</th><th>Tx</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={8} className="empty" style={{ display: "table-cell" }}>{empty}</td></tr>}
          {rows.map((l) => {
            const fresh = primed.current && !known.current.has(l.id);
            return (
              <tr key={l.id} className={fresh ? "row-new" : undefined}>
                <td data-label="Time" className="num small first">{new Date(l.at).toLocaleString()}</td>
                <td data-label="Mode" className="mono small" style={{ textTransform: "uppercase" }}>{l.mode}</td>
                <td data-label="Verdict"><span className={`vtag ${CLS[l.verdict]}`}>{l.verdict}</span> <span className="small mono">{l.outcome}</span></td>
                <td data-label="Trade" className="num small" style={{ color: "var(--text)" }}>{l.amountIn.toLocaleString("en-US", { maximumFractionDigits: 6 })} {l.symbolIn} → {l.amountOut.toLocaleString("en-US", { maximumFractionDigits: 6 })} {l.symbolOut}</td>
                <td data-label="Vs market" className="r num">{pct(l.gapPct)}</td>
                <td data-label="Impact" className="r num">{l.impactPct.toFixed(3)}%</td>
                <td data-label="Reason" className="small" style={{ maxWidth: 320 }}>{l.summary}</td>
                <td data-label="Tx">{l.signature ? <a className="small mono" href={solscanTx(l.signature)} target="_blank" rel="noreferrer">{l.signature.slice(0, 6)}…</a> : <span className="muted">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
