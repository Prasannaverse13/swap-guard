// Solana RPC reads on the server (mint decimals and owner program).
import "server-only";
import { Connection, PublicKey } from "@solana/web3.js";
import { PRESETS } from "./tokens";

let conn: Connection | null = null;
export function rpc() {
  if (!conn) conn = new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");
  return conn;
}

const decCache = new Map<string, number>();

/** Mint decimals: preset, then CoinGecko hint, then the mint account on chain. */
export async function mintDecimals(mint: string, cgHint?: number | null): Promise<number> {
  const preset = PRESETS.find((p) => p.mint === mint);
  if (preset) return preset.decimals;
  if (decCache.has(mint)) return decCache.get(mint)!;
  if (cgHint !== null && cgHint !== undefined && Number.isFinite(cgHint)) {
    decCache.set(mint, cgHint);
    return cgHint;
  }
  const info = await rpc().getParsedAccountInfo(new PublicKey(mint));
  const d = (info.value?.data as any)?.parsed?.info?.decimals;
  if (typeof d !== "number") throw new Error("Could not read token decimals from the mint account.");
  decCache.set(mint, d);
  return d;
}
