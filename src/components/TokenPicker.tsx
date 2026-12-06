"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, X } from "lucide-react";
import { PRESETS } from "@/lib/tokens";
import { api } from "@/lib/tx";
import { usd } from "@/lib/format";

export type PickToken = { mint: string; symbol: string; name: string; image: string | null; balance?: number | null };

export function TokenButton({ t, onClick }: { t: PickToken; onClick: () => void }) {
  return (
    <button className="token-btn" onClick={onClick} type="button">
      {t.image ? <img src={t.image} alt="" /> : <span className="tk-ph">{t.symbol.slice(0, 3)}</span>}
      {t.symbol}
      <ChevronDown className="icn" aria-hidden />
    </button>
  );
}

export function TokenPicker({ open, onClose, onPick, holdings }: { open: boolean; onClose: () => void; onPick: (t: PickToken) => void; holdings: PickToken[] }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<(PickToken & { liquidityUsd?: number | null })[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (query.length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await api<{ results: any[] }>(`/api/tokens/search?q=${encodeURIComponent(query)}`);
        setResults(r.results);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, open]);

  const rm = useReducedMotion();
  const base: PickToken[] = [
    ...holdings,
    ...PRESETS.filter((p) => !holdings.some((h) => h.mint === p.mint)).map((p) => ({ mint: p.mint, symbol: p.symbol, name: p.name, image: null })),
  ];
  const list = q.trim().length >= 2 ? results : base;

  return (
    <AnimatePresence>
    {open && (
    <motion.div className="modal-back" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <motion.div className="modal" role="dialog" aria-modal="true" aria-label="Select a token" onClick={(e) => e.stopPropagation()} initial={rm ? { opacity: 0 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
        <div className="row between" style={{ marginBottom: 12 }}>
          <span className="h-card">Select a token</span>
          <button className="sq" onClick={onClose} aria-label="Close"><X className="icn" aria-hidden /></button>
        </div>
        <input className="input" autoFocus placeholder="Search name, symbol or paste a mint address" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="picker-list">
          {loading && <div className="stack" style={{ padding: 12 }}>{[0, 1, 2].map((i) => <div key={i} className="sk" style={{ height: 40 }} />)}</div>}
          {!loading && list.length === 0 && <div className="empty">No Solana tokens found on CoinGecko.</div>}
          {!loading &&
            list.map((t) => (
              <button key={t.mint} className="picker-item" onClick={() => { onPick(t); onClose(); setQ(""); }}>
                {t.image ? <img src={t.image} alt="" /> : <span className="tk-ph">{t.symbol.slice(0, 3)}</span>}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ color: "var(--text)", fontWeight: 500 }}>{t.symbol}</span>{" "}
                  <span className="small">{t.name}</span>
                  <br />
                  <span className="small mono">{t.mint.slice(0, 6)}…{t.mint.slice(-6)}</span>
                </span>
                <span className="small num">
                  {t.balance != null ? t.balance.toLocaleString("en-US", { maximumFractionDigits: 4 }) : (t as any).liquidityUsd ? `liq ${usd((t as any).liquidityUsd, { compact: true })}` : ""}
                </span>
              </button>
            ))}
        </div>
        <p className="attr" style={{ marginTop: 10 }}>Data from CoinGecko API · onchain pool search</p>
      </motion.div>
    </motion.div>
    )}
    </AnimatePresence>
  );
}
