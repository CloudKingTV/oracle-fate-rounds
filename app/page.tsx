"use client";
import dynamic from "next/dynamic";
import { Providers } from "@/components/Providers";

// The game reads localStorage and wallets, so it renders in the browser only.
const Game = dynamic(() => import("@/components/Game"), { ssr: false, loading: () => <div className="boot">Waking the oracle…</div> });

export default function Page() {
  return (
    <Providers>
      <Game />
    </Providers>
  );
}
