"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { CONVICTION_LEVELS, ConvictionId, ROUND_LENGTHS, RoundLengthId, SOLANA_CLUSTER } from "@/lib/config";
import { Candle, getCandles, getPrice, getSolanaTokens, PricePoint, Token } from "@/lib/coingecko";
import { Call, canAfford, currentStreak, dailyTopUp, dayKey, Direction, percentChange, roundSeconds, stakeFor } from "@/lib/rounds";
import { Mascot, pull, pullSeed, RARITY_ORDER } from "@/lib/gacha";
import { encodeCall, encodeClaim } from "@/lib/memo";
import { buildMemoTransaction, explorerAddress, explorerTx } from "@/lib/solana";
import { trySettle } from "@/lib/settlement";
import { GUEST, isOnboarded, loadState, PlayerState, saveState, setOnboarded, freshState } from "@/lib/store";
import { fmtCountdown, fmtPct, fmtPoints, fmtPrice, shortTime } from "@/lib/format";
import { PriceChart } from "./PriceChart";
import { Attribution } from "./Attribution";
import { Onboarding } from "./Onboarding";
import { PullReveal } from "./PullReveal";
import { MascotArt } from "./MascotArt";
import type { LeaderRow } from "@/lib/leaderboard";

type Tab = "play" | "rounds" | "collection" | "leaderboard";

