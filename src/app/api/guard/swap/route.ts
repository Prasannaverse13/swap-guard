import { requireSession } from "@/lib/session";
import { runGuard } from "@/lib/guard";
import { jupSwapTx } from "@/lib/jupiter";

export const dynamic = "force-dynamic";

// Re-runs the full guard on a fresh quote (the browser's earlier result is never trusted),
// then builds the Jupiter transaction for the signed in wallet only if nothing is blocked.
export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    const body = (await req.json()) ?? {};
    const { report, quote } = await runGuard({
      inputMint: String(body.inputMint || ""),
      outputMint: String(body.outputMint || ""),
      amount: Number(body.amount),
      policy: body.policy,
    });
    if (report.verdict === "block") {
      return Response.json({ report, error: `Swap Guard blocked this swap. ${report.summary}` }, { status: 409 });
    }
    const transaction = await jupSwapTx(quote, s.address);
    return Response.json({ report, transaction });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Swap build failed" }, { status: 400 });
  }
}
