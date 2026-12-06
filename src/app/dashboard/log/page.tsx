"use client";
import { useEffect, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { useAddress } from "@/components/AppShell";
import { LogTable } from "@/components/LogTable";
import { Reveal } from "@/components/ui";
import { clearLog, loadLog, type LogEntry } from "@/lib/store";

export default function LogPage() {
  const address = useAddress();
  const [log, setLog] = useState<LogEntry[]>([]);
  const [filter, setFilter] = useState<"all" | "live" | "paper" | "block">("all");
  useEffect(() => setLog(loadLog(address)), [address]);

  const rows = log.filter((l) => (filter === "all" ? true : filter === "block" ? l.verdict === "block" : l.mode === filter));

  function exportCsv() {
    const head = "time,mode,verdict,outcome,pair,amount_in,amount_out,gap_pct,impact_pct,signature,summary";
    const body = log.map((l) => [l.at, l.mode, l.verdict, l.outcome, l.pair, l.amountIn, l.amountOut, l.gapPct ?? "", l.impactPct, l.signature || "", JSON.stringify(l.summary)].join(","));
    const blob = new Blob([[head, ...body].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "swap-guard-log.csv";
    a.click();
  }

  return (
    <>
      <Reveal className="hero">
        <h1 className="display">Guard log.<br /><span className="dim">Every decision, with its reason.</span></h1>
        <div className="row-wrap">
          {(["all", "live", "paper", "block"] as const).map((f) => (
            <button key={f} className={`chip ${filter === f ? "on" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "block" ? "blocked" : f}</button>
          ))}
          <button className="cmd" onClick={exportCsv} disabled={!log.length}><Download className="icn" aria-hidden />Export CSV</button>
          <button className="cmd" onClick={() => { if (confirm("Clear the log?")) { clearLog(address); setLog([]); } }} disabled={!log.length}><Trash2 className="icn" aria-hidden />Clear</button>
        </div>
      </Reveal>
      <Reveal delay={0.08}>
        <LogTable rows={rows} empty="Nothing here yet. Run a swap or a paper trade." />
        <div style={{ padding: "14px 24px", borderTop: "1px solid var(--rule)" }}>
          <p className="attr" style={{ margin: 0 }}>Stored in this browser for {address.slice(0, 4)}…{address.slice(-4)}. Verdicts are Swap Guard's own calculation, based on data from CoinGecko API.</p>
        </div>
      </Reveal>
    </>
  );
}
