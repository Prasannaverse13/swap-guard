export const APP = {
  name: "Swap Guard",
  short: "Price checked swaps on Solana",
  mark: "SG",
  track: "Trading & Financial Markets",
  headline: ["Swap at the real price.", "Or don't swap at all."],
  tagline:
    "Every Jupiter quote is checked against CoinGecko's onchain price, liquidity and token safety before you sign. Bad quotes get blocked.",
  features: [
    { title: "Quote vs market", text: "Compares the swap quote with CoinGecko's onchain price for both tokens and flags any gap past your limit." },
    { title: "Token safety", text: "Mint and freeze authority, GT Score, holder concentration and pool depth from CoinGecko token data." },
    { title: "Agent ready", text: "The same guard as an MCP tool and a Solana Agent Kit plugin, so bots check before they trade." },
  ],
  nav: [
    { href: "/dashboard", label: "Swap" },
    { href: "/dashboard/paper", label: "Paper desk" },
    { href: "/dashboard/log", label: "Guard log" },
    { href: "/dashboard/policy", label: "Policy" },
    { href: "/dashboard/agents", label: "Agents" },
  ],
};
