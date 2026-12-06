import { requireSession } from "@/lib/session";
import { runGuard } from "@/lib/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  try {
    const body = (await req.json()) ?? {};
    const { report } = await runGuard({
      inputMint: String(body.inputMint || ""),
      outputMint: String(body.outputMint || ""),
      amount: Number(body.amount),
      policy: body.policy,
    });
    return Response.json({ report });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Check failed" }, { status: 400 });
  }
}
