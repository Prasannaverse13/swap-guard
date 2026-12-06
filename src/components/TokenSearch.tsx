"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/tx";
import { num } from "@/lib/format";

export type Found = { mint: string; symbol: string; name: string; image: string | null; liquidityUsd: number | null };

/** Search box: type a name, symbol or mint, pick a Solana token. */
export function TokenSearch({ onPick, placeholder = "Search a token or paste a mint", autoFocus }: { onPick: (t: Found) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); setErr(""); return; }
    const id = ++seq.current;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await api<{ results: Found[]; error?: string }>(`/api/tokens/search?q=${encodeURIComponent(q.trim())}`);
        if (id === seq.current) { setRows(r.results || []); setErr(r.error || ""); }
      } catch (e: any) {
        if (id === seq.current) setErr(e.message);
      } finally {
        if (id === seq.current) setBusy(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div>
      <input className="input" autoFocus={autoFocus} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      {busy && <div className="small" style={{ marginTop: 8 }}>Searching…</div>}
      {err && <div className="notice notice-warn" style={{ marginTop: 8 }}>{err}</div>}
      {rows.length > 0 && (
        <div className="picker-list">
          {rows.map((t) => (
            <button key={t.mint} className="picker-item" onClick={() => { onPick(t); setQ(""); setRows([]); }}>
              {t.image ? <img src={t.image} alt="" width={28} height={28} /> : <span className="tk-ph">{t.symbol?.slice(0, 3)}</span>}
              <span style={{ flex: 1 }}>
                <b style={{ color: "var(--text)" }}>{t.symbol}</b> <span className="small">{t.name}</span>
              </span>
              <span className="small mono">{t.liquidityUsd ? `$${num(t.liquidityUsd)} liq` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
