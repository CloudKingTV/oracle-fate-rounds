// Browser-side CoinGecko helpers. All requests go through /api/cg, the server proxy.

export interface Token {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  price: number;
  change24h: number | null;
  volume24h: number | null;
  marketCap: number | null;
  trending: boolean;
}

export interface PricePoint {
  t: number; // unix seconds
  price: number;
}

export interface Candle {
  t: number; // unix seconds
  o: number;
  h: number;
  l: number;
  c: number;
}

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function cg<T>(path: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`/api/cg/${path}?${qs}`);
  if (!res.ok) {
    const msg =
      res.status === 429
        ? "CoinGecko's rate limit was reached. Wait a moment and try again."
        : `CoinGecko request failed (${res.status})`;
    throw new CoinGeckoError(msg, res.status);
  }
  return res.json() as Promise<T>;
}

// ---- Parsers (exported for tests) ----

export interface MarketRow {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  current_price: number | null;
  price_change_percentage_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
}

export interface TrendingResponse {
  coins: { item: { id: string } }[];
}

export function parseMarkets(rows: MarketRow[], trending: TrendingResponse | null): Token[] {
  const hot = new Set((trending?.coins ?? []).map((c) => c.item.id));
  return rows
    .filter((r) => typeof r.current_price === "number" && r.current_price > 0)
    .map((r) => ({
      id: r.id,
      symbol: r.symbol.toUpperCase(),
      name: r.name,
      image: r.image,
      price: r.current_price as number,
      change24h: r.price_change_percentage_24h,
      volume24h: r.total_volume,
      marketCap: r.market_cap,
      trending: hot.has(r.id),
    }))
    .sort((a, b) => Number(b.trending) - Number(a.trending));
}

export type SimplePriceResponse = Record<
  string,
  { usd?: number; usd_24h_change?: number; last_updated_at?: number }
>;

export function parseSimplePrice(id: string, body: SimplePriceResponse): PricePoint | null {
  const row = body[id];
  if (!row || typeof row.usd !== "number") return null;
  return { price: row.usd, t: row.last_updated_at ?? Math.floor(Date.now() / 1000) };
}

export function parseOhlc(rows: [number, number, number, number, number][]): Candle[] {
  return rows.map(([ms, o, h, l, c]) => ({ t: Math.floor(ms / 1000), o, h, l, c }));
}

export function parseRange(body: { prices: [number, number][] }): PricePoint[] {
  return (body.prices ?? []).map(([ms, price]) => ({ t: Math.floor(ms / 1000), price }));
}

/** First CoinGecko price at or after `at`. Used when a round is settled late. */
export function firstPointAtOrAfter(points: PricePoint[], at: number): PricePoint | null {
  return points.filter((p) => p.t >= at).sort((a, b) => a.t - b.t)[0] ?? null;
}

// ---- Fetchers ----

/** Solana ecosystem tokens by 24h volume, with CoinGecko's trending coins marked. */
export async function getSolanaTokens(): Promise<Token[]> {
  const [rows, trending] = await Promise.all([
    cg<MarketRow[]>("coins/markets", {
      vs_currency: "usd",
      category: "solana-ecosystem",
      order: "volume_desc",
      per_page: 40,
      page: 1,
      sparkline: false,
      price_change_percentage: "24h",
    }),
    cg<TrendingResponse>("search/trending").catch(() => null),
  ]);
  return parseMarkets(rows, trending);
}

export async function getPrice(id: string): Promise<PricePoint> {
  const body = await cg<SimplePriceResponse>("simple/price", {
    ids: id,
    vs_currencies: "usd",
    include_24hr_change: true,
    include_last_updated_at: true,
  });
  const p = parseSimplePrice(id, body);
  if (!p) throw new CoinGeckoError(`No CoinGecko price for ${id}`, 404);
  return p;
}

export async function getCandles(id: string, days: 1 | 7 = 1): Promise<Candle[]> {
  return parseOhlc(await cg<[number, number, number, number, number][]>(`coins/${id}/ohlc`, { vs_currency: "usd", days }));
}

export async function getRange(id: string, from: number, to: number): Promise<PricePoint[]> {
  return parseRange(await cg<{ prices: [number, number][] }>(`coins/${id}/market_chart/range`, { vs_currency: "usd", from, to }));
}
