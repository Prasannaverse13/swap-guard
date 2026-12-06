"use client";
// Per wallet browser storage: policy, guard log and the paper desk.
import { DEFAULT_POLICY, type Policy } from "./policy";
import type { GuardReport } from "./guard";

const k = (wallet: string, name: string) => `swapguard:${wallet}:${name}`;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

export const loadPolicy = (w: string): Policy => ({ ...DEFAULT_POLICY, ...read<Partial<Policy>>(k(w, "policy"), {}) });
export const savePolicy = (w: string, p: Policy) => write(k(w, "policy"), p);

export type LogEntry = {
  id: string;
  at: string;
  mode: "live" | "paper" | "check";
  verdict: GuardReport["verdict"];
  summary: string;
  pair: string;
  amountIn: number;
  symbolIn: string;
  amountOut: number;
  symbolOut: string;
  gapPct: number | null;
  impactPct: number;
  signature?: string;
  outcome: "checked" | "blocked" | "sent" | "filled" | "failed" | "cancelled";
};
export const loadLog = (w: string) => read<LogEntry[]>(k(w, "log"), []);
export function addLog(w: string, r: GuardReport, mode: LogEntry["mode"], outcome: LogEntry["outcome"], signature?: string) {
  const list = loadLog(w);
  list.unshift({
    id: r.id + ":" + outcome,
    at: new Date().toISOString(),
    mode,
    verdict: r.verdict,
    summary: r.summary,
    pair: `${r.input.symbol}/${r.output.symbol}`,
    amountIn: r.input.amount,
    symbolIn: r.input.symbol,
    amountOut: r.output.amount,
    symbolOut: r.output.symbol,
    gapPct: r.market.gapPct,
    impactPct: r.quote.priceImpactPct,
    signature,
    outcome,
  });
  write(k(w, "log"), list.slice(0, 300));
}
export const clearLog = (w: string) => write(k(w, "log"), []);

export type PaperPos = { mint: string; symbol: string; image: string | null; amount: number; costUsd: number };
export type PaperBook = { startUsd: number; positions: Record<string, PaperPos>; trades: number; createdAt: string };
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export function newBook(): PaperBook {
  return { startUsd: 10_000, trades: 0, createdAt: new Date().toISOString(), positions: { [USDC]: { mint: USDC, symbol: "USDC", image: null, amount: 10_000, costUsd: 10_000 } } };
}
export const loadBook = (w: string) => read<PaperBook>(k(w, "paper"), newBook());
export const saveBook = (w: string, b: PaperBook) => write(k(w, "paper"), b);

/** Fill a guarded paper trade at the quote's output amount. */
export function paperFill(w: string, r: GuardReport): { ok: boolean; error?: string; book: PaperBook } {
  const b = loadBook(w);
  const from = b.positions[r.input.mint];
  if (!from || from.amount + 1e-12 < r.input.amount) return { ok: false, error: `Not enough paper ${r.input.symbol}.`, book: b };
  const frac = r.input.amount / from.amount;
  const costMoved = from.costUsd * frac;
  from.amount -= r.input.amount;
  from.costUsd -= costMoved;
  if (from.amount < 1e-9) delete b.positions[r.input.mint];
  const to = b.positions[r.output.mint] || { mint: r.output.mint, symbol: r.output.symbol, image: r.output.image, amount: 0, costUsd: 0 };
  to.amount += r.output.amount;
  to.costUsd += r.input.valueUsd ?? costMoved;
  to.image = to.image || r.output.image;
  b.positions[r.output.mint] = to;
  b.trades += 1;
  saveBook(w, b);
  return { ok: true, book: b };
}
