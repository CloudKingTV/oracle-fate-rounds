import { describe, expect, it } from "vitest";
import { BASE_ODDS, oddsFor, pull, pullSeed, rollRarity, RARITY_ORDER } from "@/lib/gacha";

describe("gacha", () => {
  it("odds always add to 100", () => {
    for (let c = 0; c < 3; c++)
      for (let s = 0; s < 10; s++) {
        const o = oddsFor(c, s);
        expect(Object.values(o).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
      }
  });
  it("higher conviction raises legendary odds", () => expect(oddsFor(2, 0).legendary).toBeGreaterThan(BASE_ODDS.legendary));
  it("is reproducible from the onchain signature and close price", () => {
    const seed = pullSeed("5h3nB3x" + "1".repeat(80), 0.0000213);
    const a = pull({ seed, convictionIndex: 1, streak: 2, fromCallId: "x", now: 1 });
    const b = pull({ seed, convictionIndex: 1, streak: 2, fromCallId: "x", now: 99 });
    expect({ ...a, pulledAt: 0 }).toEqual({ ...b, pulledAt: 0 });
  });
  it("roughly matches its odds over many pulls", () => {
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < 20000; i++) counts[pull({ seed: `s${i}`, convictionIndex: 0, streak: 0, fromCallId: "x", now: 0 }).rarity]++;
    for (const r of RARITY_ORDER) expect(Math.abs(counts[r] / 200 - BASE_ODDS[r])).toBeLessThan(1.5);
  });
  it("rolls the rarest band first", () => {
    expect(rollRarity(0.001, BASE_ODDS)).toBe("legendary");
    expect(rollRarity(0.999, BASE_ODDS)).toBe("common");
  });
});
