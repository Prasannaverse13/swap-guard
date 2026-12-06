"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { SwapPanel } from "@/components/SwapPanel";
import { useHoldings } from "@/components/useHoldings";
import { useAddress } from "@/components/AppShell";
import { TokenCell } from "@/components/TokenCell";
import { LogTable } from "@/components/LogTable";
import { CountUp, Reveal } from "@/components/ui";
import { loadLog, type LogEntry } from "@/lib/store";
import { pct, tone, usd } from "@/lib/format";

export default function SwapPage() {
  const address = useAddress();
  const { data, loading, reload } = useHoldings();
  const [log, setLog] = useState<LogEntry[]>([]);
  const refresh = () => { setLog(loadLog(address)); reload(); };
  useEffect(() => { setLog(loadLog(address)); }, [address]);

  const blocked = log.filter((l) => l.verdict === "block").length;
  const gaps = log.map((l) => l.gapPct).filter((g): g is number => g !== null);
  const avgGap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;

  return (
    <>
      <Reveal className="hero">
        <h1 className="display">
          Check the quote.
          <br />
          <span className="dim">Then sign.</span>
        </h1>
        <p className="body">
          Swap Guard re-quotes on Jupiter and checks it against CoinGecko onchain prices and token data on the server. The swap command only unlocks when your policy passes.
        </p>
      </Reveal>

      <Reveal delay={0.06} className="ruled grid-4 keep2">
        <div className="cell stat"><span className="label">Wallet value</span><span className="stat-value">{loading ? <span className="sk" style={{ display: "block", height: 28, width: 110 }} /> : data?.totalUsd != null ? <CountUp value={data.totalUsd} format={(n) => usd(n, { compact: true })} /> : "—"}</span></div>
        <div className="cell stat"><span className="label">Guarded trades</span><span className="stat-value"><CountUp value={log.length} format={(n) => String(Math.round(n))} /></span></div>
        <div className="cell stat"><span className="label">Swaps blocked</span><span className={`stat-value ${blocked ? "c-block" : ""}`}><CountUp value={blocked} format={(n) => String(Math.round(n))} /></span></div>
        <div className="cell stat"><span className="label">Avg quote vs market</span><span className="stat-value">{avgGap === null ? "—" : <CountUp value={avgGap} format={(n) => pct(n)} />}</span></div>
      </Reveal>

      <Reveal delay={0.12}>
        <SwapPanel mode="live" holdings={(data?.rows || []).map((h) => ({ mint: h.mint, symbol: h.symbol, name: h.name, image: h.image, balance: h.amount }))} onDone={refresh} />
      </Reveal>

      <Reveal delay={0.18}>
        <div className="sec-head">
          <h2 className="h-section">Your holdings</h2>
          <button className="cmd" onClick={reload}><RefreshCw className="icn" aria-hidden />Refresh</button>
        </div>
        {loading && <div className="stack" style={{ padding: 24 }}>{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 44 }} />)}</div>}
        {!loading && data?.error && <div style={{ padding: 24 }}><p className="notice notice-warn">{data.error}. Wallet balances need the CoinGecko Analyst key.</p></div>}
        {!loading && !data?.error && data?.rows.length === 0 && <div className="empty">No priced tokens in this wallet yet.</div>}
        {!loading && !!data?.rows.length && (
          <div className="table-wrap">
            <table className="table cards">
              <thead><tr><th>Token</th><th className="r">Value</th><th className="r">24h</th></tr></thead>
              <tbody>
                {data.rows.slice(0, 12).map((h) => (
                  <tr key={h.mint}>
                    <td className="first"><TokenCell image={h.image} symbol={h.symbol} sub={`${h.amount.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${h.symbol}`} /></td>
                    <td data-label="Value" className="r num">{usd(h.valueUsd)}</td>
                    <td data-label="24h" className={`r num ${tone(h.change24h)}`}>{pct(h.change24h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ padding: "12px 24px", borderTop: "1px solid var(--rule)" }}><p className="attr" style={{ margin: 0 }}>Data from CoinGecko API · wallet balances</p></div>
      </Reveal>

      <Reveal delay={0.22}>
        <div className="sec-head" style={{ borderTop: "1px solid var(--rule)" }}>
          <h2 className="h-section">Recent guard decisions</h2>
          <Link href="/dashboard/log" className="cmd">All decisions</Link>
        </div>
        <LogTable rows={log.slice(0, 6)} empty="Your checks and swaps show up here." />
      </Reveal>
    </>
  );
}
