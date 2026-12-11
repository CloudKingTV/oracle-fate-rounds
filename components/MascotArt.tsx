import { PALETTES, Rarity, Species } from "@/lib/gacha";

const FRAME: Record<Rarity, [string, string]> = {
  common: ["#2a3142", "#1b2030"],
  rare: ["#1f4f8f", "#132a4d"],
  epic: ["#5b2aa6", "#2a1450"],
  legendary: ["#c98a12", "#5a3a05"],
};

export function MascotArt({
  species,
  palette,
  charm,
  rarity,
  size = 120,
}: {
  species: Species;
  palette: string;
  charm: string;
  rarity: Rarity;
  size?: number;
}) {
  const p = PALETTES[palette] ?? PALETTES.ember;
  const [f1, f2] = FRAME[rarity];
  const gid = `g-${species}-${palette}-${charm}-${rarity}`;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${rarity} ${species}`}>
      <defs>
        <radialGradient id={gid} cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor={f1} />
          <stop offset="100%" stopColor={f2} />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="116" height="116" rx="18" fill={`url(#${gid})`} />
      {rarity === "legendary" &&
        [
          [18, 20],
          [100, 26],
          [96, 96],
          [22, 92],
        ].map(([x, y], i) => <path key={i} d={`M${x} ${y - 5}L${x + 1.5} ${y - 1.5}L${x + 5} ${y}L${x + 1.5} ${y + 1.5}L${x} ${y + 5}L${x - 1.5} ${y + 1.5}L${x - 5} ${y}L${x - 1.5} ${y - 1.5}Z`} fill="#fff4c2" />)}

      {charm === "halo" && <ellipse cx="60" cy="18" rx="22" ry="5" fill="none" stroke="#fff6b0" strokeWidth="3" />}
      {charm === "hood" && (
        <path d="M22 70 C22 22 98 22 98 70 L90 70 C90 36 30 36 30 70 Z" fill="#23205a" stroke="#4b45b8" strokeWidth="2" />
      )}

      {species === "fox" ? (
        <g>
          <path d="M30 52 L36 18 L54 42 Z" fill={p.fur} stroke={p.accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M90 52 L84 18 L66 42 Z" fill={p.fur} stroke={p.accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M36 44 L38 28 L48 41 Z" fill={p.belly} />
          <path d="M84 44 L82 28 L72 41 Z" fill={p.belly} />
          <path d="M26 58 C26 40 94 40 94 58 C94 74 80 92 60 98 C40 92 26 74 26 58 Z" fill={p.fur} stroke={p.accent} strokeWidth="2" />
          <path d="M40 70 C46 80 54 88 60 96 C66 88 74 80 80 70 C72 74 66 76 60 76 C54 76 48 74 40 70 Z" fill={p.belly} />
        </g>
      ) : (
        <g>
          <path d="M30 56 L32 24 L54 44 Z" fill={p.fur} stroke={p.accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M90 56 L88 24 L66 44 Z" fill={p.fur} stroke={p.accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M35 47 L36 32 L47 43 Z" fill={p.belly} />
          <path d="M85 47 L84 32 L73 43 Z" fill={p.belly} />
          <ellipse cx="60" cy="66" rx="34" ry="30" fill={p.fur} stroke={p.accent} strokeWidth="2" />
          <ellipse cx="60" cy="78" rx="16" ry="11" fill={p.belly} />
          <g stroke={p.accent} strokeWidth="1.5" strokeLinecap="round">
            <path d="M44 76 L28 72" />
            <path d="M44 80 L28 82" />
            <path d="M76 76 L92 72" />
            <path d="M76 80 L92 82" />
          </g>
        </g>
      )}

      {/* Eyes and nose */}
      <ellipse cx="47" cy="64" rx="5" ry="6" fill="#151821" />
      <ellipse cx="73" cy="64" rx="5" ry="6" fill="#151821" />
      <circle cx="48.5" cy="62" r="1.8" fill="#fff" />
      <circle cx="74.5" cy="62" r="1.8" fill="#fff" />
      <path d="M56 75 L64 75 L60 80 Z" fill="#2b1d1d" />

      {charm === "scarf" && (
        <path d="M34 92 C48 100 72 100 86 92 L86 100 C72 108 48 108 34 100 Z" fill={p.accent} />
      )}
      {charm === "orb" && (
        <g>
          <circle cx="92" cy="92" r="11" fill="#7fe0ff" opacity="0.35" />
          <circle cx="92" cy="92" r="7" fill="#b9f1ff" stroke="#3aa8d8" strokeWidth="1.5" />
        </g>
      )}
      {charm === "crown" && (
        <path d="M42 34 L46 18 L54 28 L60 14 L66 28 L74 18 L78 34 Z" fill="#ffd34d" stroke="#8a6200" strokeWidth="1.5" />
      )}
    </svg>
  );
}
