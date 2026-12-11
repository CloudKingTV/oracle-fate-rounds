// Recording calls and claims on Solana as memo transactions.
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  ParsedTransactionWithMeta,
} from "@solana/web3.js";
import { MEMO_PROGRAM_ID, ORACLE_REFERENCE, SOLANA_CLUSTER } from "./config";
import { decodeMemo, OracleMemo } from "./memo";

export const memoProgram = new PublicKey(MEMO_PROGRAM_ID);
export const oracleReference = new PublicKey(ORACLE_REFERENCE);

/**
 * One transaction, two instructions:
 * - a zero-lamport transfer from the player to themselves, carrying the Oracle reference key
 *   as a read-only extra account (the Solana Pay "reference" pattern), so every Oracle
 *   transaction can be listed with getSignaturesForAddress(reference);
 * - the memo itself, signed by the player.
 * The Memo program requires every account it is given to sign, which is why the
 * reference rides on the transfer and not on the memo.
 */
export function buildMemoTransaction(payer: PublicKey, memo: string): Transaction {
  const tag = SystemProgram.transfer({ fromPubkey: payer, toPubkey: payer, lamports: 0 });
  tag.keys.push({ pubkey: oracleReference, isSigner: false, isWritable: false });
  const memoIx = new TransactionInstruction({
    programId: memoProgram,
    keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
    data: Buffer.from(memo, "utf8"),
  });
  const tx = new Transaction().add(tag, memoIx);
  tx.feePayer = payer;
  return tx;
}

export function explorerTx(signature: string): string {
  const cluster = SOLANA_CLUSTER === "mainnet-beta" ? "" : `?cluster=${SOLANA_CLUSTER}`;
  return `https://explorer.solana.com/tx/${signature}${cluster}`;
}

export function explorerAddress(address: string): string {
  const cluster = SOLANA_CLUSTER === "mainnet-beta" ? "" : `?cluster=${SOLANA_CLUSTER}`;
  return `https://explorer.solana.com/address/${address}${cluster}`;
}

export interface OnchainMemo {
  signature: string;
  wallet: string;
  blockTime: number | null;
  memo: OracleMemo;
}

/** Pull the Oracle memo out of a parsed transaction, if it has one. */
export function extractOracleMemo(signature: string, tx: ParsedTransactionWithMeta | null): OnchainMemo | null {
  if (!tx || tx.meta?.err) return null;
  const wallet = tx.transaction.message.accountKeys.find((k) => k.signer)?.pubkey.toBase58();
  if (!wallet) return null;
  for (const ix of tx.transaction.message.instructions) {
    if (!ix.programId.equals(memoProgram)) continue;
    const raw = "parsed" in ix && typeof ix.parsed === "string" ? ix.parsed : null;
    if (!raw) continue;
    const memo = decodeMemo(raw);
    if (memo) return { signature, wallet, blockTime: tx.blockTime ?? null, memo };
  }
  return null;
}

/** Newest Oracle memos on the configured cluster. */
export async function fetchOracleMemos(connection: Connection, limit = 300): Promise<OnchainMemo[]> {
  const sigs = await connection.getSignaturesForAddress(oracleReference, { limit });
  const out: OnchainMemo[] = [];
  const ok = sigs.filter((s) => !s.err).map((s) => s.signature);
  for (let i = 0; i < ok.length; i += 50) {
    const batch = ok.slice(i, i + 50);
    const txs = await connection.getParsedTransactions(batch, { maxSupportedTransactionVersion: 0 });
    txs.forEach((tx, j) => {
      const m = extractOracleMemo(batch[j], tx);
      if (m) out.push(m);
    });
  }
  return out;
}
