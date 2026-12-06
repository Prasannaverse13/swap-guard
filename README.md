# Swap Guard

> Swap Guard helps Solana traders and AI agents check a swap for risk before they sign, using CoinGecko onchain data.

**CoinGecko API x Superteam Earn Long Tail hackathon** | Track: **Trading and Financial Markets**  
**Built with:** CoinGecko API (onchain), Jupiter, Solana, MetaMask Connect Solana, Next.js

| | |
|---|---|
| Live app | [swap-guard-omega.vercel.app](https://swap-guard-omega.vercel.app) |
| Demo video (2 min) | [https://youtu.be/ECeGPtfFheE](https://youtu.be/ECeGPtfFheE) |
| Repo | [github.com/Prasannaverse13/swap-guard](https://github.com/Prasannaverse13/swap-guard) |
| Try it with no wallet | [/demo](https://swap-guard-omega.vercel.app/demo) (one live guard check, read only) |

## Screenshots

![Guard passes a clean quote](docs/screens/guard-pass.png)
![Guard warns on a risky quote](docs/screens/guard-warn.png)
![Guard blocks the swap](docs/screens/guard-block.png)
![Paper desk](docs/screens/paper.png)
![Guard log](docs/screens/log.png)
![Policy page](docs/screens/policy.png)
![Agent kit and MCP](docs/screens/agents.png)

## What it does

- Swap panel. Pick two tokens and an amount. The app asks Jupiter for one quote and checks it against CoinGecko before anyone signs.
- Checks: quote vs market price, route price impact, liquidity of what you receive, trade size vs liquidity, mint authority, freeze authority, GT Score, top 10 holder share, 24h move.
- Result is **pass, warn or block**. The server runs the guard again on a fresh quote and refuses to build a swap that is blocked. The browser result is never trusted.
- Live mode builds a real Jupiter swap for the signed in wallet. Paper desk mode trades with a 10,000 USDC start balance.
- Policy page: presets (Strict, Balanced, Degen) and your own limits. Guard log with CSV export.
- Agent surface: `POST /api/v1/check` (Bearer `GUARD_API_KEY`), an MCP server in `mcp-server/` and a Solana Agent Kit plugin in `agent-kit-plugin/`.

**Public demo, no wallet:** [`/demo`](https://swap-guard-omega.vercel.app/demo) runs one real guard check on a fixed sample (0.1 SOL to BONK) with a live Jupiter quote and live CoinGecko data. It is read only: `GET /api/demo/check`, fixed pair, cached for 2 minutes, 10 calls a minute per IP. It cannot build or send a swap. Live swaps, paper trades, the policy page and the guard log stay behind sign in.

Sign in is MetaMask only (MetaMask Connect Solana). The wallet signs a Sign In With Solana message and the server checks it. Every dashboard has a **Disconnect wallet** button.

## How Coingecko API is used

All CoinGecko calls run on the server in `src/lib/cg.ts`. The key never reaches the browser. The client has an in memory cache and merges duplicate requests. Pro, demo and keyless public base URLs are chosen by `COINGECKO_API_PLAN`.

Per check, from `src/lib/guard.ts` and `src/lib/cg.ts`:

| Endpoint | Used for |
|---|---|
| `/onchain/simple/networks/solana/token_price/{mints}` | onchain price, 24h change and liquidity for both sides of the swap |
| `/onchain/networks/solana/tokens/{mint}?include=top_pools` | name, logo, decimals and pools |
| `/onchain/networks/solana/tokens/{mint}/info` | GT Score, mint authority, freeze authority, holders |
| `/onchain/search/pools` | token picker search |
| `/onchain/networks/solana/tokens/multi/{mints}` | token picker lookup when a mint is pasted |
| `/onchain/wallets/{address}/balances` | holdings of the signed in wallet |
| `/simple/price` | aggregate SOL price, used in place of the onchain SOL price when SOL is in the pair |

Without this data there is nothing to compare the quote to, so the guard cannot run.

Scores and verdicts shown in the app are this app's own calculation. They are not CoinGecko fields. CoinGecko attribution shows next to the data.

## How Solana is used

- Wallet sign in with Sign In With Solana, checked on the server (`src/app/api`, session cookie).
- Swaps are Jupiter routes (`src/lib/jupiter.ts`). The server builds the transaction in `/api/guard/swap` and the wallet signs it.
- Token facts are Solana mints, mint and freeze authority and onchain pools.
- Optional `SOLANA_RPC_URL` for chain reads (`src/lib/chain.ts`).

## Architecture

```mermaid
flowchart LR
  U["Trader in browser"] -->|"Sign in with Solana message"| W["MetaMask Solana wallet"]
  U -->|"check, swap, search"| API["Next.js server routes"]
  A["AI agent or MCP client"] -->|"POST /api/v1/check, Bearer key"| API
  API --> G["guard.ts"]
  G -->|"one quote"| J["Jupiter API"]
  G -->|"price, pools, token info"| CG["CoinGecko API"]
  G -->|"mint decimals"| RPC["Solana RPC"]
  G -->|"pass, warn or block"| API
  API -->|"swap tx built by Jupiter, only if not blocked"| U
  W -->|"signs and sends"| S["Solana"]
```

## Integration details

| Integration | What it does here | Where in code |
|---|---|---|
| CoinGecko API | Market price, pools, GT Score, authorities, holders for every check | `src/lib/cg.ts`, `src/lib/guard.ts` |
| Jupiter API | One swap quote per check. Builds the swap transaction | `src/lib/jupiter.ts` |
| MetaMask Connect Solana | Wallet sign in and signing | `src/components/WalletProvider.tsx` |
| Solana RPC | Reads mint decimals for the guard | `src/lib/chain.ts` |
| MCP server | Lets an AI agent call the guard as a tool. Calls `/api/v1/check` | `mcp-server/src/index.ts` |
| Solana Agent Kit plugin | Same check for Agent Kit agents (`GUARDED_SWAP` action). Calls `/api/v1/check` | `agent-kit-plugin/src/index.ts` |
| Agent API | Bearer protected `POST /api/v1/check` | `src/app/api/v1/check/route.ts` |

## Proof it works
- Live app, open it in any browser: https://swap-guard-omega.vercel.app. Checked on 6 Dec 2026.
- Public sample check, no wallet: https://swap-guard-omega.vercel.app/demo (API: `/api/demo/check`). Checked on 6 Dec 2026 against a local production build of this code. Re-check the live URL after deploying.
- Demo video with the real product running on live CoinGecko data: https://youtu.be/ECeGPtfFheE. Checked on 6 Dec 2026.
- **Real signed swap tx or paper mode run:** TX_OR_QUOTE_ID (placeholder, to be filled before submission with a Solscan link to a signed swap, or the guard report id of a paper mode run from the guard log).
- **MCP server: tested.** Checked on 6 Dec 2026: built, started over stdio, `initialize` and `tools/list` worked, and `check_swap` returned a real PASS report for 0.1 SOL to BONK from a local Swap Guard server. A same mint call returned a clean error. Not tested with a specific MCP client app such as Claude Desktop.
- **Agent Kit plugin: partly tested.** Checked on 6 Dec 2026: built, and `guardCheck`, `guardedSwap` and the `GUARDED_SWAP` handler returned correct results against a local Swap Guard server, with a wrong key rejected as 401. The agent was a stub with a fake `trade` method. It was **not** run inside a real `solana-agent-kit` agent, and its types are loose on purpose. Treat it as unfinished until that is done.
- Screenshots above are taken from the running app. Data on screen comes from the CoinGecko API, with no mocked data in the main flow.

## Judging criteria map

| Criterion | How this project meets it |
|---|---|
| Usefulness | A trader sees the risk of a quote before signing. An agent can call the same check by API. |
| Coingecko data at work | Every check reads CoinGecko onchain price, pool, safety and holder data. |
| Execution | Typed with `npm run typecheck`. The server re runs the guard before it builds a swap. Run steps are below. |
| Solana integration | Jupiter swap transactions signed by a Solana wallet. Mint and freeze authority checks. |
| Design and demo | One screen with a clear pass, warn or block result. Demo video link above. |

## What we built during the hackathon

Built during the event window (1 to 15 Dec 2026), published to GitHub on 6 Dec 2026.

## Run it

Needs Node 20 or newer and a CoinGecko API key.

```bash
git clone https://github.com/Prasannaverse13/swap-guard.git
cd swap-guard
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Open the app and sign in with MetaMask (the Solana account). Check types with `npm run typecheck`. Production: `npm run build && npm start`. It deploys to Vercel as a normal Next.js app. Set the same variables in the host.

## Environment variables

Copy `.env.example` to `.env.local`. Never commit `.env.local`. The `.env.example` file has no real keys.

| Variable | Purpose |
|---|---|
| `COINGECKO_API_KEY` | CoinGecko API key (server only) |
| `COINGECKO_API_PLAN` | `pro` or `demo`. Empty means the public keyless API |
| `SESSION_SECRET` | Long random string that signs the session cookie. Make one with `openssl rand -hex 32` |
| `SOLANA_RPC_URL` and `NEXT_PUBLIC_SOLANA_RPC_URL` | Optional Solana RPC |
| `JUPITER_API_URL` | Default `https://lite-api.jup.ag` |
| `JUPITER_API_KEY` | Optional keyed Jupiter tier |
| `GUARD_API_KEY` | Turns on `/api/v1/check` for agents. Empty means it is off |


## Known limits

- Signing a real swap in MetaMask has not been tested end to end yet. Paper mode and the guard report are tested.
- `mcp-server/` was tested over stdio on 6 Dec 2026. `agent-kit-plugin/` was only tested against the API with a stub agent, not inside a real Solana Agent Kit agent. See Proof.
- The public demo check is one fixed pair and is rate limited per IP in server memory, so each serverless instance counts on its own.
- Guard thresholds are defaults and can be wrong for some tokens. They are a check, not advice.
- **Guard log, policy and paper desk are stored in the browser (`localStorage`, `src/lib/store.ts`), per wallet address. They are not in a database.** They survive redeploys on Vercel, but they live only in that one browser on that one device: another browser or phone starts empty, clearing site data deletes them, and nothing is shared or backed up on the server. Moving them to Supabase or Vercel KV is future work and is not done.

## Data and license

Data provided by [CoinGecko API](https://www.coingecko.com/en/api). MIT license, see `LICENSE`.

## Team

| | |
|---|---|
| Prasannaram | GitHub [Prasannaverse13](https://github.com/Prasannaverse13) · X [@_iamrpr_](https://x.com/_iamrpr_) |
