"use client";
import { useCallback, useEffect, useState } from "react";
import { SwapPanel } from "@/components/SwapPanel";
import { useAddress, useToast } from "@/components/AppShell";
import { RefreshCw, RotateCcw } from "lucide-react";
import { CountUp, Reveal } from "@/components/ui";
import { TokenCell } from "@/components/TokenCell";
import { loadBook, newBook, saveBook, type PaperBook } from "@/lib/store";
import { api } from "@/lib/tx";
import { pct, tone, usd } from "@/lib/format";

export default function PaperPage() {
  const address = useAddress();
  const toast = useToast();
  const [book, setBook] = useState<PaperBook | null>(null);
  const [prices, setPrices] = useState<Record<string, { price: number | null; change24h: number | null }>>({});

  const load = useCallback(async () => {
    const b = loadBook(address);
    setBook(b);
    const mints = Object.keys(b.positions);
    if (!mints.length) return;
    try {
      const r = await api<{ prices: any }>(`/api/prices?mints=${mints.join(",")}`);
      setPrices(r.prices || {});
    } catch {}
  }, [address]);
  useEffect(() => { load(); }, [load]);

  if (!book) return null;
  const rows = Object.values(book.positions).map((p) => {
    const px = prices[p.mint]?.price ?? null;
    const value = px !== null ? px * p.amount : null;
    return { ...p, px, value, pnl: value !== null ? value - p.costUsd : null, ch: prices[p.mint]?.change24h ?? null };
  }).sort((a, b) => (b.value || 0) - (a.value || 0));
  const total = rows.reduce((s, r) => s + (r.value ?? r.costUsd), 0);
  const pnl = total - book.startUsd;

  return (
    <>
      <Reveal className="hero">
        <h1 className="display">Practice the trade.<br /><span className="dim">Same guard, no risk.</span></h1>
        <p className="body">Paper trades use the same Jupiter quote and the same CoinGecko checks as live swaps. Fills happen at the quoted amount and are valued at CoinGecko onchain prices.</p>
      </Reveal>
      <Reveal delay={0.06} className="ruled grid-4 keep2">
        <div className="cell stat"><span className="label">Paper equity</span><span className="stat-value"><CountUp value={total} format={(n) => usd(n)} /></span></div>
        <div className="cell stat"><span className="label">PnL since start</span><span className={`stat-value ${tone(pnl)}`}><CountUp value={pnl} format={(n) => usd(n)} /></span></div>
        <div className="cell stat"><span className="label">Return</span><span className={`stat-value ${tone(pnl)}`}><CountUp value={(pnl / book.startUsd) * 100} format={(n) => pct(n)} /></span></div>
        <div className="cell stat"><span className="label">Paper trades</span><span className="stat-value"><CountUp value={book.trades} format={(n) => String(Math.round(n))} /></span></div>
      </Reveal>
      <Reveal delay={0.12}>
        <SwapPanel mode="paper" holdings={rows.map((r) => ({ mint: r.mint, symbol: r.symbol, name: r.symbol, image: r.image, balance: r.amount }))} onDone={load} />
      </Reveal>
      <Reveal delay={0.18}>
        <div className="sec-head">
          <h2 className="h-section">Paper positions</h2>
          <div className="row-wrap">
            <button className="cmd" onClick={load}><RefreshCw className="icn" aria-hidden />Revalue</button>
            <button className="cmd" onClick={() => { if (confirm("Reset the paper desk to 10,000 USDC?")) { saveBook(address, newBook()); load(); toast("Paper desk reset"); } }}><RotateCcw className="icn" aria-hidden />Reset</button>
          </div>
        </div>
        {rows.length === 0 && <div className="empty">No paper positions yet. Place a paper trade above.</div>}
        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="table cards">
              <thead><tr><th>Token</th><th className="r">Value</th><th className="r">24h</th><th className="r">PnL</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.mint}>
                    <td className="first"><TokenCell image={r.image} symbol={r.symbol} sub={`${r.amount.toLocaleString("en-US", { maximumFractionDigits: 6 })} @ ${usd(r.px)}`} /></td>
                    <td data-label="Value" className="r num">{usd(r.value)}</td>
                    <td data-label="24h" className={`r num ${tone(r.ch)}`}>{pct(r.ch)}</td>
                    <td data-label="PnL" className={`r num ${tone(r.pnl)}`}>{usd(r.pnl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ padding: "12px 24px", borderTop: "1px solid var(--rule)" }}><p className="attr" style={{ margin: 0 }}>Data from CoinGecko API · onchain token prices</p></div>
      </Reveal>
    </>
  );
}
