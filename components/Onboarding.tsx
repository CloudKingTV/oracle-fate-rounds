"use client";
import { useState } from "react";
import { MascotArt } from "./MascotArt";

const STEPS = [
  {
    title: "Pick a coin",
    body: "Choose any Solana coin from the list. Prices and charts are live from CoinGecko.",
    art: { species: "fox" as const, palette: "ember", charm: "scarf", rarity: "common" as const },
  },
  {
    title: "Call it: up or down?",
    body: "Say where the price will be when the round ends, and how sure you are. You play with free points, never real money.",
    art: { species: "cat" as const, palette: "dusk", charm: "orb", rarity: "rare" as const },
  },
  {
    title: "Right call, free pull",
    body: "When the round ends, CoinGecko's price decides it. A right call doubles your points and earns a pull for a fox or cat oracle. The surer you were, the rarer it can be.",
    art: { species: "fox" as const, palette: "gold", charm: "crown", rarity: "legendary" as const },
  },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="onb-title">
      <div className="modal onboarding">
        <div className="onb-art">
          <MascotArt {...step.art} size={132} />
        </div>
        <p className="onb-step">
          Step {i + 1} of {STEPS.length}
        </p>
        <h2 id="onb-title">{step.title}</h2>
        <p>{step.body}</p>
        <div className="row gap">
          <button className="btn ghost" onClick={onDone}>
            Skip
          </button>
          <button className="btn primary" onClick={() => (last ? onDone() : setI(i + 1))}>
            {last ? "Start playing" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
