import { isNotableAssetSurge } from "@/lib/pulse-radar/engine";
import type {
  MarketFilter,
  MarketType,
  PulseAnomaly,
  UnifiedAsset,
} from "@/types/market";

export type TrendingSortMode = "momentum" | "gainers" | "pullbacks";

/**
 * Typical daily 1-sigma volatility (%) per asset class so cross-market
 * momentum compares apples to apples (e.g. +4.5% in NVDA/ASELS is ~2.2σ,
 * equivalent to ~+9.5% in BTC/SOL or +2.4% in Gold).
 */
const DAILY_SIGMA_BY_MARKET: Record<MarketType, number> = {
  CRYPTO: 4.2,
  BIST: 2.4,
  NASDAQ: 1.85,
  SP500: 1.65,
  COMMODITY: 1.25,
  INDICES: 0.95,
  FX: 0.55,
};

/**
 * Computes recent Relative Volume (RVOL) boost from hourly/intraday klines.
 */
function computeRvolMultiplier(asset: UnifiedAsset): number {
  const klines = asset.klines;
  if (!klines || klines.length < 8) return 1.0;

  const prior = klines.slice(0, -1).filter((b) => b.volume > 0);
  const latest = klines[klines.length - 1];
  if (!latest || latest.volume <= 0 || prior.length < 5) return 1.0;

  const meanVol =
    prior.reduce((acc, b) => acc + b.volume, 0) / prior.length;
  if (meanVol <= 0) return 1.0;

  const rvol = latest.volume / meanVol;
  return Math.max(0.85, Math.min(2.15, 0.85 + Math.log2(Math.max(1, rvol)) * 0.45));
}

/**
 * Rewards assets trading near their 24h highs (strong sustained buying pressure)
 * and dampens faded spikes that sold off back to session lows.
 */
function computeCloseLocationFactor(asset: UnifiedAsset): number {
  const range = asset.high24h - asset.low24h;
  if (range <= 0 || asset.price <= 0) return 1.0;
  const pos = Math.max(0, Math.min(1, (asset.price - asset.low24h) / range));
  return 0.65 + 0.55 * pos; // [0.65 .. 1.20]
}

/**
 * Institutional liquidity confidence factor so deep-liquidity assets and
 * genuine high-volume breakouts outrank thin micro-cap noise.
 */
function computeLiquidityWeight(asset: UnifiedAsset): number {
  if (asset.marketCapUsd && asset.marketCapUsd > 0) {
    // Log10($1B)=9 -> ~1.0, Log10($1T)=12 -> ~1.22
    return Math.max(
      0.82,
      Math.min(1.28, Math.log10(Math.max(1e8, asset.marketCapUsd)) / 9.8)
    );
  }
  if (asset.volume24h > 0) {
    return Math.max(
      0.78,
      Math.min(1.2, Math.log10(Math.max(1e5, asset.volume24h)) / 8.2)
    );
  }
  return 0.9;
}

/**
 * Composite Multi-Factor Momentum Score:
 * Combines volatility-normalized return (Z-score), intraday close-near-high
 * conviction, kline relative volume (RVOL), liquidity depth, and Pulse Radar signals.
 */
export function computeMomentumScore(
  asset: UnifiedAsset,
  anomaly?: PulseAnomaly
): number {
  const sigma = DAILY_SIGMA_BY_MARKET[asset.market] ?? 2.0;
  const zReturn = asset.change24h / sigma;

  const rvolMult = computeRvolMultiplier(asset);
  const clvMult = computeCloseLocationFactor(asset);
  const liqMult = computeLiquidityWeight(asset);
  const surgeMult = isNotableAssetSurge(asset) ? 1.18 : 1.0;
  const radarMult =
    anomaly && anomaly.direction === "bullish" ? 1.22 : 1.0;

  if (zReturn <= 0) {
    // Negative movers receive negative scores so positive breakouts always lead
    return zReturn / Math.max(0.5, liqMult);
  }

  return zReturn * rvolMult * clvMult * liqMult * surgeMult * radarMult;
}

export function rankTrendingAssets(
  allAssets: readonly UnifiedAsset[],
  marketFilter: MarketFilter,
  mode: TrendingSortMode,
  anomalyByAssetId: ReadonlyMap<string, PulseAnomaly>,
  limit = 5
): UnifiedAsset[] {
  const pool = allAssets.filter((a) => {
    if (a.price <= 0) return false;
    // Exclude volatility gauges (e.g. VIX) from "All" momentum unless Indices tab is active
    if (marketFilter === "ALL") {
      return a.market !== "FX" && a.id !== "INDICES:VIX";
    }
    if (
      marketFilter === "NASDAQ" ||
      marketFilter === "SP500" ||
      marketFilter === "BIST"
    ) {
      return (
        !a.isIndex &&
        (a.market === marketFilter ||
          (a.categories?.includes(marketFilter) ?? false))
      );
    }
    return (
      a.market === marketFilter ||
      (a.categories?.includes(marketFilter) ?? false)
    );
  });

  // Deduplicate by symbol if any dual-listed asset exists
  const uniqueById = Array.from(new Map(pool.map((a) => [a.id, a])).values());

  if (mode === "gainers") {
    return uniqueById
      .sort((a, b) => b.change24h - a.change24h)
      .slice(0, limit);
  }

  if (mode === "pullbacks") {
    return uniqueById
      .sort((a, b) => a.change24h - b.change24h)
      .slice(0, limit);
  }

  // Momentum mode ("🔥"):
  // Rank by composite volatility-normalized RVOL + CLV + Liquidity score,
  // and diversify in "ALL" mode (at most 3 from a single asset class so global
  // momentum showcases cross-market strength cleanly).
  const scored = uniqueById
    .map((asset) => ({
      asset,
      score: computeMomentumScore(asset, anomalyByAssetId.get(asset.id)),
    }))
    .sort((a, b) => b.score - a.score);

  if (marketFilter !== "ALL") {
    return scored.slice(0, limit).map((s) => s.asset);
  }

  const picked: UnifiedAsset[] = [];
  const countByMarket = new Map<MarketType, number>();

  for (const entry of scored) {
    if (picked.length >= limit) break;
    if (entry.asset.change24h <= 0 && picked.length >= 3) break;
    const mktCount = countByMarket.get(entry.asset.market) ?? 0;
    if (mktCount >= 3) continue;
    picked.push(entry.asset);
    countByMarket.set(entry.asset.market, mktCount + 1);
  }

  // Fallback fill if whole market is deeply red
  if (picked.length < limit) {
    const pickedIds = new Set(picked.map((p) => p.id));
    for (const entry of scored) {
      if (picked.length >= limit) break;
      if (!pickedIds.has(entry.asset.id)) {
        picked.push(entry.asset);
      }
    }
  }

  return picked;
}
