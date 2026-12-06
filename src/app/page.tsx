import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { SignIn } from "@/components/SignIn";
import { PointField } from "@/components/PointField";
import { Brand } from "@/components/AppShell";
import { Reveal } from "@/components/ui";
import { APP } from "@/app.config";

export const dynamic = "force-dynamic";

// Landing: sign in with MetaMask, or open the public sample check at /demo. Signed in users go straight to the dashboard.
export default async function Home() {
  const s = await getSession();
  if (s) redirect("/dashboard");
  return (
    <div className="rails">
      <header className="topbar">
        <div className="topbar-l"><Brand /></div>
        <div className="topbar-r"><Link className="label" href="/demo">Try a sample check, no wallet</Link><span className="label">{APP.track}</span></div>
      </header>
      <div className="signin-wrap">
        <PointField />
        <SignIn />
        <p className="small" style={{ textAlign: "center", marginTop: 16, position: "relative" }}>No wallet? <Link href="/demo">See a live sample guard check</Link>.</p>
      </div>
      <div className="ruled grid-3">
        {APP.features.map((f, i) => (
          <Reveal key={f.title} delay={0.1 + i * 0.06} className="cell" style={{ minHeight: 168, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 24 }}>
            <span className="label">0{i + 1}</span>
            <div className="stack" style={{ gap: 8 }}>
              <span className="h-card">{f.title}</span>
              <p className="small" style={{ margin: 0 }}>{f.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <footer className="footer">
        <span>{APP.name} · built for the Long Tail Solana hackathon</span>
        <span className="attr">Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a></span>
      </footer>
    </div>
  );
}