export default function Game() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const profile = publicKey?.toBase58() ?? GUEST;

  const [state, setState] = useState<PlayerState>(freshState);
  const [loaded, setLoaded] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [tab, setTab] = useState<Tab>("play");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const [tokens, setTokens] = useState<Token[]>([]);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [live, setLive] = useState<PricePoint | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);

  const [direction, setDirection] = useState<Direction | null>(null);
  const [conviction, setConviction] = useState<ConvictionId>("sure");
  const [roundLength, setRoundLength] = useState<RoundLengthId>(ROUND_LENGTHS[0].id);

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string; link?: string } | null>(null);
  const [reveal, setReveal] = useState<Mascot | null>(null);
  const [sol, setSol] = useState<number | null>(null);
  const [leaders, setLeaders] = useState<LeaderRow[] | null>(null);

  // Load this player's saved state, and top them up once a day if they ran low.
  useEffect(() => {
    const s = loadState(profile);
    const today = dayKey(Math.floor(Date.now() / 1000));
    const t = dailyTopUp(s.points, s.lastTopUpDay, today);
    setState({ ...s, points: t.points, lastTopUpDay: t.lastTopUpDay });
    setLoaded(true);
    if (t.toppedUp) setNotice({ kind: "ok", text: `Daily top-up: you're back to ${fmtPoints(t.points)} points.` });
  }, [profile]);

  useEffect(() => {
    if (loaded) saveState(profile, state);
  }, [state, profile, loaded]);

  useEffect(() => {
    if (!isOnboarded()) setShowOnboarding(true);
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  // Token list from CoinGecko.
  const loadTokens = useCallback(() => {
    setTokenError(null);
    getSolanaTokens()
      .then((list) => {
        setTokens(list);
        setSelectedId((cur) => cur ?? list[0]?.id ?? null);
      })
      .catch((e) => setTokenError(e.message ?? "Could not load coins"));
  }, []);
  useEffect(loadTokens, [loadTokens]);

  const selected = useMemo(() => tokens.find((t) => t.id === selectedId) ?? null, [tokens, selectedId]);

  // Live price every 30 seconds and the 24h chart for the selected coin.
  useEffect(() => {
    if (!selectedId) return;
    let stop = false;
    setLive(null);
    setCandles([]);
    const refresh = () =>
      getPrice(selectedId)
        .then((p) => !stop && setLive(p))
        .catch(() => {});
    refresh();
    getCandles(selectedId, 1)
      .then((c) => !stop && setCandles(c))
      .catch(() => {});
    const t = setInterval(refresh, 30_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [selectedId]);

  // Devnet SOL balance, for network fees.
  useEffect(() => {
    if (!publicKey) return setSol(null);
    connection
      .getBalance(publicKey)
      .then((l) => setSol(l / LAMPORTS_PER_SOL))
      .catch(() => setSol(null));
  }, [publicKey, connection, state.calls.length]);

  useEffect(() => {
    if (tab !== "leaderboard") return;
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d) => setLeaders(d.rows ?? []))
      .catch(() => setLeaders([]));
  }, [tab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? tokens.filter((t) => t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q)) : tokens;
  }, [tokens, query]);

  const openCalls = state.calls.filter((c) => !c.settlement);
  const readyCount = openCalls.filter((c) => c.closeAt <= now).length;
  const streak = currentStreak(state.calls);
  const price = live?.price ?? selected?.price ?? null;

  async function sendMemo(memo: string): Promise<string> {
    if (!publicKey) throw new Error("No wallet connected");
    const tx = buildMemoTransaction(publicKey, memo);
    const latest = await connection.getLatestBlockhash("confirmed");
    tx.recentBlockhash = latest.blockhash;
    const sig = await sendTransaction(tx, connection);
    await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
    return sig;
  }

  async function makeCall() {
    if (!selected || !direction) return;
    if (!canAfford(state.points, conviction)) {
      setNotice({ kind: "err", text: "Not enough points for that. Pick a lower conviction, or come back tomorrow for a top-up." });
      return;
    }
    setBusy("call");
    setNotice(null);
    try {
      const p = await getPrice(selected.id);
      const startAt = Math.floor(Date.now() / 1000);
      const closeAt = startAt + roundSeconds(roundLength);
      let signature: string | undefined;
      if (connected && publicKey) {
        signature = await sendMemo(
          encodeCall({ coin: selected.id, dir: direction, cv: conviction, p: p.price, pt: p.t, close: closeAt, len: roundLength }),
        );
      }
      const call: Call = {
        id: signature ?? `guest-${startAt}-${Math.random().toString(36).slice(2, 8)}`,
        signature,
        wallet: publicKey?.toBase58(),
        coinId: selected.id,
        symbol: selected.symbol,
        name: selected.name,
        image: selected.image,
        direction,
        conviction,
        stake: stakeFor(conviction),
        startPrice: p.price,
        startAt,
        closeAt,
        roundLength,
      };
      setState((s) => ({ ...s, points: s.points - call.stake, calls: [call, ...s.calls] }));
      setLive(p);
      setDirection(null);
      setNotice({
        kind: "ok",
        text: `Called ${selected.symbol} ${direction} from ${fmtPrice(p.price)}. Result at ${shortTime(closeAt)}.`,
        link: signature ? explorerTx(signature) : undefined,
      });
    } catch (e) {
      setNotice({ kind: "err", text: friendlyError(e) });
    } finally {
      setBusy(null);
    }
  }

  async function revealCall(call: Call) {
    setBusy(call.id);
    setNotice(null);
    try {
      const res = await trySettle(call);
      if (res.status === "open") {
        setNotice({ kind: "ok", text: `Still open: ${fmtCountdown(res.secondsLeft)} to go.` });
        return;
      }
      if (res.status === "waiting") {
        setNotice({ kind: "ok", text: `${res.reason}. Try again in a minute.` });
        return;
      }
      const s = res.settlement;
      let mascot: Mascot | null = null;
      if (s.outcome === "right") {
        const seed = call.signature ? pullSeed(call.signature, s.closePrice) : `${call.id}:${Math.random()}`;
        mascot = pull({
          seed,
          convictionIndex: CONVICTION_LEVELS.findIndex((c) => c.id === call.conviction),
          streak,
          fromCallId: call.id,
          now: Math.floor(Date.now() / 1000),
        });
      }
      const settledCall: Call = { ...call, settlement: s };
      setState((st) => ({
        ...st,
        points: st.points + s.pointsDelta,
        calls: st.calls.map((c) => (c.id === call.id ? settledCall : c)),
        collection: mascot ? [mascot, ...st.collection] : st.collection,
      }));
      if (mascot) setReveal(mascot);
      else
        setNotice({
          kind: s.outcome === "flat" ? "ok" : "err",
          text:
            s.outcome === "flat"
              ? `${call.symbol} didn't move, so your ${call.stake} points are back.`
              : `${call.symbol} went the other way (${fmtPct(percentChange(call.startPrice, s.closePrice))}). Next round is yours.`,
        });
      if (call.signature && publicKey && call.wallet === publicKey.toBase58()) {
        await recordClaim(settledCall, mascot);
      }
    } catch (e) {
      setNotice({ kind: "err", text: friendlyError(e) });
    } finally {
      setBusy(null);
    }
  }

  async function recordClaim(call: Call, mascot: Mascot | null) {
    if (!call.signature || !call.settlement) return;
    try {
      const sig = await sendMemo(
        encodeClaim({
          call: call.signature,
          cp: call.settlement.closePrice,
          ct: call.settlement.priceAt,
          out: call.settlement.outcome,
          pull: mascot ? `${mascot.species}:${mascot.rarity}:${mascot.palette}:${mascot.charm}` : undefined,
        }),
      );
      setState((st) => ({ ...st, calls: st.calls.map((c) => (c.id === call.id ? { ...c, claimSignature: sig } : c)) }));
    } catch {
      setNotice({ kind: "err", text: "Your result is saved here, but it isn't on Solana yet. Tap \"Record on Solana\" on the round to try again." });
    }
  }

  async function airdrop() {
    if (!publicKey) return;
    setBusy("airdrop");
    try {
      const sig = await connection.requestAirdrop(publicKey, 0.5 * LAMPORTS_PER_SOL);
      const latest = await connection.getLatestBlockhash("confirmed");
      await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
      setSol((await connection.getBalance(publicKey)) / LAMPORTS_PER_SOL);
      setNotice({ kind: "ok", text: "0.5 devnet SOL added. That covers hundreds of calls." });
    } catch {
      setNotice({ kind: "err", text: "The devnet faucet is busy. You can also get free devnet SOL at faucet.solana.com.", link: "https://faucet.solana.com" });
    } finally {
      setBusy(null);
    }
  }

  const finishOnboarding = () => {
    setOnboarded();
    setShowOnboarding(false);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <MascotArt species="fox" palette="solar" charm="orb" rarity="epic" size={40} />
          <div>
            <h1>Oracle</h1>
            <p>Fate Rounds</p>
          </div>
        </div>
        <div className="stats">
          <span className="pill" title="Free conviction points">
            <b>{fmtPoints(state.points)}</b> pts
          </span>
          {streak > 1 && <span className="pill streak">{streak} in a row</span>}
          <WalletMultiButton />
        </div>
      </header>

      {connected && sol !== null && sol < 0.001 && SOLANA_CLUSTER === "devnet" && (
        <div className="banner">
          <span>Your wallet needs a little devnet SOL to record calls on Solana. It's free test SOL, not real money. Set your wallet to Devnet first.</span>
          <button className="btn small" onClick={airdrop} disabled={busy === "airdrop"}>
            {busy === "airdrop" ? "Requesting…" : "Get free devnet SOL"}
          </button>
        </div>
      )}
      {!connected && (
        <div className="banner subtle">
          <span>You're playing as a guest. Connect Solflare or Phantom to record your calls on Solana and join the leaderboard.</span>
        </div>
      )}

      <nav className="tabs" role="tablist">
        {(
          [
            ["play", "Play"],
            ["rounds", `My rounds${readyCount ? ` (${readyCount} ready)` : openCalls.length ? ` (${openCalls.length})` : ""}`],
            ["collection", `Collection (${state.collection.length})`],
            ["leaderboard", "Leaderboard"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>

      {notice && (
        <div className={`notice ${notice.kind}`} role="status">
          <span>{notice.text}</span>
          {notice.link && (
            <a href={notice.link} target="_blank" rel="noreferrer">
              View on Solana
            </a>
          )}
          <button className="x" aria-label="Dismiss" onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      )}

      {tab === "play" && (
        <main className="play">
          <section className="panel picker">
            <div className="panel-head">
              <h2>Pick a coin</h2>
              <Attribution compact />
            </div>
            <input className="search" placeholder="Search Solana coins" value={query} onChange={(e) => setQuery(e.target.value)} />
            {tokenError && (
              <div className="error-box">
                {tokenError}{" "}
                <button className="btn small" onClick={loadTokens}>
                  Retry
                </button>
              </div>
            )}
            {!tokens.length && !tokenError && <p className="muted">Loading coins from CoinGecko…</p>}
            <ul className="token-list">
              {filtered.map((t) => (
                <li key={t.id}>
                  <button className={`token ${t.id === selectedId ? "selected" : ""}`} onClick={() => setSelectedId(t.id)}>
                    {t.image ? <img src={t.image} alt="" width={28} height={28} /> : <span className="dot" />}
                    <span className="tname">
                      <b>{t.symbol}</b>
                      <small>{t.name}</small>
                    </span>
                    {t.trending && <span className="hot">Trending</span>}
                    <span className="tprice">
                      {fmtPrice(t.price)}
                      <small className={(t.change24h ?? 0) >= 0 ? "up" : "down"}>{fmtPct(t.change24h)}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel caller">
            {selected ? (
              <>
                <div className="coin-head">
                  {selected.image && <img src={selected.image} alt="" width={40} height={40} />}
                  <div>
                    <h2>
                      {selected.name} <span className="muted">{selected.symbol}</span>
                    </h2>
                    <p className="big-price">
                      {price !== null ? fmtPrice(price) : "–"}{" "}
                      <small className={(selected.change24h ?? 0) >= 0 ? "up" : "down"}>{fmtPct(selected.change24h)} today</small>
                    </p>
                  </div>
                </div>
                <PriceChart candles={candles} markPrice={price ?? undefined} />
                <Attribution />

                <div className="call-box">
                  <p className="q">
                    Where will {selected.symbol} be in{" "}
                    <select value={roundLength} onChange={(e) => setRoundLength(e.target.value as RoundLengthId)} aria-label="Round length">
                      {ROUND_LENGTHS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    ?
                  </p>
                  <div className="dir">
                    <button className={`btn dir-up ${direction === "up" ? "on" : ""}`} onClick={() => setDirection("up")}>
                      Higher
                    </button>
                    <button className={`btn dir-down ${direction === "down" ? "on" : ""}`} onClick={() => setDirection("down")}>
                      Lower
                    </button>
                  </div>
                  <p className="q small">How sure are you?</p>
                  <div className="conviction">
                    {CONVICTION_LEVELS.map((c) => (
                      <button
                        key={c.id}
                        className={`chip ${conviction === c.id ? "on" : ""}`}
                        onClick={() => setConviction(c.id)}
                        disabled={state.points < c.stake}
                      >
                        {c.label}
                        <small>{c.stake} pts</small>
                      </button>
                    ))}
                  </div>
                  <button className="btn primary wide" disabled={!direction || busy === "call" || price === null} onClick={makeCall}>
                    {busy === "call"
                      ? connected
                        ? "Confirm in your wallet…"
                        : "Making your call…"
                      : direction
                        ? `Call ${direction === "up" ? "higher" : "lower"} with ${stakeFor(conviction)} points`
                        : "Choose higher or lower"}
                  </button>
                  <p className="fine">
                    Right: double your points and earn a pull. Wrong: lose them. Points are free and have no cash value.
                    {connected ? " Your call is recorded on Solana " + SOLANA_CLUSTER + "." : ""}
                  </p>
                </div>
              </>
            ) : (
              <p className="muted">Pick a coin to make a call.</p>
            )}
          </section>
        </main>
      )}

      {tab === "rounds" && (
        <main className="panel">
          <h2>My rounds</h2>
          {!state.calls.length && <p className="muted">No calls yet. Make your first one on the Play tab.</p>}
          <ul className="rounds">
            {state.calls.map((c) => {
              const s = c.settlement;
              const ready = !s && c.closeAt <= now;
              return (
                <li key={c.id} className={`round ${s ? s.outcome : ready ? "ready" : "open"}`}>
                  {c.image && <img src={c.image} alt="" width={32} height={32} />}
                  <div className="rinfo">
                    <b>
                      {c.symbol} {c.direction === "up" ? "higher" : "lower"}
                    </b>
                    <small>
                      from {fmtPrice(c.startPrice)} · {c.stake} pts · {c.roundLength}
                    </small>
                    {s && (
                      <small>
                        closed at {fmtPrice(s.closePrice)} ({fmtPct(percentChange(c.startPrice, s.closePrice))}) · CoinGecko price at {shortTime(s.priceAt)}
                      </small>
                    )}
                    <span className="links">
                      {c.signature && (
                        <a href={explorerTx(c.signature)} target="_blank" rel="noreferrer">
                          Call on Solana
                        </a>
                      )}
                      {c.claimSignature && (
                        <a href={explorerTx(c.claimSignature)} target="_blank" rel="noreferrer">
                          Result on Solana
                        </a>
                      )}
                    </span>
                  </div>
                  <div className="raction">
                    {!s && !ready && <span className="countdown">{fmtCountdown(c.closeAt - now)}</span>}
                    {ready && (
                      <button className="btn primary small" disabled={busy === c.id} onClick={() => revealCall(c)}>
                        {busy === c.id ? "Checking…" : "Reveal result"}
                      </button>
                    )}
                    {s && <span className={`outcome ${s.outcome}`}>{s.outcome === "right" ? `+${c.stake}` : s.outcome === "wrong" ? `−${c.stake}` : "refund"}</span>}
                    {s && c.signature && !c.claimSignature && connected && publicKey?.toBase58() === c.wallet && (
                      <button className="btn small" onClick={() => recordClaim(c, state.collection.find((m) => m.fromCallId === c.id) ?? null)}>
                        Record on Solana
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Attribution compact />
        </main>
      )}

      {tab === "collection" && (
        <main className="panel">
          <h2>Collection</h2>
          {!state.collection.length && <p className="muted">Every right call earns a pull. Your fox and cat oracles show up here.</p>}
          <div className="collection">
            {[...state.collection]
              .sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.pulledAt - a.pulledAt)
              .map((m) => (
                <figure key={m.id} className={`card rarity-${m.rarity}`}>
                  <MascotArt species={m.species} palette={m.palette} charm={m.charm} rarity={m.rarity} size={120} />
                  <figcaption>
                    <b>{m.name}</b>
                    <small className={`rarity-text ${m.rarity}`}>{m.rarity}</small>
                  </figcaption>
                </figure>
              ))}
          </div>
        </main>
      )}

      {tab === "leaderboard" && (
        <main className="panel">
          <h2>Leaderboard</h2>
          <p className="muted">
            Built straight from Oracle's calls and results on Solana {SOLANA_CLUSTER}. Guests aren't on it.
          </p>
          {leaders === null && <p className="muted">Reading Solana…</p>}
          {leaders && !leaders.length && <p className="muted">No onchain results yet. Connect a wallet and be the first.</p>}
          {leaders && leaders.length > 0 && (
            <table className="leaders">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th>Right</th>
                  <th>Accuracy</th>
                  <th>Pulls</th>
                </tr>
              </thead>
              <tbody>
                {leaders.map((r, i) => (
                  <tr key={r.wallet} className={r.wallet === publicKey?.toBase58() ? "me" : ""}>
                    <td>{i + 1}</td>
                    <td>
                      <a href={explorerAddress(r.wallet)} target="_blank" rel="noreferrer" title={r.wallet}>
                        {r.wallet.slice(0, 4)}…{r.wallet.slice(-4)}
                      </a>
                    </td>
                    <td>{r.right}</td>
                    <td>{Math.round(r.accuracy * 100)}%</td>
                    <td>{r.pulls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </main>
      )}

      <footer className="foot">
        <Attribution />
        <span>Free-to-play. Points have no cash value. Calls are recorded on Solana {SOLANA_CLUSTER}.</span>
      </footer>

      {showOnboarding && <Onboarding onDone={finishOnboarding} />}
      {reveal && <PullReveal mascot={reveal} onClose={() => setReveal(null)} />}
    </div>
  );
}

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled in your wallet, so nothing was recorded.";
  if (/insufficient|0x1|debit an account/i.test(msg)) return "Your wallet needs a little devnet SOL for the network fee. Use the button above to get some free.";
  if (/blockhash|expired/i.test(msg)) return "Solana took too long to confirm. Try again.";
  return msg || "Something went wrong. Try again.";
}
