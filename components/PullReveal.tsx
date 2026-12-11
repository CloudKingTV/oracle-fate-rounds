"use client";
import { useEffect, useState } from "react";
import type { Mascot } from "@/lib/gacha";
import { MascotArt } from "./MascotArt";

const LABEL = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };

export function PullReveal({ mascot, onClose }: { mascot: Mascot; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Your pull">
      <div className={`modal pull ${open ? "open" : ""} rarity-${mascot.rarity}`}>
        {!open ? (
          <div className="orb-charge" aria-label="Pulling">
            <div className="orb" />
            <p>The oracle is choosing…</p>
          </div>
        ) : (
          <>
            <p className={`rarity-tag ${mascot.rarity}`}>{LABEL[mascot.rarity]}</p>
            <div className="pull-art">
              <MascotArt species={mascot.species} palette={mascot.palette} charm={mascot.charm} rarity={mascot.rarity} size={180} />
            </div>
            <h2>{mascot.name}</h2>
            <p className="muted">Added to your collection.</p>
            <button className="btn primary" onClick={onClose}>
              Nice
            </button>
          </>
        )}
      </div>
    </div>
  );
}
