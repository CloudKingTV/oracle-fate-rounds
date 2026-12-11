// Leaderboard built only from Oracle memos on Solana. No database.
import type { CallMemo, ClaimMemo } from "./memo";
import type { OnchainMemo } from "./solana";

export interface LeaderRow {
  wallet: string;
  calls: number;
  right: number;
  wrong: number;
  pulls: number;
  accuracy: number; // 0..1 over right + wrong
  lastCall: string; // signature
}

/**
 * A claim only counts when the same wallet made the call it points to,
 * and the claim was signed after that call's round closed.
 */
export function buildLeaderboard(memos: OnchainMemo[]): LeaderRow[] {
  const calls = new Map<string, OnchainMemo & { memo: CallMemo }>();
  for (const m of memos) if (m.memo.t === "call") calls.set(m.signature, m as OnchainMemo & { memo: CallMemo });

  const rows = new Map<string, LeaderRow>();
  const row = (wallet: string) => {
    let r = rows.get(wallet);
    if (!r) {
      r = { wallet, calls: 0, right: 0, wrong: 0, pulls: 0, accuracy: 0, lastCall: "" };
      rows.set(wallet, r);
    }
    return r;
  };

  for (const c of calls.values()) {
    const r = row(c.wallet);
    r.calls++;
    if (!r.lastCall) r.lastCall = c.signature;
  }

  const counted = new Set<string>();
  for (const m of memos) {
    if (m.memo.t !== "claim") continue;
    const claim = m.memo as ClaimMemo;
    const call = calls.get(claim.call);
    if (!call || call.wallet !== m.wallet || counted.has(claim.call)) continue;
    if (m.blockTime !== null && m.blockTime < call.memo.close) continue;
    if (claim.ct < call.memo.close) continue;
    counted.add(claim.call);
    const r = row(m.wallet);
    if (claim.out === "right") r.right++;
    if (claim.out === "wrong") r.wrong++;
    if (claim.pull) r.pulls++;
  }

  return [...rows.values()]
    .map((r) => ({ ...r, accuracy: r.right + r.wrong ? r.right / (r.right + r.wrong) : 0 }))
    .sort((a, b) => b.right - a.right || b.accuracy - a.accuracy || b.calls - a.calls)
    .slice(0, 25);
}
