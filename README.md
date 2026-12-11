# Oracle Fate Rounds

**Call a Solana coin's next move. A right call earns a gacha pull.**

Oracle turns a market call into a game. Pick a Solana coin, say whether its price will be higher or lower when the round ends, and back the call with free conviction points. CoinGecko's price decides the round. A right call doubles your points and earns a pull for a fox or cat oracle, and the surer you were, the rarer the pull can be. Every call made with a wallet is a signed record on Solana.

Built for the **Long Tail hackathon (CoinGecko API × Superteam), Consumer Apps track**. All code in this repo was written from December 1, 2026, during the hackathon.

<!-- Add 2–4 screenshots or GIFs here after deploying, e.g. docs/screenshots/play.png, pull.png, rounds.png, leaderboard.png -->

- **Live app:** _add your deployment link_
- **Demo video:** _add the link_ (script in [docs/demo-script.md](docs/demo-script.md))

## How to play

1. **Pick a coin.** Solana ecosystem coins, sorted by volume, with CoinGecko's trending coins first.
2. **Make a call.** Higher or lower in 5 minutes, 1 hour or 24 hours. Choose how sure you are: Hunch (50 points), Pretty sure (150) or Certain (400).
3. **Reveal the result.** When the round ends, CoinGecko's price settles it. Right: your stake back doubled, plus a pull. Wrong: the stake is gone. No real move: your stake comes back.
4. **Collect and climb.** Pulls go into your collection. Streaks and higher conviction raise the odds of Rare, Epic and Legendary oracles. Wallet players appear on the leaderboard.

Anyone can play as a guest straight away. Connecting Solflare or Phantom puts calls and results on Solana and on the leaderboard. Points are free, are topped back up to 500 once a day when you run low, and have no cash value.

## Quick start

Requires Node 20 or newer.

```bash
npm install
cp .env.example .env.local   # optional: add your CoinGecko key
npm run dev                  # http://localhost:3000
```

It runs without any key: the server falls back to CoinGecko's keyless public API, which has a low rate limit. For a smooth session add a key to `.env.local`.

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko API key. Server side only, never sent to the browser. |
| `COINGECKO_API_PLAN` | `pro` for paid plans (including the hackathon's Analyst plan), `demo` for a free Demo key. |
| `NEXT_PUBLIC_SOLANA_CLUSTER` | `devnet` (default) or `mainnet-beta`. |
| `NEXT_PUBLIC_SOLANA_RPC` | Optional custom RPC. Defaults to the public devnet RPC. |
| `SOLANA_RPC_SERVER` | Optional RPC used only by the leaderboard route. |
| `NEXT_PUBLIC_DEMO_ROUNDS` | Set to `1` to add one-minute rounds, for recording a demo. |
| `NEXT_PUBLIC_COINGECKO_LOGO` | Path to the official CoinGecko logo placed in `/public`. |

To record calls on devnet, switch your wallet to Devnet and get free devnet SOL from the in-app button or [faucet.solana.com](https://faucet.solana.com). A call costs a single network fee of about 0.000005 devnet SOL.

```bash
npm test          # 29 tests: rules, gacha, memos, leaderboard, CoinGecko parsing, and a full guest round in the UI
npm run build     # production build
```

### Deploy

Deploy to Vercel (or any Node host that runs Next.js): import the repo, add the environment variables above, and deploy. No database is needed.

## How the CoinGecko API is used

CoinGecko data is the core of the game: it chooses what you can call, shows you what's happening, and decides who was right.

| Endpoint | Used for |
| --- | --- |
| `/coins/markets?category=solana-ecosystem` | The coin picker: Solana ecosystem coins with price, 24h change and volume |
| `/search/trending` | Marks trending coins and lists them first |
| `/simple/price` (with `include_last_updated_at`) | Live price every 30 seconds, the start price of each call, and the close price when a round settles |
| `/coins/{id}/ohlc?days=1` | The 24-hour chart on the call screen |
| `/coins/{id}/market_chart/range` | Fallback close price: the first CoinGecko price at or after the close, when a round is revealed later |

**Settlement rule.** A round settles on CoinGecko's live price if it was updated at or after the round's close and the round is revealed within 10 minutes of closing. Otherwise it settles on the first point at or after the close from `/market_chart/range`. A move smaller than 0.01% counts as no move.

All requests go through `app/api/cg/[...path]`, a small server proxy that keeps the API key off the client, allows only the endpoints above, drops unknown query parameters, and sets CDN cache times per endpoint (15 seconds for prices, up to 5 minutes for trending) to stay well inside rate limits.

Data provided by [CoinGecko](https://www.coingecko.com), credited beside every price and chart.

## How Solana is used

- **Every call is an onchain record.** Making a call with a wallet sends one devnet transaction with a JSON memo (SPL Memo program) holding the coin, direction, conviction, CoinGecko start price and its timestamp, and the round's close time.
- **Every result is too.** Revealing the round sends a second memo with the CoinGecko close price, the outcome and the pull, pointing back to the call's signature. Both appear on Solana Explorer, linked from each round.
- **Findable without a database.** Each Oracle transaction carries a fixed public reference key (`EjsyTPnRm9QRP9dbZqfHNGdKJZAC8pNDZBget62f39Ft`) as a read-only account on a zero-lamport self-transfer, the same pattern Solana Pay uses. The leaderboard (`app/api/leaderboard`) lists Oracle transactions with `getSignaturesForAddress`, reads the memos, and counts a result only when the same wallet made the call and claimed it after the close.
- **Verifiable pulls.** A wallet player's pull is seeded by the call's transaction signature and the CoinGecko close price, so anyone can recompute it with `lib/gacha.ts`.
- **Wallets.** Solana wallet adapter, with Solflare listed first and Phantom alongside; other Wallet Standard wallets appear automatically.

Memo format (`lib/memo.ts`):

```json
{"app":"oracle-fate","v":1,"t":"call","coin":"bonk","dir":"up","cv":"sure","p":0.0000213,"pt":1796969100,"close":1796969400,"len":"5m"}
{"app":"oracle-fate","v":1,"t":"claim","call":"<call signature>","cp":0.0000221,"ct":1796969412,"out":"right","pull":"fox:epic:gold:halo"}
```

## Trust model and what's next

This hackathon build keeps the game free and simple. Points live in the browser, and the player's own wallet signs the start and close prices it read from CoinGecko. Anyone can check those prices against CoinGecko's history, but nothing on-chain enforces them yet.

Next steps after the hackathon:

- An Anchor program that holds each round and settles it from a signed price feed, so results are enforced on-chain.
- Email sign-in with an embedded wallet, so newcomers can put calls on Solana without installing a wallet.
- Long-tail coins from CoinGecko's onchain DEX data (`/onchain/networks/solana/trending_pools`), settled on pool prices.
- Real prediction-market outcomes as round sources.

## Project layout

```
app/                 Next.js app router: page, layout, styles
app/api/cg/          CoinGecko proxy (allowlisted, key stays server side)
app/api/leaderboard/ Leaderboard rebuilt from Solana memos
components/          Game screen, chart, mascot art, onboarding, pull reveal
lib/                 Rules, gacha, settlement, memo format, Solana helpers, storage
tests/               Vitest unit tests and a UI test of a full guest round
docs/demo-script.md  Three-minute demo video script
```
