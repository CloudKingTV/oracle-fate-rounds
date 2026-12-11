import { describe, expect, it } from "vitest";
import { currentStreak, dailyTopUp, decide, settle, stakeFor, Call } from "@/lib/rounds";

describe("decide", () => {
  it("calls up right when price rises", () => expect(decide("up", 1, 1.01)).toBe("right"));
  it("calls up wrong when price falls", () => expect(decide("up", 1, 0.99)).toBe("wrong"));
  it("calls down right when price falls", () => expect(decide("down", 0.00002, 0.0000199)).toBe("right"));
  it("treats a tiny move as flat", () => expect(decide("up", 100, 100.0005)).toBe("flat"));
  it("rejects bad prices", () => expect(() => decide("up", 0, 1)).toThrow());
});

describe("settle", () => {
  const call = { direction: "up" as const, startPrice: 10, stake: stakeFor("sure") };
  it("pays double on a right call", () => expect(settle(call, 11, 1, "simple/price").pointsDelta).toBe(300));
  it("pays nothing on a wrong call", () => expect(settle(call, 9, 1, "simple/price").pointsDelta).toBe(0));
  it("refunds a flat call", () => expect(settle(call, 10, 1, "simple/price").pointsDelta).toBe(150));
});

describe("streak and top-up", () => {
  const mk = (closeAt: number, outcome: "right" | "wrong" | "flat"): Call =>
    ({ closeAt, settlement: { outcome } } as unknown as Call);
  it("counts right calls back to the last wrong one, skipping flats", () => {
    expect(currentStreak([mk(5, "right"), mk(4, "flat"), mk(3, "right"), mk(2, "wrong"), mk(1, "right")])).toBe(2);
  });
  it("tops up once a day only when low", () => {
    expect(dailyTopUp(100, undefined, "2026-12-11")).toMatchObject({ points: 500, toppedUp: 400 });
    expect(dailyTopUp(100, "2026-12-11", "2026-12-11").toppedUp).toBe(0);
    expect(dailyTopUp(900, undefined, "2026-12-11").toppedUp).toBe(0);
  });
});
