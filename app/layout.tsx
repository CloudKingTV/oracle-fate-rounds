import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oracle Fate Rounds",
  description: "Call a Solana coin's next move with free points. A right call earns a gacha pull. Prices by CoinGecko, calls on Solana.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0d0b1a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
