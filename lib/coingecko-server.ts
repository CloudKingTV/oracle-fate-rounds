// Server-side CoinGecko access. The API key never reaches the browser.
// COINGECKO_API_PLAN: "pro" (Analyst and other paid plans), "demo" (free Demo key),
// or leave COINGECKO_API_KEY empty to use the keyless public API with its low rate limit.

const PLAN = (process.env.COINGECKO_API_PLAN ?? "demo").toLowerCase();
const KEY = process.env.COINGECKO_API_KEY ?? "";

export function coingeckoBase(): { base: string; headers: Record<string, string> } {
  // Only for local testing against a mock server.
  if (process.env.COINGECKO_BASE_URL) return { base: process.env.COINGECKO_BASE_URL, headers: {} };
  if (KEY && PLAN === "pro") {
    return { base: "https://pro-api.coingecko.com/api/v3", headers: { "x-cg-pro-api-key": KEY } };
  }
  if (KEY) {
    return { base: "https://api.coingecko.com/api/v3", headers: { "x-cg-demo-api-key": KEY } };
  }
  return { base: "https://api.coingecko.com/api/v3", headers: {} };
}

/** Only these endpoints can be reached through the proxy, each with its own cache time in seconds. */
const ALLOWED: { pattern: RegExp; maxAge: number }[] = [
  { pattern: /^coins\/markets$/, maxAge: 60 },
  { pattern: /^search\/trending$/, maxAge: 300 },
  { pattern: /^simple\/price$/, maxAge: 15 },
  { pattern: /^coins\/[a-z0-9-]+\/ohlc$/, maxAge: 120 },
  { pattern: /^coins\/[a-z0-9-]+\/market_chart\/range$/, maxAge: 30 },
  { pattern: /^onchain\/networks\/solana\/trending_pools$/, maxAge: 120 },
  { pattern: /^onchain\/simple\/networks\/solana\/token_price\/[A-Za-z0-9,]+$/, maxAge: 15 },
];

const ALLOWED_PARAMS = new Set([
  "vs_currency",
  "vs_currencies",
  "ids",
  "category",
  "order",
  "per_page",
  "page",
  "sparkline",
  "price_change_percentage",
  "include_24hr_change",
  "include_last_updated_at",
  "days",
  "from",
  "to",
  "include",
]);

export function allowedPath(path: string): { maxAge: number } | null {
  const hit = ALLOWED.find((a) => a.pattern.test(path));
  return hit ? { maxAge: hit.maxAge } : null;
}

export function cleanParams(search: URLSearchParams): URLSearchParams {
  const out = new URLSearchParams();
  for (const [k, v] of search) {
    if (ALLOWED_PARAMS.has(k) && v.length <= 400) out.set(k, v);
  }
  return out;
}

export async function coingeckoFetch(path: string, params: URLSearchParams): Promise<Response> {
  const { base, headers } = coingeckoBase();
  const url = `${base}/${path}${params.toString() ? `?${params}` : ""}`;
  return fetch(url, { headers: { accept: "application/json", ...headers }, cache: "no-store" });
}
