import { NextRequest, NextResponse } from "next/server";
import { CATALOG_ASSETS, type CatalogAssetSeed } from "@/lib/catalog/default-assets";
import { searchBinanceAssets } from "@/lib/providers/binance";
import { searchYahooAssets } from "@/lib/providers/yahoo";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const marketFilter = (req.nextUrl.searchParams.get("market") ?? "ALL")
    .trim()
    .toUpperCase();

  const matchesMarket = (a: CatalogAssetSeed) =>
    marketFilter === "ALL" ||
    a.market === marketFilter ||
    (a.categories?.includes(marketFilter as never) ?? false);

  if (!q) {
    const defaults = CATALOG_ASSETS.filter(matchesMarket).slice(0, 20);
    return NextResponse.json({ results: defaults });
  }

  const lower = q.toLowerCase();
  const localMatches = CATALOG_ASSETS.filter(
    (a) =>
      matchesMarket(a) &&
      (a.symbol.toLowerCase().includes(lower) ||
        a.name.toLowerCase().includes(lower))
  );

  const [binanceMatches, yahooMatches] = await Promise.all([
    marketFilter === "ALL" || marketFilter === "CRYPTO"
      ? searchBinanceAssets(q).catch(() => [] as CatalogAssetSeed[])
      : Promise.resolve([] as CatalogAssetSeed[]),
    marketFilter !== "CRYPTO"
      ? searchYahooAssets(q).catch(() => [] as CatalogAssetSeed[])
      : Promise.resolve([] as CatalogAssetSeed[]),
  ]);

  const merged = new Map<string, CatalogAssetSeed>();
  for (const item of [...localMatches, ...binanceMatches, ...yahooMatches]) {
    if (!matchesMarket(item)) continue;
    if (!merged.has(item.id)) {
      merged.set(item.id, item);
    }
  }

  return NextResponse.json({
    results: Array.from(merged.values()).slice(0, 16),
  });
}
