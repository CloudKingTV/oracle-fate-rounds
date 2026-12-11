// Gacha pulls: fox and cat oracles at four rarities.
// A pull is seeded by the onchain call signature plus the close price,
// so anyone can recompute it. Guests get a random seed.

export type Rarity = "common" | "rare" | "epic" | "legendary";
export type Species = "fox" | "cat";

export interface Mascot {
  id: string;
  species: Species;
  rarity: Rarity;
  palette: string;
  charm: string;
  name: string;
  seed: string;
  pulledAt: number;
  fromCallId: string;
}

export const RARITY_ORDER: Rarity[] = ["common", "rare", "epic", "legendary"];

/** Base odds in percent. */
export const BASE_ODDS: Record<Rarity, number> = { common: 62, rare: 25, epic: 10, legendary: 3 };

export const PALETTES: Record<string, { fur: string; belly: string; accent: string; label: string }> = {
  ember: { fur: "#e8743b", belly: "#fde7d4", accent: "#7a2e12", label: "Ember" },
  frost: { fur: "#9cc7e8", belly: "#f1f8ff", accent: "#2d5a7a", label: "Frost" },
  dusk: { fur: "#8a6bd1", belly: "#efe6ff", accent: "#3b2470", label: "Dusk" },
  moss: { fur: "#6fae6a", belly: "#ecf8e8", accent: "#2f5a2c", label: "Moss" },
  ink: { fur: "#3a3f4b", belly: "#c9ced8", accent: "#11141a", label: "Ink" },
  gold: { fur: "#e6b93d", belly: "#fff6d6", accent: "#7a5a0e", label: "Gilded" },
  solar: { fur: "#14f195", belly: "#e3fff2", accent: "#9945ff", label: "Solar" },
};

/** Charms unlock by rarity: a rarer pull can roll any charm at or below its tier. */
export const CHARMS: { id: string; label: string; minRarity: Rarity }[] = [
  { id: "none", label: "Plain", minRarity: "common" },
  { id: "scarf", label: "Scarf", minRarity: "common" },
  { id: "orb", label: "Seer's Orb", minRarity: "rare" },
  { id: "hood", label: "Star Hood", minRarity: "rare" },
  { id: "halo", label: "Halo", minRarity: "epic" },
  { id: "crown", label: "Oracle Crown", minRarity: "legendary" },
];

const PALETTES_BY_RARITY: Record<Rarity, string[]> = {
  common: ["ember", "frost", "moss", "ink"],
  rare: ["ember", "frost", "moss", "ink", "dusk"],
  epic: ["dusk", "gold", "frost"],
  legendary: ["gold", "solar"],
};

/**
 * Higher conviction and a longer streak tilt the odds toward rarer pulls.
 * Each step moves points out of common; the total always stays 100.
 */
export function oddsFor(convictionIndex: number, streak: number): Record<Rarity, number> {
  const boost = Math.min(convictionIndex * 4 + Math.min(streak, 5) * 2, 22);
  const odds = { ...BASE_ODDS };
  odds.common -= boost;
  odds.rare += boost * 0.5;
  odds.epic += boost * 0.35;
  odds.legendary += boost * 0.15;
  return odds;
}

/** FNV-1a 32-bit hash, then a small PRNG. Deterministic in every JS runtime. */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollRarity(rand: number, odds: Record<Rarity, number>): Rarity {
  let roll = rand * 100;
  for (const r of [...RARITY_ORDER].reverse()) {
    if (roll < odds[r]) return r;
    roll -= odds[r];
  }
  return "common";
}

export function pull(args: {
  seed: string;
  convictionIndex: number;
  streak: number;
  fromCallId: string;
  now: number;
}): Mascot {
  const rng = mulberry32(hashSeed(args.seed));
  const odds = oddsFor(args.convictionIndex, args.streak);
  const rarity = rollRarity(rng(), odds);
  const species: Species = rng() < 0.5 ? "fox" : "cat";
  const palettes = PALETTES_BY_RARITY[rarity];
  const palette = palettes[Math.floor(rng() * palettes.length)];
  const tier = RARITY_ORDER.indexOf(rarity);
  const charms = CHARMS.filter((c) => RARITY_ORDER.indexOf(c.minRarity) <= tier);
  // Rarer pulls favour the newest charm they unlocked.
  const charm = rng() < 0.5 ? charms[charms.length - 1] : charms[Math.floor(rng() * charms.length)];
  const name = `${PALETTES[palette].label} ${species === "fox" ? "Fox" : "Cat"}${charm.id === "none" ? "" : ` with ${charm.label}`}`;
  return {
    id: `${args.fromCallId}:${hashSeed(args.seed).toString(16)}`,
    species,
    rarity,
    palette,
    charm: charm.id,
    name,
    seed: args.seed,
    pulledAt: args.now,
    fromCallId: args.fromCallId,
  };
}

/** Seed for an onchain call: anyone with the signature and the close price can recompute the pull. */
export function pullSeed(callSignature: string, closePrice: number): string {
  return `${callSignature}:${closePrice}`;
}
