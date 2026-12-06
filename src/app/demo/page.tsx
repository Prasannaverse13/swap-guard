import Link from "next/link";
import { Brand } from "@/components/AppShell";
import { DemoCheck } from "@/components/DemoCheck";
import { APP } from "@/app.config";

export const metadata = { title: `Sample guard check | ${APP.name}` };

// Public page. One read only guard check on a fixed sample (0.1 SOL to BONK), no wallet needed.
export default function Page() {
  return (
    <div className="rails">
      <header className="topbar">
        <div className="topbar-l"><Brand /></div>
        <div className="topbar-r"><Link className="label" href="/">Sign in to swap</Link></div>
      </header>
      <div className="ruled" style={{ padding: "32px 24px", maxWidth: 760 }}>
        <span className="label">Sample check · no wallet needed</span>
        <h1 className="h-card" style={{ margin: "8px 0 4px" }}>0.1 SOL to BONK, checked live.</h1>
        <p className="small" style={{ margin: "0 0 20px" }}>
          This is a read only demo of the guard on a fixed sample pair. It uses a real Jupiter quote and live CoinGecko onchain data. The result is cached for two minutes and rate limited. Real swaps, paper trades and the guard log need a MetaMask sign in.
        </p>
        <DemoCheck />
        <p className="small" style={{ marginTop: 20 }}><Link href="/">Sign in with MetaMask</Link> to check your own pairs and swap.</p>
      </div>
      <footer className="footer">
        <span>{APP.name} · built for the Long Tail Solana hackathon</span>
        <span className="attr">Data from <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko API</a></span>
      </footer>
    </div>
  );
}
