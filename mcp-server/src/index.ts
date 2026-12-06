#!/usr/bin/env node
// Swap Guard MCP server. One tool: check_swap. It calls the Swap Guard server API,
// which compares a Jupiter quote with CoinGecko onchain data and returns allow, warn or block.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const URL_BASE = (process.env.SWAP_GUARD_URL || "http://localhost:3000").replace(/\/$/, "");
const KEY = process.env.GUARD_API_KEY || "";

const server = new McpServer({ name: "swap-guard", version: "0.1.0" });

server.tool(
  "check_swap",
  "Check a Solana swap before trading. Compares the Jupiter quote with CoinGecko onchain prices, liquidity, mint and freeze authority, GT Score and holder concentration. Returns verdict pass, warn or block with every check. Never trade when allowed is false.",
  {
    inputMint: z.string().describe("Mint address of the token you sell"),
    outputMint: z.string().describe("Mint address of the token you buy"),
    amount: z.number().positive().describe("Amount of the input token in UI units, for example 0.5 SOL"),
    maxGapPct: z.number().optional().describe("Block when the quote is under market by more than this percent"),
  },
  async ({ inputMint, outputMint, amount, maxGapPct }) => {
    const res = await fetch(`${URL_BASE}/api/v1/check`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ inputMint, outputMint, amount, policy: maxGapPct ? { blockGapPct: maxGapPct } : undefined }),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) return { isError: true, content: [{ type: "text", text: `Swap Guard error ${res.status}: ${body.error || "unknown"}` }] };
    const r = body.report;
    const lines = [
      `VERDICT: ${body.verdict.toUpperCase()} (allowed: ${body.allowed})`,
      r.summary,
      `Quote vs CoinGecko market: ${r.market.gapPct === null ? "n/a" : r.market.gapPct.toFixed(2) + "%"}`,
      ...r.checks.map((c: any) => `- [${c.status}] ${c.label}: ${c.detail}`),
      "Data: CoinGecko API",
    ];
    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

await server.connect(new StdioServerTransport());
