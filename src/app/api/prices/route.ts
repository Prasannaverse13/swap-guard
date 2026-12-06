import { requireSession } from "@/lib/session";
import { tokenPrices } from "@/lib/cg";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const s = await requireSession();
  if (s instanceof Response) return s;
  const mints = (new URL(req.url).searchParams.get("mints") || "").split(",").filter(Boolean).slice(0, 30);
  try {
    return Response.json({ prices: await tokenPrices(mints) });
  } catch (e: any) {
    return Response.json({ prices: {}, error: e?.message }, { status: 200 });
  }
}
