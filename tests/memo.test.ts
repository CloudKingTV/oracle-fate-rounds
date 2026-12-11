import { describe, expect, it } from "vitest";
import { decodeMemo, encodeCall, encodeClaim } from "@/lib/memo";

const SIG = "4".repeat(88);

describe("memo", () => {
  it("round-trips a call", () => {
    const s = encodeCall({ coin: "bonk", dir: "up", cv: "sure", p: 0.0000213, pt: 1765400000, close: 1765400300, len: "5m" });
    expect(decodeMemo(s)).toMatchObject({ t: "call", coin: "bonk", dir: "up", p: 0.0000213 });
  });
  it("round-trips a claim", () => {
    const s = encodeClaim({ call: SIG, cp: 1.2, ct: 1765400310, out: "right", pull: "fox:epic:gold:halo" });
    expect(decodeMemo(s)).toMatchObject({ t: "claim", out: "right", pull: "fox:epic:gold:halo" });
  });
  it("accepts the length prefix RPC adds", () => {
    const s = encodeClaim({ call: SIG, cp: 1.2, ct: 1, out: "wrong" });
    expect(decodeMemo(`[${s.length}] ${s}`)).not.toBeNull();
  });
  it("rejects other apps and junk", () => {
    expect(decodeMemo('{"app":"other","v":1,"t":"call"}')).toBeNull();
    expect(decodeMemo("hello")).toBeNull();
    expect(decodeMemo('{"app":"oracle-fate","v":1,"t":"call","coin":"BAD ID","dir":"up","cv":"sure","p":1,"pt":1,"close":2,"len":"5m"}')).toBeNull();
  });
});
