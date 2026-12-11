import type { Candle } from "@/lib/coingecko";
import { fmtPrice } from "@/lib/format";

export function PriceChart({ candles, markPrice, height = 180 }: { candles: Candle[]; markPrice?: number; height?: number }) {
  if (candles.length < 2) return <div className="chart-empty" style={{ height }}>Loading chart…</div>;
  const W = 600;
  const H = height;
  const pad = 8;
  const closes = candles.map((c) => c.c);
  const lo = Math.min(...candles.map((c) => c.l), markPrice ?? Infinity);
  const hi = Math.max(...candles.map((c) => c.h), markPrice ?? -Infinity);
  const span = hi - lo || hi * 0.01 || 1;
  const x = (i: number) => pad + (i / (closes.length - 1)) * (W - pad * 2);
  const y = (v: number) => pad + (1 - (v - lo) / span) * (H - pad * 2);
  const line = closes.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const up = closes[closes.length - 1] >= closes[0];
  const stroke = up ? "var(--up)" : "var(--down)";
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height }} aria-label="24 hour price chart">
        <path d={`${line} L${x(closes.length - 1)} ${H} L${x(0)} ${H} Z`} fill={stroke} opacity="0.12" />
        <path d={line} fill="none" stroke={stroke} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        {markPrice !== undefined && (
          <line x1={0} x2={W} y1={y(markPrice)} y2={y(markPrice)} stroke="var(--gold)" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <figcaption>
        <span>24h low {fmtPrice(lo)}</span>
        <span>24h high {fmtPrice(hi)}</span>
      </figcaption>
    </figure>
  );
}
