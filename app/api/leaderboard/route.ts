import { NextResponse } from "next/server";
import { Connection } from "@solana/web3.js";
import { SOLANA_CLUSTER, SOLANA_RPC } from "@/lib/config";
import { fetchOracleMemos } from "@/lib/solana";
import { buildLeaderboard } from "@/lib/leaderboard";

export const revalidate = 60;

// Rebuilt from Oracle memos on Solana every minute. No database.
export async function GET() {
  try {
    const connection = new Connection(process.env.SOLANA_RPC_SERVER ?? SOLANA_RPC, "confirmed");
    const memos = await fetchOracleMemos(connection);
    return NextResponse.json(
      { cluster: SOLANA_CLUSTER, updatedAt: Math.floor(Date.now() / 1000), rows: buildLeaderboard(memos) },
      { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch {
    return NextResponse.json({ error: "Could not read Solana right now" }, { status: 502 });
  }
}
