import { requireSession } from "@/lib/session";
import { walletBalances } from "@/lib/cg";

export const dynamic = "force-dynamic";

// The signed in wallet's holdings, priced by CoinGecko (/onchain/wallets/{address}/balances).
export async function GET() {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    return Response.json(await walletBalances(s.address));
  } catch (e: any) {
    return Response.json({ error: e?.message || "Could not load wallet", totalUsd: null, rows: [] }, { status: 200 });
  }
}
