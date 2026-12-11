// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import React from "react";

// Wallet hooks: a guest with no wallet connected.
vi.mock("@solana/wallet-adapter-react", () => ({
  useConnection: () => ({ connection: {} }),
  useWallet: () => ({ publicKey: null, connected: false, sendTransaction: vi.fn() }),
}));
vi.mock("@solana/wallet-adapter-react-ui", () => ({ WalletMultiButton: () => <button>Select Wallet</button> }));

import Game from "@/components/Game";

let price = 0.0000213;
const now = () => Math.floor(Date.now() / 1000);

function mockFetch(url: string) {
  const u = new URL(url, "http://localhost");
  const p = u.pathname;
  let body: unknown = {};
  if (p.endsWith("coins/markets"))
    body = [
      { id: "solana", symbol: "sol", name: "Solana", image: null, current_price: 151.2, price_change_percentage_24h: 2.1, total_volume: 1, market_cap: 1 },
      { id: "bonk", symbol: "bonk", name: "Bonk", image: null, current_price: price, price_change_percentage_24h: -4.2, total_volume: 1, market_cap: 1 },
    ];
  else if (p.endsWith("search/trending")) body = { coins: [{ item: { id: "bonk" } }] };
  else if (p.endsWith("simple/price")) body = { [u.searchParams.get("ids")!]: { usd: price, last_updated_at: now() } };
  else if (p.endsWith("ohlc")) body = Array.from({ length: 10 }, (_, i) => [(now() - (10 - i) * 1800) * 1000, price, price, price, price]);
  else if (p.endsWith("market_chart/range")) body = { prices: [[now() * 1000, price]] };
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("oracle-fate:onboarded", "1");
  vi.stubGlobal("fetch", vi.fn((u: string) => mockFetch(u)));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Game as a guest", () => {
  it("loads coins, makes a call and holds the stake", async () => {
    render(<Game />);
    const items = await screen.findAllByText("BONK");
    fireEvent.click(items.map((el) => el.closest("button.token")).find(Boolean)!);
    await screen.findByRole("heading", { name: /Bonk/ });
    expect(screen.getAllByText("Data provided by CoinGecko").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Higher" }));
    fireEvent.click(screen.getByRole("button", { name: /Call higher with 150 points/ }));
    await screen.findByText(/Called BONK up/);
    expect(screen.getByText("850")).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem("oracle-fate:player:guest")!);
    expect(saved.calls[0]).toMatchObject({ coinId: "bonk", direction: "up", stake: 150 });
  });

  it("reveals a finished round, pays out and shows a pull", async () => {
    const t = now();
    localStorage.setItem(
      "oracle-fate:player:guest",
      JSON.stringify({
        points: 850,
        collection: [],
        calls: [
          { id: "guest-1", coinId: "bonk", symbol: "BONK", name: "Bonk", direction: "up", conviction: "sure", stake: 150, startPrice: price, startAt: t - 400, closeAt: t - 60, roundLength: "5m" },
        ],
      }),
    );
    price = price * 1.05; // went up: the call was right
    render(<Game />);
    fireEvent.click(await screen.findByRole("tab", { name: /My rounds/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Reveal result" }));
    await screen.findByText("The oracle is choosing…");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1000));
    });
    await screen.findByText("Added to your collection.");
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem("oracle-fate:player:guest")!);
      expect(saved.points).toBe(1150);
      expect(saved.collection).toHaveLength(1);
      expect(saved.calls[0].settlement.outcome).toBe("right");
    });
  });
});
