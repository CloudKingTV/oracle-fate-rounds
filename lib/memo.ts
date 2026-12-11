// Memo format for Oracle calls and claims. Plain JSON so anyone can read it on Solana Explorer.
import { ConvictionId, MEMO_APP, MEMO_VERSION, ROUND_LENGTH_IDS, RoundLengthId } from "./config";
import type { Direction } from "./rounds";

export interface CallMemo {
  app: typeof MEMO_APP;
  v: number;
  t: "call";
  coin: string; // CoinGecko coin id
  dir: Direction;
  cv: ConvictionId;
  p: number; // CoinGecko USD price at the call
  pt: number; // unix seconds of that CoinGecko price
  close: number; // unix seconds the round closes
  len: RoundLengthId;
}

export interface ClaimMemo {
  app: typeof MEMO_APP;
  v: number;
  t: "claim";
  call: string; // signature of the call transaction
  cp: number; // CoinGecko close price
  ct: number; // unix seconds of that close price
  out: "right" | "wrong" | "flat";
  pull?: string; // species:rarity:palette:charm, when a right call earned a pull
}

export type OracleMemo = CallMemo | ClaimMemo;

export const MAX_MEMO_BYTES = 500;

export function encodeCall(m: Omit<CallMemo, "app" | "v" | "t">): string {
  return encode({ app: MEMO_APP, v: MEMO_VERSION, t: "call", ...m });
}

export function encodeClaim(m: Omit<ClaimMemo, "app" | "v" | "t">): string {
  return encode({ app: MEMO_APP, v: MEMO_VERSION, t: "claim", ...m });
}

function encode(m: OracleMemo): string {
  const s = JSON.stringify(m);
  if (new TextEncoder().encode(s).length > MAX_MEMO_BYTES) throw new Error("Memo too long");
  return s;
}

/** Parse a memo string. Returns null for anything that is not a well-formed Oracle memo. */
export function decodeMemo(raw: string): OracleMemo | null {
  // Explorers and RPC sometimes prefix the memo with its length, e.g. "[123] {...}".
  const start = raw.indexOf("{");
  if (start < 0) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw.slice(start));
  } catch {
    return null;
  }
  if (m.app !== MEMO_APP || typeof m.v !== "number") return null;
  if (m.t === "call") {
    const ok =
      typeof m.coin === "string" &&
      /^[a-z0-9-]{1,80}$/.test(m.coin) &&
      (m.dir === "up" || m.dir === "down") &&
      ["hunch", "sure", "certain"].includes(m.cv as string) &&
      typeof m.p === "number" &&
      m.p > 0 &&
      typeof m.pt === "number" &&
      typeof m.close === "number" &&
      m.close > m.pt &&
      ROUND_LENGTH_IDS.includes(m.len as string);
    return ok ? (m as unknown as CallMemo) : null;
  }
  if (m.t === "claim") {
    const ok =
      typeof m.call === "string" &&
      /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(m.call) &&
      typeof m.cp === "number" &&
      m.cp > 0 &&
      typeof m.ct === "number" &&
      ["right", "wrong", "flat"].includes(m.out as string) &&
      (m.pull === undefined || (typeof m.pull === "string" && m.pull.length < 80));
    return ok ? (m as unknown as ClaimMemo) : null;
  }
  return null;
}
