import { getMarketSessionInfo } from "@/lib/pulse-radar/sessions";
import type {
  KlineBar,
  LocaleCode,
  MarketType,
  PulseAnomaly,
  PulseConfluenceFactor,
  PulseQuantMetrics,
  SignalTier,
  UnifiedAsset,
} from "@/types/market";

interface AssetVolatilityProfile {
  readonly dailySigma: number;
  readonly minRvolZ: number;
  readonly minRvolMultiple: number;
  readonly minAbsChangeForVolume: number;
  readonly minBreakoutMultiple: number;
  readonly minAbsChangeForBreakout: number;
  readonly minDivergenceChange: number;
  readonly minDivergenceSpread: number;
  readonly minIgnitionPct: number;
  readonly minRangePct: number;
  readonly minRangeChange: number;
  readonly rocketSurgePct: number;
}

const PROFILES: Record<MarketType, AssetVolatilityProfile> = {
  CRYPTO: {
    dailySigma: 3.8,
    minRvolZ: 3.0,
    minRvolMultiple: 2.6,
    minAbsChangeForVolume: 3.5,
    minBreakoutMultiple: 2.4,
    minAbsChangeForBreakout: 4.5,
    minDivergenceChange: 6.5,
    minDivergenceSpread: 7.0,
    minIgnitionPct: 3.2,
    minRangePct: 5.5,
    minRangeChange: 4.2,
    rocketSurgePct: 7.5,
  },
  NASDAQ: {
    dailySigma: 1.85,
    minRvolZ: 2.8,
    minRvolMultiple: 2.3,
    minAbsChangeForVolume: 2.2,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 3.0,
    minDivergenceChange: 3.8,
    minDivergenceSpread: 3.5,
    minIgnitionPct: 1.8,
    minRangePct: 3.0,
    minRangeChange: 2.4,
    rocketSurgePct: 3.5,
  },
  SP500: {
    dailySigma: 1.45,
    minRvolZ: 2.8,
    minRvolMultiple: 2.2,
    minAbsChangeForVolume: 1.9,
    minBreakoutMultiple: 2.1,
    minAbsChangeForBreakout: 2.6,
    minDivergenceChange: 3.2,
    minDivergenceSpread: 3.0,
    minIgnitionPct: 1.5,
    minRangePct: 2.5,
    minRangeChange: 2.0,
    rocketSurgePct: 3.0,
  },
  BIST: {
    dailySigma: 2.3,
    minRvolZ: 2.8,
    minRvolMultiple: 2.4,
    minAbsChangeForVolume: 2.8,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 3.5,
    minDivergenceChange: 4.0,
    minDivergenceSpread: 3.6,
    minIgnitionPct: 2.2,
    minRangePct: 3.5,
    minRangeChange: 2.8,
    rocketSurgePct: 4.0,
  },
  INDICES: {
    dailySigma: 1.0,
    minRvolZ: 3.0,
    minRvolMultiple: 2.4,
    minAbsChangeForVolume: 1.6,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 1.8,
    minDivergenceChange: 2.2,
    minDivergenceSpread: 2.0,
    minIgnitionPct: 1.1,
    minRangePct: 1.8,
    minRangeChange: 1.4,
    rocketSurgePct: 1.8,
  },
  COMMODITY: {
    dailySigma: 1.25,
    minRvolZ: 2.8,
    minRvolMultiple: 2.2,
    minAbsChangeForVolume: 1.3,
    minBreakoutMultiple: 2.1,
    minAbsChangeForBreakout: 1.7,
    minDivergenceChange: 2.0,
    minDivergenceSpread: 1.8,
    minIgnitionPct: 1.1,
    minRangePct: 2.0,
    minRangeChange: 1.5,
    rocketSurgePct: 1.8,
  },
  FX: {
    dailySigma: 0.65,
    minRvolZ: 3.0,
    minRvolMultiple: 2.4,
    minAbsChangeForVolume: 1.1,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 1.3,
    minDivergenceChange: 1.6,
    minDivergenceSpread: 1.4,
    minIgnitionPct: 0.7,
    minRangePct: 1.1,
    minRangeChange: 0.85,
    rocketSurgePct: 1.2,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function isNotableAssetSurge(asset: UnifiedAsset): boolean {
  if (asset.isIndex) {
    return asset.change24h >= 1.8;
  }
  const profile = PROFILES[asset.market];
  return asset.change24h >= profile.rocketSurgePct;
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function sampleStdDev(values: readonly number[], avg: number): number {
  if (values.length < 2) return 0;
  let sq = 0;
  for (const v of values) {
    const diff = v - avg;
    sq += diff * diff;
  }
  return Math.sqrt(sq / (values.length - 1));
}

function computeTrueRanges(klines: readonly KlineBar[]): number[] {
  const trs: number[] = [];
  for (let i = 1; i < klines.length; i++) {
    const cur = klines[i]!;
    const prev = klines[i - 1]!;
    const hl = cur.high - cur.low;
    const hc = Math.abs(cur.high - prev.close);
    const lc = Math.abs(cur.low - prev.close);
    trs.push(Math.max(hl, hc, lc));
  }
  return trs;
}

/**
 * Wilder's 14-period RSI computed from klines (or sparkline closes if >= 15 points).
 */
export function computeRsi14(closes: readonly number[]): number | null {
  const valid = closes.filter((c) => Number.isFinite(c) && c > 0);
  if (valid.length < 15) return null;

  const period = 14;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const delta = valid[i]! - valid[i - 1]!;
    if (delta >= 0) gainSum += delta;
    else lossSum += -delta;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < valid.length; i++) {
    const delta = valid[i]! - valid[i - 1]!;
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss <= 1e-12) return avgGain <= 1e-12 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return Math.round(clamp(100 - 100 / (1 + rs), 0, 100));
}

/**
 * Rolling session VWAP deviation % over up to the last 24 OHLCV bars.
 */
export function computeVwapDeltaPct(asset: UnifiedAsset): number | null {
  const klines = asset.klines;
  if (!klines || klines.length < 6 || asset.price <= 0) return null;

  const window = klines.slice(-24);
  let weightedSum = 0;
  let totalVol = 0;
  for (const bar of window) {
    if (bar.volume > 0 && bar.close > 0) {
      const typical = (bar.high + bar.low + bar.close) / 3;
      weightedSum += typical * bar.volume;
      totalVol += bar.volume;
    }
  }
  if (totalVol <= 0 || weightedSum <= 0) return null;

  const vwap = weightedSum / totalVol;
  if (vwap <= 0) return null;
  const delta = ((asset.price - vwap) / vwap) * 100;
  return Number(clamp(delta, -50, 50).toFixed(2));
}

function computeLatestRvol(asset: UnifiedAsset): number | null {
  const klines = asset.klines;
  if (!klines || klines.length < 14) return null;

  const baselineEnd = klines.length - 2;
  const baselineSlice = klines
    .slice(Math.max(0, baselineEnd - 24), baselineEnd)
    .map((k) => k.volume)
    .filter((v) => v > 0);
  if (baselineSlice.length < 8) return null;

  const avgVol = mean(baselineSlice);
  if (avgVol <= 0) return null;

  const latest = Math.max(
    klines[klines.length - 1]?.volume ?? 0,
    klines[klines.length - 2]?.volume ?? 0
  );
  if (latest <= 0) return null;
  return Number((latest / avgVol).toFixed(1));
}

export function computeQuantMetrics(
  asset: UnifiedAsset,
  direction: "bullish" | "bearish" | "neutral"
): PulseQuantMetrics {
  const profile = PROFILES[asset.market];
  const sigmaMove = Number((asset.change24h / profile.dailySigma).toFixed(2));
  const closes =
    asset.klines && asset.klines.length >= 15
      ? asset.klines.map((k) => k.close)
      : asset.sparkline;
  const rsi14 = computeRsi14(closes);
  const vwapDeltaPct = computeVwapDeltaPct(asset);
  const rvolMultiple = computeLatestRvol(asset);

  const rangePositionPct =
    asset.high24h > asset.low24h
      ? Math.round(
          clamp(
            ((asset.price - asset.low24h) / (asset.high24h - asset.low24h)) *
              100,
            0,
            100
          )
        )
      : 50;

  const overextended =
    rsi14 !== null &&
    ((direction === "bullish" && rsi14 >= 78) ||
      (direction === "bearish" && rsi14 <= 22));

  return {
    sigmaMove,
    rsi14,
    vwapDeltaPct,
    rvolMultiple,
    rangePositionPct,
    overextended,
  };
}

function resolveTier(score: number, confluenceCount: number): SignalTier {
  if (score >= 82 || (confluenceCount >= 2 && score >= 74)) return "A+";
  if (score >= 66) return "A";
  return "B";
}

function makeFactor(
  kind: PulseAnomaly["kind"],
  shortTag: string,
  label: string
): PulseConfluenceFactor {
  return { kind, shortTag, label };
}

export function detectRvolAnomaly(
  asset: UnifiedAsset,
  bucketKey: number,
  locale: LocaleCode = "en"
): PulseAnomaly | null {
  const profile = PROFILES[asset.market];
  if (Math.abs(asset.change24h) < profile.minAbsChangeForVolume) {
    return null;
  }

  const klines = asset.klines;
  if (!klines || klines.length < 14) return null;

  const baselineEnd = klines.length - 2;
  const baselineSlice = klines
    .slice(Math.max(0, baselineEnd - 24), baselineEnd)
    .map((k) => k.volume)
    .filter((v) => v > 0);

  if (baselineSlice.length < 10) return null;

  const avgVol = mean(baselineSlice);
  const stdVol = sampleStdDev(baselineSlice, avgVol);
  if (avgVol <= 0 || stdVol <= 0) return null;

  const candidateBars = [klines[klines.length - 1]!, klines[klines.length - 2]!];
  let bestBar = candidateBars[0]!;
  let bestZ = -Infinity;

  for (const bar of candidateBars) {
    const z = (bar.volume - avgVol) / stdVol;
    if (z > bestZ) {
      bestZ = z;
      bestBar = bar;
    }
  }

  const rvolMultiple = bestBar.volume / avgVol;
  if (bestZ < profile.minRvolZ || rvolMultiple < profile.minRvolMultiple) {
    return null;
  }

  const isBullish = asset.change24h >= 0;
  const direction = isBullish ? "bullish" : "bearish";
  const sign = isBullish ? "+" : "";
  const isTr = locale === "tr";
  const excessZ = Math.max(0, bestZ - profile.minRvolZ);
  const score = Math.round(
    clamp(64 + excessZ * 11 + Math.min(rvolMultiple, 8) * 2.2, 58, 96)
  );
  const metricLabel = isTr
    ? `${rvolMultiple.toFixed(1)}x Hacim`
    : `${rvolMultiple.toFixed(1)}x Volume`;
  const shortTag = `${rvolMultiple.toFixed(1)}x VOL`;

  return {
    id: `anomaly:rvol:${asset.id}:${bucketKey}`,
    assetId: asset.id,
    symbol: asset.symbol,
    assetName: asset.name,
    market: asset.market,
    kind: "RVOL_SPIKE",
    severity: bestZ >= profile.minRvolZ + 1.2 ? "high" : "elevated",
    tier: resolveTier(score, 1),
    direction,
    headline: isTr
      ? `${asset.symbol} yüksek ${isBullish ? "alım" : "satış"} hacmi`
      : `${asset.symbol} heavy ${isBullish ? "buying" : "selling"} volume`,
    summary: isTr
      ? `Normal hacmin ${rvolMultiple.toFixed(1)} katı işlem görüyor (bugün ${sign}${asset.change24h.toFixed(1)}%).`
      : `Trading at ${rvolMultiple.toFixed(1)}x normal volume (${sign}${asset.change24h.toFixed(1)}% today).`,
    metricLabel,
    shortTag,
    metricValue: Number(bestZ.toFixed(2)),
    score,
    confluences: [makeFactor("RVOL_SPIKE", shortTag, metricLabel)],
    quant: computeQuantMetrics(asset, direction),
    detectedAt: Date.now(),
  };
}

export function detectVolatilityBreakout(
  asset: UnifiedAsset,
  bucketKey: number,
  locale: LocaleCode = "en"
): PulseAnomaly | null {
  const profile = PROFILES[asset.market];
  if (Math.abs(asset.change24h) < profile.minAbsChangeForBreakout) {
    return null;
  }

  const klines = asset.klines;
  if (!klines || klines.length < 20) return null;

  const trs = computeTrueRanges(klines);
  if (trs.length < 16) return null;

  const priorTrs = trs.slice(-16, -6);
  const squeezeTrs = trs.slice(-6, -1);
  const triggerTr = trs[trs.length - 1]!;
  const latestBar = klines[klines.length - 1]!;

  const priorAtr = mean(priorTrs);
  const squeezeAtr = mean(squeezeTrs);
  if (priorAtr <= 0 || squeezeAtr <= 0) return null;

  const compressionRatio = squeezeAtr / priorAtr;
  const expansionMultiple = triggerTr / squeezeAtr;

  const squeezeAvgVol = mean(klines.slice(-6, -1).map((k) => k.volume));
  const volConfirmed =
    squeezeAvgVol <= 0 || latestBar.volume >= squeezeAvgVol * 1.45;

  if (
    compressionRatio <= 0.78 &&
    expansionMultiple >= profile.minBreakoutMultiple &&
    volConfirmed
  ) {
    const isBullish = asset.change24h >= 0;
    const direction = isBullish ? "bullish" : "bearish";
    const sign = isBullish ? "+" : "";
    const isTr = locale === "tr";
    const excessExp = Math.max(
      0,
      expansionMultiple - profile.minBreakoutMultiple
    );
    const score = Math.round(
      clamp(66 + excessExp * 12 + (1 - compressionRatio) * 18, 60, 96)
    );
    const metricLabel = isTr
      ? isBullish
        ? "Kırılım"
        : "Sert Düşüş"
      : isBullish
        ? "Breakout"
        : "Breakdown";
    const shortTag = isTr
      ? isBullish
        ? "KIRILIM"
        : "SERT DÜŞÜŞ"
      : isBullish
        ? "BREAKOUT"
        : "BREAKDOWN";

    return {
      id: `anomaly:breakout:${asset.id}:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "VOLATILITY_BREAKOUT",
      severity:
        expansionMultiple >= profile.minBreakoutMultiple + 1.0
          ? "high"
          : "elevated",
      tier: resolveTier(score, 1),
      direction,
      headline: isTr
        ? `${asset.symbol} ${isBullish ? "yukarı yönlü kırılım" : "sert geri çekilme"}`
        : `${asset.symbol} ${isBullish ? "upward breakout" : "sharp breakdown"}`,
      summary: isTr
        ? `Dar fiyat bandından ${expansionMultiple.toFixed(1)}x ivmeyle çıktı (bugün ${sign}${asset.change24h.toFixed(1)}%).`
        : `Broke out of a tight range at ${expansionMultiple.toFixed(1)}x expansion (${sign}${asset.change24h.toFixed(1)}% today).`,
      metricLabel,
      shortTag,
      metricValue: Number(expansionMultiple.toFixed(2)),
      score,
      confluences: [makeFactor("VOLATILITY_BREAKOUT", shortTag, metricLabel)],
      quant: computeQuantMetrics(asset, direction),
      detectedAt: Date.now(),
    };
  }

  return null;
}

/**
 * Momentum Ignition detector: spots accelerating 3-bar directional thrusts
 * that break speed compared to the preceding 12-bar baseline.
 */
export function detectMomentumIgnition(
  asset: UnifiedAsset,
  bucketKey: number,
  locale: LocaleCode = "en"
): PulseAnomaly | null {
  if (asset.symbol === "VIX") return null;
  const klines = asset.klines;
  if (!klines || klines.length < 16) return null;

  const profile = PROFILES[asset.market];
  const recent = klines.slice(-3);
  const baseline = klines.slice(-15, -3);

  const startPrice = recent[0]!.open > 0 ? recent[0]!.open : recent[0]!.close;
  const endPrice = recent[recent.length - 1]!.close;
  if (startPrice <= 0 || endPrice <= 0) return null;

  const thrustPct = ((endPrice - startPrice) / startPrice) * 100;
  if (Math.abs(thrustPct) < profile.minIgnitionPct) return null;

  const isBullish = thrustPct > 0;
  const alignedBars = recent.filter((b) =>
    isBullish ? b.close >= b.open : b.close <= b.open
  ).length;
  if (alignedBars < 2) return null;

  const baselineBarMoves = baseline.map((b) =>
    b.open > 0 ? (Math.abs(b.close - b.open) / b.open) * 100 : 0
  );
  const avgBaseMove = mean(baselineBarMoves);
  const recentAvgMove = Math.abs(thrustPct) / 3;
  const velocityRatio = avgBaseMove > 0.01 ? recentAvgMove / avgBaseMove : 0;
  if (velocityRatio < 2.0) return null;

  const direction = isBullish ? "bullish" : "bearish";
  const quant = computeQuantMetrics(asset, direction);
  // Require VWAP alignment if VWAP is available
  if (
    quant.vwapDeltaPct !== null &&
    ((isBullish && quant.vwapDeltaPct < -0.2) ||
      (!isBullish && quant.vwapDeltaPct > 0.2))
  ) {
    return null;
  }

  const isTr = locale === "tr";
  const sign = isBullish ? "+" : "";
  const score = Math.round(
    clamp(
      60 +
        (Math.abs(thrustPct) / profile.minIgnitionPct - 1) * 18 +
        Math.min(velocityRatio - 2, 3) * 7,
      58,
      94
    )
  );
  const metricLabel = isTr
    ? isBullish
      ? "İvme Başlangıcı"
      : "Satış İvmesi"
    : isBullish
      ? "Momentum Ignition"
      : "Downside Acceleration";
  const shortTag = isTr
    ? isBullish
      ? "İVME ↑"
      : "İVME ↓"
    : isBullish
      ? "IGNITION"
      : "SELL WAVE";

  return {
    id: `anomaly:ignition:${asset.id}:${isBullish ? "bull" : "bear"}:${bucketKey}`,
    assetId: asset.id,
    symbol: asset.symbol,
    assetName: asset.name,
    market: asset.market,
    kind: "MOMENTUM_IGNITION",
    severity: velocityRatio >= 3.2 ? "high" : "elevated",
    tier: resolveTier(score, 1),
    direction,
    headline: isTr
      ? `${asset.symbol} son 3 barda ${isBullish ? "hızlanan alım" : "hızlanan satış"}`
      : `${asset.symbol} ${isBullish ? "accelerating upside" : "accelerating selloff"}`,
    summary: isTr
      ? `Son 3 mumda ${sign}${thrustPct.toFixed(1)}% hareketle normal hızın ${velocityRatio.toFixed(1)}x üzerine çıktı.`
      : `Moved ${sign}${thrustPct.toFixed(1)}% across the last 3 bars at ${velocityRatio.toFixed(1)}x baseline velocity.`,
    metricLabel,
    shortTag,
    metricValue: Number(velocityRatio.toFixed(2)),
    score,
    confluences: [makeFactor("MOMENTUM_IGNITION", shortTag, metricLabel)],
    quant,
    detectedAt: Date.now(),
  };
}

export function detectMarketDivergence(
  asset: UnifiedAsset,
  benchmarkChange24h: number,
  benchmarkSymbol: string,
  bucketKey: number,
  locale: LocaleCode = "en"
): PulseAnomaly | null {
  if (
    asset.symbol === benchmarkSymbol ||
    asset.symbol === "NDX" ||
    asset.symbol === "SPX" ||
    asset.symbol === "VIX"
  ) {
    return null;
  }

  const profile = PROFILES[asset.market];
  const spread = asset.change24h - benchmarkChange24h;
  const isTr = locale === "tr";

  if (
    benchmarkChange24h <= 0.4 &&
    asset.change24h >= profile.minDivergenceChange &&
    spread >= profile.minDivergenceSpread
  ) {
    const ratio = spread / profile.minDivergenceSpread;
    const score = Math.round(clamp(58 + (ratio - 1) * 32, 56, 94));
    const metricLabel = isTr ? "Pozitif Ayrışma" : "Outperforming";
    const shortTag = isTr ? "AYRIŞMA ↑" : "OUTPERF";

    return {
      id: `anomaly:div:${asset.id}:bull:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "MARKET_DIVERGENCE",
      severity:
        spread >= profile.minDivergenceSpread * 1.35 ? "high" : "elevated",
      tier: resolveTier(score, 1),
      direction: "bullish",
      headline: isTr
        ? `${asset.symbol}, ${benchmarkSymbol} karşısında pozitif ayrışıyor`
        : `${asset.symbol} outperforming ${benchmarkSymbol}`,
      summary: isTr
        ? `${benchmarkSymbol} ${benchmarkChange24h >= 0 ? "+" : ""}${benchmarkChange24h.toFixed(1)}% iken +${asset.change24h.toFixed(1)}% yükseldi (+${spread.toFixed(1)} puan fark).`
        : `Up +${asset.change24h.toFixed(1)}% while ${benchmarkSymbol} sits at ${benchmarkChange24h >= 0 ? "+" : ""}${benchmarkChange24h.toFixed(1)}% (+${spread.toFixed(1)}pp spread).`,
      metricLabel,
      shortTag,
      metricValue: Number(spread.toFixed(2)),
      score,
      confluences: [makeFactor("MARKET_DIVERGENCE", shortTag, metricLabel)],
      quant: computeQuantMetrics(asset, "bullish"),
      detectedAt: Date.now(),
    };
  }

  if (
    benchmarkChange24h >= -0.3 &&
    asset.change24h <= -profile.minDivergenceChange &&
    spread <= -profile.minDivergenceSpread
  ) {
    const absSpread = Math.abs(spread);
    const ratio = absSpread / profile.minDivergenceSpread;
    const score = Math.round(clamp(58 + (ratio - 1) * 32, 56, 94));
    const metricLabel = isTr ? "Negatif Ayrışma" : "Lagging Market";
    const shortTag = isTr ? "AYRIŞMA ↓" : "LAGGING";

    return {
      id: `anomaly:div:${asset.id}:bear:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "MARKET_DIVERGENCE",
      severity:
        absSpread >= profile.minDivergenceSpread * 1.35 ? "high" : "elevated",
      tier: resolveTier(score, 1),
      direction: "bearish",
      headline: isTr
        ? `${asset.symbol}, ${benchmarkSymbol} karşısında zayıf seyrediyor`
        : `${asset.symbol} lagging ${benchmarkSymbol}`,
      summary: isTr
        ? `${benchmarkSymbol} ${benchmarkChange24h >= 0 ? "+" : ""}${benchmarkChange24h.toFixed(1)}% iken ${asset.change24h.toFixed(1)}% geriledi (-${absSpread.toFixed(1)} puan fark).`
        : `Down ${asset.change24h.toFixed(1)}% against ${benchmarkSymbol} at ${benchmarkChange24h >= 0 ? "+" : ""}${benchmarkChange24h.toFixed(1)}% (-${absSpread.toFixed(1)}pp spread).`,
      metricLabel,
      shortTag,
      metricValue: Number(absSpread.toFixed(2)),
      score,
      confluences: [makeFactor("MARKET_DIVERGENCE", shortTag, metricLabel)],
      quant: computeQuantMetrics(asset, "bearish"),
      detectedAt: Date.now(),
    };
  }

  return null;
}

export function detectRangeExtreme(
  asset: UnifiedAsset,
  bucketKey: number,
  locale: LocaleCode = "en"
): PulseAnomaly | null {
  if (asset.symbol === "VIX") return null;
  const profile = PROFILES[asset.market];
  if (asset.high24h <= asset.low24h || asset.low24h <= 0) return null;

  const span = asset.high24h - asset.low24h;
  const rangePct = (span / asset.low24h) * 100;
  if (
    rangePct < profile.minRangePct ||
    Math.abs(asset.change24h) < profile.minRangeChange
  ) {
    return null;
  }

  const positionInRange = clamp((asset.price - asset.low24h) / span, 0, 1);
  const isTr = locale === "tr";

  if (asset.change24h >= profile.minRangeChange && positionInRange >= 0.92) {
    const strength = Math.abs(asset.change24h) / profile.minRangeChange;
    const score = Math.round(
      clamp(48 + (strength - 1) * 20 + (positionInRange - 0.9) * 120, 48, 84)
    );
    const metricLabel = isTr ? "Gün Zirvesi" : "Day High";
    const shortTag = isTr ? "ZİRVE" : "DAY HIGH";

    return {
      id: `anomaly:range:${asset.id}:high:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "RANGE_EXTREME",
      severity: strength >= 1.75 ? "high" : "elevated",
      tier: resolveTier(score, 1),
      direction: "bullish",
      headline: isTr
        ? `${asset.symbol} gün zirvesini zorluyor`
        : `${asset.symbol} pressing intraday high`,
      summary: isTr
        ? `Gün içi bandın en üst %${Math.max(1, Math.round((1 - positionInRange) * 100))}'lik bölgesinde tutunuyor (+${asset.change24h.toFixed(1)}%).`
        : `Holding in the top ${Math.max(1, Math.round((1 - positionInRange) * 100))}% of its daily range (+${asset.change24h.toFixed(1)}%).`,
      metricLabel,
      shortTag,
      metricValue: Number((positionInRange * 100).toFixed(1)),
      score,
      confluences: [makeFactor("RANGE_EXTREME", shortTag, metricLabel)],
      quant: computeQuantMetrics(asset, "bullish"),
      detectedAt: Date.now(),
    };
  }

  if (asset.change24h <= -profile.minRangeChange && positionInRange <= 0.08) {
    const strength = Math.abs(asset.change24h) / profile.minRangeChange;
    const score = Math.round(
      clamp(48 + (strength - 1) * 20 + (0.1 - positionInRange) * 120, 48, 84)
    );
    const metricLabel = isTr ? "Gün Dibi" : "Day Low";
    const shortTag = isTr ? "DİP" : "DAY LOW";

    return {
      id: `anomaly:range:${asset.id}:low:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "RANGE_EXTREME",
      severity: strength >= 1.75 ? "high" : "elevated",
      tier: resolveTier(score, 1),
      direction: "bearish",
      headline: isTr
        ? `${asset.symbol} gün dibini test ediyor`
        : `${asset.symbol} testing intraday low`,
      summary: isTr
        ? `Gün içi bandın en alt %${Math.max(1, Math.round(positionInRange * 100))}'lik bölgesinde baskı altında (${asset.change24h.toFixed(1)}%).`
        : `Pressing the bottom ${Math.max(1, Math.round(positionInRange * 100))}% of its daily range (${asset.change24h.toFixed(1)}%).`,
      metricLabel,
      shortTag,
      metricValue: Number(((1 - positionInRange) * 100).toFixed(1)),
      score,
      confluences: [makeFactor("RANGE_EXTREME", shortTag, metricLabel)],
      quant: computeQuantMetrics(asset, "bearish"),
      detectedAt: Date.now(),
    };
  }

  return null;
}

function resolveBenchmark(
  market: MarketType,
  assets: readonly UnifiedAsset[]
): { change: number; symbol: string } {
  if (market === "CRYPTO") {
    const btc = assets.find((a) => a.id === "CRYPTO:BTC");
    return { change: btc?.change24h ?? 0, symbol: "BTC" };
  }
  if (market === "NASDAQ") {
    const ndx = assets.find((a) => a.id === "INDICES:NDX");
    return { change: ndx?.change24h ?? 0, symbol: "Nasdaq" };
  }
  if (market === "SP500" || market === "INDICES") {
    const spx = assets.find((a) => a.id === "INDICES:SPX");
    return { change: spx?.change24h ?? 0, symbol: "S&P 500" };
  }
  if (market === "BIST") {
    const xu100 = assets.find((a) => a.id === "INDICES:XU100");
    if (xu100) return { change: xu100.change24h, symbol: "BIST 100" };
    const bistPeers = assets.filter((a) => a.market === "BIST");
    return {
      change: mean(bistPeers.map((a) => a.change24h)),
      symbol: "BIST",
    };
  }
  if (market === "FX") {
    const dxy = assets.find((a) => a.id === "INDICES:DXY");
    return { change: dxy?.change24h ?? 0, symbol: "DXY" };
  }
  const gold = assets.find((a) => a.id === "COMMODITY:GC=F");
  return { change: gold?.change24h ?? 0, symbol: "Gold" };
}

export function scanMarketAnomalies(
  assets: readonly UnifiedAsset[],
  nowMs = Date.now(),
  locale: LocaleCode = "en"
): PulseAnomaly[] {
  const bucketKey = Math.floor(nowMs / (30 * 60 * 1000));
  const nowDate = new Date(nowMs);
  const perAsset = new Map<string, PulseAnomaly>();

  for (const asset of assets) {
    const candidates: PulseAnomaly[] = [];

    const rvol = detectRvolAnomaly(asset, bucketKey, locale);
    if (rvol) candidates.push(rvol);

    const breakout = detectVolatilityBreakout(asset, bucketKey, locale);
    if (breakout) candidates.push(breakout);

    const ignition = detectMomentumIgnition(asset, bucketKey, locale);
    if (ignition) candidates.push(ignition);

    const bench = resolveBenchmark(asset.market, assets);
    const div = detectMarketDivergence(
      asset,
      bench.change,
      bench.symbol,
      bucketKey,
      locale
    );
    if (div) candidates.push(div);

    const range = detectRangeExtreme(asset, bucketKey, locale);
    if (range) candidates.push(range);

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.score - a.score);
      const primary = candidates[0]!;

      // Aggregate all agreeing signals for multi-factor confluence!
      const agreeing = candidates.filter(
        (c) => c.direction === primary.direction
      );
      const seenKinds = new Set<PulseAnomaly["kind"]>();
      const confluences: PulseConfluenceFactor[] = [];
      for (const c of agreeing) {
        if (!seenKinds.has(c.kind)) {
          seenKinds.add(c.kind);
          confluences.push(makeFactor(c.kind, c.shortTag, c.metricLabel));
        }
      }

      // Confluence conviction bonus + liquidity calibration for micro-cap noise
      const confluenceBonus =
        confluences.length >= 3 ? 14 : confluences.length === 2 ? 8 : 0;
      const isThinMicroCap =
        asset.market === "CRYPTO" &&
        !asset.marketCapUsd &&
        asset.volume24h < 15_000_000;
      const liquidityAdj = isThinMicroCap ? -8 : 0;

      const finalScore = Math.round(
        clamp(primary.score + confluenceBonus + liquidityAdj, 45, 99)
      );
      const tier = resolveTier(finalScore, confluences.length);
      const session = getMarketSessionInfo(
        asset.market,
        asset.providerSymbol,
        nowDate
      );

      perAsset.set(asset.id, {
        ...primary,
        score: finalScore,
        tier,
        severity: tier === "A+" ? "high" : primary.severity,
        confluences,
        sessionState: session.state,
      });
    }
  }

  const results = Array.from(perAsset.values());
  results.sort((a, b) => {
    const aLive = a.sessionState !== "closed" ? 1 : 0;
    const bLive = b.sessionState !== "closed" ? 1 : 0;
    if (aLive !== bLive) return bLive - aLive;
    if (a.tier !== b.tier) {
      const rank: Record<SignalTier, number> = { "A+": 3, A: 2, B: 1 };
      return rank[b.tier] - rank[a.tier];
    }
    return b.score - a.score;
  });

  return results.slice(0, 16);
}
