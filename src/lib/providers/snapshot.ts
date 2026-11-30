import {
  CATALOG_ASSETS,
  CATALOG_BY_ID,
  resolveAssetSeed,
  type CatalogAssetSeed,
} from "@/lib/catalog/default-assets";
import { fetchUnifiedCryptoAssets } from "@/lib/providers/binance";
import { fetchCryptoGlobalStats } from "@/lib/providers/crypto-stats";
import { fetchEquityMarketCapsUsd } from "@/lib/providers/marketcap";
import {
  fetchUsdTryRate,
  fetchYahooAssetsBatch,
} from "@/lib/providers/yahoo";
import { scanMarketAnomalies } from "@/lib/pulse-radar/engine";
import { buildExchangeSessionEvents } from "@/lib/pulse-radar/sessions";
import type { MarketSnapshotResponse, UnifiedAsset } from "@/types/market";

export async function buildUnifiedMarketSnapshot(
  extraIds: readonly string[] = []
): Promise<MarketSnapshotResponse & { trendingPool: readonly UnifiedAsset[] }> {
  const seedMap = new Map<string, CatalogAssetSeed>();
  for (const item of CATALOG_ASSETS) {
    seedMap.set(item.id, item);
  }
  for (const rawId of extraIds) {
    const clean = rawId.trim();
    if (!clean || seedMap.has(clean)) continue;
    seedMap.set(clean, resolveAssetSeed(clean));
  }

  const allSeeds = Array.from(seedMap.values());
  const cryptoSeeds = allSeeds.filter((s) => s.market === "CRYPTO");
  const yahooSeeds = allSeeds.filter((s) => s.market !== "CRYPTO");

  const [cryptoRes, yahooAssets, fxUsdTry] = await Promise.all([
    fetchUnifiedCryptoAssets(cryptoSeeds).catch(() => ({
      assets: [] as UnifiedAsset[],
      trendingExtras: [] as UnifiedAsset[],
    })),
    fetchYahooAssetsBatch(yahooSeeds).catch(() => [] as UnifiedAsset[]),
    fetchUsdTryRate().catch(() => 50.8),
  ]);

  const usSymbols = yahooSeeds
    .filter((s) => s.market === "NASDAQ" || s.market === "SP500")
    .map((s) => s.providerSymbol);
  const bistSymbols = yahooSeeds
    .filter((s) => s.market === "BIST")
    .map((s) => s.providerSymbol);

  const [equityMcaps, cryptoStats] = await Promise.all([
    fetchEquityMarketCapsUsd(usSymbols, bistSymbols, fxUsdTry).catch(
      () => new Map<string, number>()
    ),
    fetchCryptoGlobalStats(cryptoRes.assets),
  ]);

  const enrichAsset = (asset: UnifiedAsset): UnifiedAsset => {
    const seed = CATALOG_BY_ID.get(asset.id);
    let marketCapUsd = asset.marketCapUsd;
    if (asset.market === "CRYPTO" && seed?.circulatingSupply) {
      marketCapUsd = asset.price * seed.circulatingSupply;
    } else if (
      asset.market === "NASDAQ" ||
      asset.market === "SP500" ||
      asset.market === "BIST"
    ) {
      marketCapUsd =
        equityMcaps.get(asset.providerSymbol.toUpperCase()) ??
        equityMcaps.get(asset.symbol.toUpperCase());
    }

    return {
      ...asset,
      tvSymbol: seed?.tvSymbol ?? asset.tvSymbol,
      categories: seed?.categories,
      marketCapUsd,
    };
  };

  const combinedAssets = [...cryptoRes.assets, ...yahooAssets].map(enrichAsset);
  const trendingExtras = cryptoRes.trendingExtras.map(enrichAsset);
  const allWithTrending = [...combinedAssets, ...trendingExtras];

  const uniqueMap = new Map<string, UnifiedAsset>();
  for (const asset of allWithTrending) {
    uniqueMap.set(asset.id, asset);
  }
  const uniqueAssets = Array.from(uniqueMap.values());

  const anomalies = scanMarketAnomalies(uniqueAssets);
  const sessionEvents = buildExchangeSessionEvents(new Date(), "en");

  return {
    assets: uniqueAssets,
    trendingPool: [...combinedAssets, ...trendingExtras],
    fxUsdTry,
    cryptoStats,
    anomalies,
    sessionEvents,
    generatedAt: Date.now(),
  };
}
