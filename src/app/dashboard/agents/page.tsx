import { headers } from "next/headers";
import { Reveal } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") || "http"}://${h.get("host")}`;
  const enabled = !!process.env.GUARD_API_KEY?.trim();

  const curl = `curl -X POST ${origin}/api/v1/check \\
  -H "Authorization: Bearer $GUARD_API_KEY" \\
  -H "content-type: application/json" \\
  -d '{"inputMint":"So11111111111111111111111111111111111111112",
       "outputMint":"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
       "amount":0.5}'`;

  const mcp = `{
  "mcpServers": {
    "swap-guard": {
      "command": "node",
      "args": ["<path>/swap-guard/mcp-server/dist/index.js"],
      "env": {
        "SWAP_GUARD_URL": "${origin}",
        "GUARD_API_KEY": "<same key as the server>"
      }
    }
  }
}`;

  const kit = `import { SolanaAgentKit } from "solana-agent-kit";
import SwapGuardPlugin from "swap-guard-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, {})
  .use(SwapGuardPlugin({ url: "${origin}", apiKey: process.env.GUARD_API_KEY }));

// Check first. Only swap when the guard allows it.
const check = await agent.methods.guardCheck(agent, { inputMint, outputMint, amount: 0.5 });
if (check.allowed) await agent.methods.trade(agent, outputMint, 0.5, inputMint);`;

  const cols = [
    { n: "01", t: "HTTP API", d: <>POST /api/v1/check returns verdict, allowed, and the full report with every check and its CoinGecko source.</>, c: curl },
    { n: "02", t: "MCP server", d: <>Tool <span className="mono">check_swap</span> in the <span className="mono">mcp-server</span> folder. Build it with npm run build, then add it to your MCP client.</>, c: mcp },
    { n: "03", t: "Solana Agent Kit plugin", d: <>Adds <span className="mono">guardCheck</span> and a <span className="mono">GUARDED_SWAP</span> action that refuses blocked quotes. In the <span className="mono">agent-kit-plugin</span> folder.</>, c: kit },
  ];
  return (
    <>
      <Reveal className="hero">
        <h1 className="display">Guard your bots.<br /><span className="dim">One check before every trade.</span></h1>
        <p className="body">The same server side guard is exposed as an HTTP API, an MCP tool for Claude, Cursor or any MCP client, and a Solana Agent Kit plugin.</p>
      </Reveal>
      <div className="section-tight">
        <span className="label">Agent API status</span>{" "}
        <span className={`vtag ${enabled ? "c-pass" : "c-warn"}`} style={{ marginLeft: 12 }}>{enabled ? "enabled" : "disabled"}</span>
        {!enabled && <span className="small" style={{ marginLeft: 12 }}>Set GUARD_API_KEY in .env to turn it on.</span>}
      </div>
      <div className="ruled grid-3">
        {cols.map((c, i) => (
          <Reveal key={c.n} delay={0.1 + i * 0.06} className="cell stack">
            <span className="label">{c.n}</span>
            <h2 className="h-card">{c.t}</h2>
            <p className="small" style={{ margin: 0 }}>{c.d}</p>
            <div className="code">{c.c}</div>
          </Reveal>
        ))}
      </div>
    </>
  );
}
