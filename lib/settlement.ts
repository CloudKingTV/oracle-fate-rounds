// Settling a round from CoinGecko prices.
import { LIVE_SETTLE_WINDOW_SECONDS } from "./config";
import { firstPointAtOrAfter, getPrice, getRange } from "./coingecko";
import { Call, settle, Settlement } from "./rounds";

export type SettleResult =
  | { status: "open"; secondsLeft: number }
  | { status: "waiting"; reason: string }
  | { status: "settled"; settlement: Settlement };

/**
 * Close price rule:
 * 1. Within 10 minutes of the close, use CoinGecko's live price if it was updated at or after the close.
 * 2. Otherwise use the first point at or after the close from CoinGecko's price history.
 * 3. If neither exists yet, wait.
 */
export async function trySettle(call: Call, now = Math.floor(Date.now() / 1000)): Promise<SettleResult> {
  if (now < call.closeAt) return { status: "open", secondsLeft: call.closeAt - now };

  if (now - call.closeAt <= LIVE_SETTLE_WINDOW_SECONDS) {
    const live = await getPrice(call.coinId);
    if (live.t >= call.closeAt) {
      return { status: "settled", settlement: settle(call, live.price, live.t, "simple/price") };
    }
  }

  const points = await getRange(call.coinId, call.closeAt - 60, call.closeAt + 2 * 60 * 60);
  const first = firstPointAtOrAfter(points, call.closeAt);
  if (first) {
    return { status: "settled", settlement: settle(call, first.price, first.t, "market_chart/range") };
  }
  return { status: "waiting", reason: "Waiting for CoinGecko's first price after the close" };
}
