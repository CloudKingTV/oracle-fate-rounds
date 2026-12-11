import { describe, expect, it } from "vitest";
import { firstPointAtOrAfter, parseMarkets, parseOhlc, parseRange, parseSimplePrice } from "@/lib/coingecko";
import { allowedPath, cleanParams } from "@/lib/coingecko-server";
import markets from "./fixtures/markets.json";
import trending from "./fixtures/trending.json";

describe("CoinGecko parsing", () => {
  it("maps market rows and puts trending coins first", () => {
    const tokens = parseMarkets(markets as never, trending as never);
    expect(tokens[0]).toMatchObject({ id: "bonk", trending: true, symbol: "BONK" });
    expect(tokens.find((t) => t.id === "dead-coin")).toBeUndefined();
  });
  it("reads simple/price with its update time", () => {
    expect(parseSimplePrice("solana", { solana: { usd: 151.2, last_updated_at: 1765400000 } })).toEqual({ price: 151.2, t: 1765400000 });
    expect(parseSimplePrice("x", {})).toBeNull();
  });
  it("reads OHLC and range data in seconds", () => {
    expect(parseOhlc([[1765400000000, 1, 2, 0.5, 1.5]])[0]).toEqual({ t: 1765400000, o: 1, h: 2, l: 0.5, c: 1.5 });
    const pts = parseRange({ prices: [[1765400000000, 1], [1765400300000, 2], [1765400600000, 3]] });
    expect(firstPointAtOrAfter(pts, 1765400100)).toEqual({ t: 1765400300, price: 2 });
    expect(firstPointAtOrAfter(pts, 1765400700)).toBeNull();
  });
});

describe("proxy allowlist", () => {
  it("allows only the endpoints the game uses", () => {
    expect(allowedPath("simple/price")).not.toBeNull();
    expect(allowedPath("coins/bonk/ohlc")).not.toBeNull();
    expect(allowedPath("coins/bonk/market_chart/range")).not.toBeNull();
    expect(allowedPath("key")).toBeNull();
    expect(allowedPath("coins/../key")).toBeNull();
  });
  it("drops unknown query parameters", () => {
    const p = cleanParams(new URLSearchParams("ids=solana&x_cg_pro_api_key=leak&vs_currencies=usd"));
    expect(p.get("x_cg_pro_api_key")).toBeNull();
    expect(p.get("ids")).toBe("solana");
  });
});
