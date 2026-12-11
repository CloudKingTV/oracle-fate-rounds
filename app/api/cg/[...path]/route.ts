import { NextRequest, NextResponse } from "next/server";
import { allowedPath, cleanParams, coingeckoFetch } from "@/lib/coingecko-server";

// Thin, allowlisted proxy to the CoinGecko API, so the key stays on the server.
export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const path = parts.join("/");
  const rule = allowedPath(path);
  if (!rule) return NextResponse.json({ error: "Endpoint not allowed" }, { status: 404 });

  try {
    const upstream = await coingeckoFetch(path, cleanParams(req.nextUrl.searchParams));
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": "application/json",
        "cache-control": upstream.ok
          ? `public, s-maxage=${rule.maxAge}, stale-while-revalidate=${rule.maxAge * 2}`
          : "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "CoinGecko is unreachable right now" }, { status: 502 });
  }
}
