// Shared settings for Oracle Fate Rounds.

/** Solana cluster the app records calls on. Devnet costs nothing and needs no real money. */
export const SOLANA_CLUSTER = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet") as
  | "devnet"
  | "mainnet-beta";

export const SOLANA_RPC =
  process.env.NEXT_PUBLIC_SOLANA_RPC ??
  (SOLANA_CLUSTER === "devnet" ? "https://api.devnet.solana.com" : "https://api.mainnet-beta.solana.com");

/** SPL Memo program v2. Every call and claim is a memo transaction. */
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

/**
 * Public reference key attached (read-only, non-signer) to every Oracle memo,
 * so all Oracle transactions can be found with getSignaturesForAddress.
 * It is a plain public key: nobody needs, or has, a secret for it.
 */
export const ORACLE_REFERENCE =
  process.env.NEXT_PUBLIC_ORACLE_REFERENCE ?? "EjsyTPnRm9QRP9dbZqfHNGdKJZAC8pNDZBget62f39Ft";

/** Memo prefix, so Oracle memos are easy to tell apart from anything else. */
export const MEMO_APP = "oracle-fate";
export const MEMO_VERSION = 1;

/** Round lengths players can pick, in seconds. */
const ALL_ROUND_LENGTHS = [
  { id: "1m", label: "1 minute (demo)", seconds: 60 },
  { id: "5m", label: "5 minutes", seconds: 5 * 60 },
  { id: "1h", label: "1 hour", seconds: 60 * 60 },
  { id: "24h", label: "24 hours", seconds: 24 * 60 * 60 },
] as const;
export type RoundLengthId = (typeof ALL_ROUND_LENGTHS)[number]["id"];

/** Set NEXT_PUBLIC_DEMO_ROUNDS=1 to offer one-minute rounds, for recording the demo video. */
export const ROUND_LENGTHS = ALL_ROUND_LENGTHS.filter(
  (r) => r.id !== "1m" || process.env.NEXT_PUBLIC_DEMO_ROUNDS === "1",
);
export const ROUND_LENGTH_IDS: string[] = ALL_ROUND_LENGTHS.map((r) => r.id);

/** Free conviction points. There are no deposits, withdrawals or cash prizes. */
export const STARTING_POINTS = 1000;
export const DAILY_TOP_UP_TO = 500;
export const CONVICTION_LEVELS = [
  { id: "hunch", label: "Hunch", stake: 50 },
  { id: "sure", label: "Pretty sure", stake: 150 },
  { id: "certain", label: "Certain", stake: 400 },
] as const;
export type ConvictionId = (typeof CONVICTION_LEVELS)[number]["id"];

/** How long after a round closes a fresh CoinGecko price can still settle it. */
export const LIVE_SETTLE_WINDOW_SECONDS = 10 * 60;
