import { runGuard } from "@/lib/guard";

export const dynamic = "force-dynamic";

// Machine API for agents (MCP server and Solana Agent Kit plugin).
// Auth: Authorization: Bearer <GUARD_API_KEY>. Disabled when GUARD_API_KEY is not set.
export async function POST(req: Request) {
  const key = process.env.GUARD_API_KEY?.trim();
  if (!key) return Response.json({ error: "Agent API is disabled. Set GUARD_API_KEY on the server." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${key}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json()) ?? {};
    const { report, quote } = await runGuard({
      inputMint: String(body.inputMint || ""),
      outputMint: String(body.outputMint || ""),
      amount: Number(body.amount),
      policy: body.policy,
    });
    return Response.json({ verdict: report.verdict, allowed: report.verdict !== "block", report, quote: body.includeQuote ? quote : undefined });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Check failed" }, { status: 400 });
  }
}
