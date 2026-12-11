import { describe, expect, it } from "vitest";
import { Keypair, SystemProgram } from "@solana/web3.js";
import { buildMemoTransaction, memoProgram, oracleReference, extractOracleMemo } from "@/lib/solana";
import { encodeCall } from "@/lib/memo";
import { buildLeaderboard } from "@/lib/leaderboard";
import type { OnchainMemo } from "@/lib/solana";

describe("memo transaction", () => {
  it("tags the reference on a zero transfer and signs the memo", () => {
    const payer = Keypair.generate();
    const memo = encodeCall({ coin: "solana", dir: "down", cv: "certain", p: 150.12, pt: 10, close: 310, len: "5m" });
    const tx = buildMemoTransaction(payer.publicKey, memo);
    tx.recentBlockhash = "11111111111111111111111111111111";
    tx.sign(payer);
    const [tag, m] = tx.instructions;
    expect(tag.programId.equals(SystemProgram.programId)).toBe(true);
    expect(tag.keys.some((k) => k.pubkey.equals(oracleReference) && !k.isSigner && !k.isWritable)).toBe(true);
    expect(m.programId.equals(memoProgram)).toBe(true);
    expect(m.keys.every((k) => k.isSigner)).toBe(true);
    expect(Buffer.from(m.data).toString("utf8")).toBe(memo);
    expect(tx.serialize().length).toBeLessThan(1232);
  });

  it("extracts an Oracle memo from a parsed transaction", () => {
    const wallet = Keypair.generate().publicKey;
    const memo = encodeCall({ coin: "jupiter-exchange-solana", dir: "up", cv: "hunch", p: 0.8, pt: 1, close: 301, len: "5m" });
    const parsed = {
      blockTime: 5,
      meta: { err: null },
      transaction: {
        message: {
          accountKeys: [{ pubkey: wallet, signer: true, writable: true }],
          instructions: [{ programId: memoProgram, program: "spl-memo", parsed: memo }],
        },
      },
    };
    const out = extractOracleMemo("sig1", parsed as never);
    expect(out?.wallet).toBe(wallet.toBase58());
    expect(out?.memo).toMatchObject({ t: "call", coin: "jupiter-exchange-solana" });
  });
});

describe("leaderboard", () => {
  const A = "A".repeat(44);
  const B = "B".repeat(44);
  const call = (sig: string, wallet: string, close = 100): OnchainMemo => ({
    signature: sig,
    wallet,
    blockTime: 1,
    memo: { app: "oracle-fate", v: 1, t: "call", coin: "bonk", dir: "up", cv: "sure", p: 1, pt: 1, close, len: "5m" },
  });
  const claim = (sig: string, wallet: string, callSig: string, out: "right" | "wrong", blockTime = 200): OnchainMemo => ({
    signature: sig,
    wallet,
    blockTime,
    memo: { app: "oracle-fate", v: 1, t: "claim", call: callSig, cp: 2, ct: 150, out, pull: out === "right" ? "fox:rare:dusk:orb" : undefined },
  });
  it("counts claims only from the caller, after the close, once", () => {
    const rows = buildLeaderboard([
      claim("c1", A, "k1", "right"),
      claim("c1b", A, "k1", "right"), // duplicate claim ignored
      claim("c2", B, "k1", "right"), // someone else's call ignored
      claim("c3", B, "k2", "wrong"),
      claim("c4", A, "k3", "right", 50), // claimed before close ignored
      call("k1", A),
      call("k2", B),
      call("k3", A),
    ]);
    const a = rows.find((r) => r.wallet === A)!;
    const b = rows.find((r) => r.wallet === B)!;
    expect(a).toMatchObject({ calls: 2, right: 1, pulls: 1 });
    expect(b).toMatchObject({ calls: 1, right: 0, wrong: 1 });
    expect(rows[0].wallet).toBe(A);
  });
});
