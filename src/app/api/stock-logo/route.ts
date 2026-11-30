import { NextRequest, NextResponse } from "next/server";
import { globalMarketCache } from "@/lib/cache/swr-cache";

interface TvScanResponse {
  data?: Array<{
    s?: string;
    d?: Array<string | null>;
  }>;
}

const ENDPOINTS = {
  bist: "https://scanner.tradingview.com/turkey/scan",
  us: "https://scanner.tradingview.com/america/scan",
} as const;

const LOGO_PREFIXES = {
  bist: ["BIST"],
  us: ["NASDAQ", "NYSE", "AMEX"],
} as const;

async function resolveTradingViewLogoId(
  market: "bist" | "us",
  ticker: string
): Promise<string> {
  const normalized = ticker.replace(/-/g, ".").toUpperCase();
  const tickers = LOGO_PREFIXES[market].map((p) => `${p}:${normalized}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(ENDPOINTS[market], {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      body: JSON.stringify({
        symbols: { tickers, query: { types: [] } },
        columns: ["logoid"],
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) return "";
    const json = (await res.json()) as TvScanResponse;
    for (const row of json.data ?? []) {
      const id = row.d?.[0];
      if (typeof id === "string" && id.length > 0) {
        return id;
      }
    }
    return "";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("symbol") ?? "").trim().toUpperCase();
  if (!raw || raw.length > 24) {
    return new NextResponse(null, { status: 400 });
  }

  const isBist = raw.endsWith(".IS");
  const market: "bist" | "us" = isBist ? "bist" : "us";
  const cleanTicker = raw.replace(/\.IS$/, "");

  const logoid = await globalMarketCache.getOrFetch(
    `tvlogo:${market}:${cleanTicker}`,
    24 * 60 * 60_000,
    24 * 60 * 60_000,
    () => resolveTradingViewLogoId(market, cleanTicker)
  );

  if (!logoid) {
    return new NextResponse(null, {
      status: 404,
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  return NextResponse.redirect(
    `https://s3-symbol-logo.tradingview.com/${logoid}.svg`,
    {
      status: 302,
      headers: {
        "Cache-Control": "public, max-age=86400",
      },
    }
  );
}
