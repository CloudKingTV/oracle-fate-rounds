// Pure game rules for a Fate Round. No network, no storage: easy to test.
import { CONVICTION_LEVELS, ConvictionId, DAILY_TOP_UP_TO, RoundLengthId } from "./config";

const ROUND_SECONDS: Record<RoundLengthId, number> = { "1m": 60, "5m": 300, "1h": 3600, "24h": 86400 };

export type Direction = "up" | "down";

export interface Call {
  /** Local id; for onchain calls this is the transaction signature. */
  id: string;
  /** Transaction signature of the call memo, when recorded on Solana. */
  signature?: string;
  wallet?: string;
  coinId: string;
  symbol: string;
  name: string;
  image?: string;
  direction: Direction;
  conviction: ConvictionId;
  stake: number;
  /** CoinGecko USD price when the call was made. */
  startPrice: number;
  /** Unix seconds. */
  startAt: number;
  closeAt: number;
  roundLength: RoundLengthId;
  settlement?: Settlement;
  claimSignature?: string;
}

export interface Settlement {
  closePrice: number;
  /** Unix seconds of the CoinGecko price used to settle. */
  priceAt: number;
  /** Where the close price came from. */
  source: "simple/price" | "market_chart/range";
  outcome: "right" | "wrong" | "flat";
  pointsDelta: number;
}

export function stakeFor(conviction: ConvictionId): number {
  const level = CONVICTION_LEVELS.find((c) => c.id === conviction);
  if (!level) throw new Error(`Unknown conviction level: ${conviction}`);
  return level.stake;
}

export function roundSeconds(id: RoundLengthId): number {
  const s = ROUND_SECONDS[id];
  if (!s) throw new Error(`Unknown round length: ${id}`);
  return s;
}

export function canAfford(points: number, conviction: ConvictionId): boolean {
  return points >= stakeFor(conviction);
}

/**
 * Decide a round. A move smaller than the flat band (default 0.01%) counts as flat,
 * and a flat round refunds the stake, so tiny rounding never decides a call.
 */
export function decide(
  direction: Direction,
  startPrice: number,
  closePrice: number,
  flatBand = 0.0001,
): Settlement["outcome"] {
  if (!(startPrice > 0) || !(closePrice > 0)) throw new Error("Prices must be positive");
  const change = (closePrice - startPrice) / startPrice;
  if (Math.abs(change) < flatBand) return "flat";
  const wentUp = change > 0;
  return (direction === "up") === wentUp ? "right" : "wrong";
}

/**
 * Points: the stake is held when the call is made.
 * Right: stake back plus the same again. Wrong: stake lost. Flat: stake back.
 * pointsDelta is what gets added back to the balance at settlement.
 */
export function settle(
  call: Pick<Call, "direction" | "startPrice" | "stake">,
  closePrice: number,
  priceAt: number,
  source: Settlement["source"],
): Settlement {
  const outcome = decide(call.direction, call.startPrice, closePrice);
  const pointsDelta = outcome === "right" ? call.stake * 2 : outcome === "flat" ? call.stake : 0;
  return { closePrice, priceAt, source, outcome, pointsDelta };
}

export function percentChange(start: number, end: number): number {
  return ((end - start) / start) * 100;
}

/** Streak of right calls, newest first. Flat rounds neither add to nor break a streak. */
export function currentStreak(calls: Call[]): number {
  const settled = calls
    .filter((c) => c.settlement)
    .sort((a, b) => b.closeAt - a.closeAt);
  let streak = 0;
  for (const c of settled) {
    const o = c.settlement!.outcome;
    if (o === "flat") continue;
    if (o === "right") streak++;
    else break;
  }
  return streak;
}

/** Once a day, a player below the top-up line is topped back up, so nobody is ever locked out. */
export function dailyTopUp(points: number, lastTopUpDay: string | undefined, today: string) {
  if (lastTopUpDay === today || points >= DAILY_TOP_UP_TO) {
    return { points, lastTopUpDay, toppedUp: 0 };
  }
  return { points: DAILY_TOP_UP_TO, lastTopUpDay: today, toppedUp: DAILY_TOP_UP_TO - points };
}

export function dayKey(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString().slice(0, 10);
}
