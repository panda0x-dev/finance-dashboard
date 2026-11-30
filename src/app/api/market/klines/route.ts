import { NextRequest, NextResponse } from "next/server";
import { resolveAssetSeed } from "@/lib/catalog/default-assets";
import { fetchBinanceKlines } from "@/lib/providers/binance";
import { fetchYahooKlines } from "@/lib/providers/yahoo";
import type { KlineBar } from "@/types/market";

export const dynamic = "force-dynamic";

const ALLOWED_TF = new Set(["5m", "15m", "1h", "4h", "1d", "1w"]);

function sanitizeSortedBars(bars: readonly KlineBar[]): KlineBar[] {
  const byTime = new Map<number, KlineBar>();
  for (const b of bars) {
    if (
      Number.isFinite(b.time) &&
      Number.isFinite(b.open) &&
      Number.isFinite(b.high) &&
      Number.isFinite(b.low) &&
      Number.isFinite(b.close) &&
      b.close > 0
    ) {
      byTime.set(b.time, b);
    }
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

export async function GET(req: NextRequest) {
  const id = (req.nextUrl.searchParams.get("id") ?? "").trim();
  const rawTf = (req.nextUrl.searchParams.get("tf") ?? "1h").trim();
  const tf = ALLOWED_TF.has(rawTf) ? rawTf : "1h";

  if (!id) {
    return NextResponse.json({ bars: [] }, { status: 400 });
  }

  try {
    const seed = resolveAssetSeed(id);
    const bars =
      seed.market === "CRYPTO"
        ? await fetchBinanceKlines(seed.providerSymbol, tf, 180)
        : await fetchYahooKlines(seed.providerSymbol, tf);

    return NextResponse.json({
      id: seed.id,
      tf,
      bars: sanitizeSortedBars(bars),
    });
  } catch {
    return NextResponse.json({ id, tf, bars: [] });
  }
}
