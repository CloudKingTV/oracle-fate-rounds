// Per-player state in localStorage. Points are free and live only in the browser;
// the record of every call and claim made with a wallet lives on Solana.
import { STARTING_POINTS } from "./config";
import type { Mascot } from "./gacha";
import type { Call } from "./rounds";

export interface PlayerState {
  points: number;
  lastTopUpDay?: string;
  calls: Call[];
  collection: Mascot[];
}

export const GUEST = "guest";
const ONBOARDED_KEY = "oracle-fate:onboarded";

export function freshState(): PlayerState {
  return { points: STARTING_POINTS, calls: [], collection: [] };
}

const key = (profile: string) => `oracle-fate:player:${profile}`;

export function loadState(profile: string): PlayerState {
  if (typeof window === "undefined") return freshState();
  try {
    const raw = window.localStorage.getItem(key(profile));
    if (!raw) return freshState();
    const parsed = JSON.parse(raw) as PlayerState;
    if (typeof parsed.points !== "number" || !Array.isArray(parsed.calls)) return freshState();
    return { ...freshState(), ...parsed };
  } catch {
    return freshState();
  }
}

export function saveState(profile: string, state: PlayerState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key(profile), JSON.stringify(state));
}

export function isOnboarded(): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(ONBOARDED_KEY) === "1";
}

export function setOnboarded() {
  if (typeof window !== "undefined") window.localStorage.setItem(ONBOARDED_KEY, "1");
}
