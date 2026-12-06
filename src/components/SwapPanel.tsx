"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GuardReport } from "@/lib/guard";
import { useWallet } from "@/components/WalletProvider";
import { useAddress, useToast } from "@/components/AppShell";
import { TokenButton, TokenPicker, type PickToken } from "./TokenPicker";
import { GuardReportView } from "./Verdict";
import { Roll } from "./ui";
import { ArrowDownUp, ArrowRight, RefreshCw } from "lucide-react";
import { PRESETS } from "@/lib/tokens";
import { addLog, loadPolicy, paperFill } from "@/lib/store";
import { api, b64ToBytes, solscanTx } from "@/lib/tx";
import { usd } from "@/lib/format";

const preset = (sym: string): PickToken => {
  const p = PRESETS.find((x) => x.symbol === sym)!;
  return { mint: p.mint, symbol: p.symbol, name: p.name, image: null };
};

export function SwapPanel({ mode, holdings, onDone }: { mode: "live" | "paper"; holdings: PickToken[]; onDone?: () => void }) {
  const wallet = useAddress();
  const w = useWallet();
  const toast = useToast();
  const [tin, setTin] = useState<PickToken>(mode === "paper" ? preset("USDC") : preset("SOL"));
  const [tout, setTout] = useState<PickToken>(mode === "paper" ? preset("SOL") : preset("USDC"));
  const [amount, setAmount] = useState(mode === "paper" ? "250" : "0.1");
  const [picker, setPicker] = useState<"in" | "out" | null>(null);
  const [report, setReport] = useState<GuardReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const bal = (t: PickToken) => holdings.find((h) => h.mint === t.mint)?.balance ?? null;

  const check = useCallback(async () => {
    const a = Number(amount);
    if (!(a > 0) || tin.mint === tout.mint) {
      setReport(null);
      return;
    }
    const my = ++seq.current;
    setChecking(true);
    setError(null);
    try {
      const r = await api<{ report: GuardReport }>("/api/guard/check", {
        method: "POST",
        body: JSON.stringify({ inputMint: tin.mint, outputMint: tout.mint, amount: a, policy: loadPolicy(wallet) }),
      });
      if (my !== seq.current) return;
      setReport(r.report);
      setTin((t) => ({ ...t, image: t.image || r.report.input.image, symbol: r.report.input.symbol }));
      setTout((t) => ({ ...t, image: t.image || r.report.output.image, symbol: r.report.output.symbol }));
    } catch (e: any) {
      if (my !== seq.current) return;
      setReport(null);
      setError(e.message);
    } finally {
      if (my === seq.current) setChecking(false);
    }
  }, [amount, tin.mint, tout.mint, wallet]);

  // Re-check automatically shortly after the user stops typing or changes tokens.
  useEffect(() => {
    const t = setTimeout(check, 700);
    return () => clearTimeout(t);
  }, [check]);

  async function execute() {
    if (!report) return;
    setBusy(true);
    try {
      if (mode === "paper") {
        const out = paperFill(wallet, report);
        if (!out.ok) throw new Error(out.error);
        addLog(wallet, report, "paper", "filled");
        toast(`Paper fill: ${report.output.amount.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${report.output.symbol}`);
        onDone?.();
        return;
      }
      const res = await fetch("/api/guard/swap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ inputMint: tin.mint, outputMint: tout.mint, amount: Number(amount), policy: loadPolicy(wallet) }),
      });
      const body = await res.json();
      if (body.report) setReport(body.report);
      if (!res.ok) {
        if (body.report) addLog(wallet, body.report, "live", "blocked");
        throw new Error(body.error || "Swap failed");
      }
      const sig = await w.signAndSendTransaction(b64ToBytes(body.transaction));
      addLog(wallet, body.report, "live", "sent", sig);
      toast(`Swap sent. ${sig.slice(0, 8)}… view on Solscan`);
      window.open(solscanTx(sig), "_blank", "noopener");
      onDone?.();
    } catch (e: any) {
      const msg = String(e?.message || e);
      const cancelled = /reject|denied|cancel/i.test(msg);
      if (report && mode === "live" && cancelled) addLog(wallet, report, "live", "cancelled");
      toast(cancelled ? "You cancelled the transaction in MetaMask." : msg, true);
    } finally {
      setBusy(false);
    }
  }

  const flip = () => {
    setTin(tout);
    setTout(tin);
    setReport(null);
  };

  const ib = bal(tin);
  const blocked = report?.verdict === "block";
  const cta = !report
    ? checking ? "Checking quote…" : "Enter an amount"
    : blocked
    ? "Blocked by Swap Guard"
    : mode === "paper"
    ? "Paper trade"
    : report.verdict === "warn" ? "Swap anyway in MetaMask" : "Swap in MetaMask";

  const outText = report ? report.output.amount.toLocaleString("en-US", { maximumFractionDigits: 6 }) : "0.0";
  return (
    <div className="ruled split">
      <div className="swap-wrap dash-swap">
        <div className="swap-panel">
          <div className="row between" style={{ marginBottom: 14 }}>
            <span className="h-card">{mode === "paper" ? "Paper trade" : "Guarded swap"}</span>
            <button className="cmd cmd-sm" onClick={check} disabled={checking}>
              {checking ? <span className="spin" aria-hidden /> : <RefreshCw className="icn" aria-hidden />}
              Re-check
            </button>
          </div>

          <div className="leg">
            <div className="row between">
              <label className="label" htmlFor={`amt-${mode}`}>You pay</label>
              {ib !== null && (
                <button className="chip chip-s" onClick={() => setAmount(String(tin.mint === PRESETS[0].mint && mode === "live" ? Math.max(0, ib - 0.01).toFixed(6) : ib))}>
                  Max <span className="num">{ib.toLocaleString("en-US", { maximumFractionDigits: 4 })}</span>
                </button>
              )}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <input id={`amt-${mode}`} className="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.0" />
              <TokenButton t={tin} onClick={() => setPicker("in")} />
            </div>
            <div className="small num" style={{ minHeight: 20 }}>{report ? usd(report.input.valueUsd) : ""}</div>
          </div>

          <div className="flip-row">
            <button className="sq" onClick={flip} aria-label="Flip tokens"><ArrowDownUp className="icn" aria-hidden /></button>
          </div>

          <div className="leg" style={{ marginTop: 8 }}>
            <span className="label">You receive (quote)</span>
            <div className="row" style={{ marginTop: 8 }}>
              <div className="amount out" style={{ color: report ? "var(--text)" : "var(--muted)" }} aria-live="polite">
                <Roll text={outText} />
              </div>
              <TokenButton t={tout} onClick={() => setPicker("out")} />
            </div>
            <div className="small num" style={{ minHeight: 20 }}>{report ? `${usd(report.output.valueUsd)} at CoinGecko price` : ""}</div>
          </div>

          <button className={`cmd cmd-lg cmd-block ${blocked ? "cmd-danger" : "cmd-primary"}`} style={{ marginTop: 16 }} disabled={!report || blocked || busy || checking} onClick={execute}>
            {busy ? <span className="spin" aria-hidden /> : !blocked && <ArrowRight className="icn" aria-hidden />}
            {busy ? (mode === "paper" ? "Filling…" : "Confirm in MetaMask…") : cta}
          </button>
        </div>
        <TokenPicker
          open={picker !== null}
          onClose={() => setPicker(null)}
          holdings={holdings}
          onPick={(t) => {
            setReport(null);
            if (picker === "in") {
              if (t.mint === tout.mint) setTout(tin);
              setTin(t);
            } else {
              if (t.mint === tin.mint) setTin(tout);
              setTout(t);
            }
          }}
        />
      </div>
      <GuardReportView r={report} checking={checking} error={error} />
    </div>
  );
}
