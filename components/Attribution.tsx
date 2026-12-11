// CoinGecko attribution, shown beside every price and chart, as the CoinGecko attribution guide asks.
// Put the official logo from brand.coingecko.com in /public and set NEXT_PUBLIC_COINGECKO_LOGO
// to its path (for example /coingecko-logo.svg) to show it next to the text.
const LOGO = process.env.NEXT_PUBLIC_COINGECKO_LOGO;

export function Attribution({ compact = false }: { compact?: boolean }) {
  return (
    <a className={`attribution${compact ? " compact" : ""}`} href="https://www.coingecko.com" target="_blank" rel="noreferrer">
      {LOGO && <img src={LOGO} alt="CoinGecko" height={16} />}
      <span>Data provided by CoinGecko</span>
    </a>
  );
}
