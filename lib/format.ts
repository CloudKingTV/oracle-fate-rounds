export function fmtPrice(p: number): string {
  if (!Number.isFinite(p)) return "–";
  if (p >= 1000) return `$${p.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (p >= 1) return `$${p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  // Small prices keep four significant digits, e.g. $0.00002134
  return `$${Number(p.toPrecision(4)).toLocaleString("en-US", { maximumSignificantDigits: 4, maximumFractionDigits: 12 })}`;
}

export function fmtPct(p: number | null | undefined): string {
  if (p === null || p === undefined || !Number.isFinite(p)) return "–";
  return `${p > 0 ? "+" : ""}${p.toFixed(2)}%`;
}

export function fmtCountdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function shortTime(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function fmtPoints(n: number): string {
  return n.toLocaleString("en-US");
}
