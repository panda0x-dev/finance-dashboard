import type {
  KlineBar,
  LocaleCode,
  MarketType,
  PulseAnomaly,
  UnifiedAsset,
} from "@/types/market";

interface AssetVolatilityProfile {
  readonly minRvolZ: number;
  readonly minRvolMultiple: number;
  readonly minAbsChangeForVolume: number;
  readonly minBreakoutMultiple: number;
  readonly minAbsChangeForBreakout: number;
  readonly minDivergenceChange: number;
  readonly minDivergenceSpread: number;
  readonly rocketSurgePct: number;
}

const PROFILES: Record<MarketType, AssetVolatilityProfile> = {
  CRYPTO: {
    minRvolZ: 3.2,
    minRvolMultiple: 2.8,
    minAbsChangeForVolume: 3.5,
    minBreakoutMultiple: 2.5,
    minAbsChangeForBreakout: 5.0,
    minDivergenceChange: 7.0,
    minDivergenceSpread: 7.5,
    rocketSurgePct: 7.5,
  },
  NASDAQ: {
    minRvolZ: 3.0,
    minRvolMultiple: 2.4,
    minAbsChangeForVolume: 2.4,
    minBreakoutMultiple: 2.3,
    minAbsChangeForBreakout: 3.2,
    minDivergenceChange: 4.2,
    minDivergenceSpread: 3.8,
    rocketSurgePct: 3.5,
  },
  SP500: {
    minRvolZ: 3.0,
    minRvolMultiple: 2.3,
    minAbsChangeForVolume: 2.0,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 2.8,
    minDivergenceChange: 3.5,
    minDivergenceSpread: 3.2,
    rocketSurgePct: 3.0,
  },
  BIST: {
    minRvolZ: 3.0,
    minRvolMultiple: 2.5,
    minAbsChangeForVolume: 3.0,
    minBreakoutMultiple: 2.3,
    minAbsChangeForBreakout: 3.8,
    minDivergenceChange: 4.5,
    minDivergenceSpread: 4.0,
    rocketSurgePct: 4.0,
  },
  INDICES: {
    minRvolZ: 3.2,
    minRvolMultiple: 2.5,
    minAbsChangeForVolume: 1.8,
    minBreakoutMultiple: 2.3,
    minAbsChangeForBreakout: 2.0,
    minDivergenceChange: 2.5,
    minDivergenceSpread: 2.2,
    rocketSurgePct: 1.8,
  },
  COMMODITY: {
    minRvolZ: 3.0,
    minRvolMultiple: 2.3,
    minAbsChangeForVolume: 1.4,
    minBreakoutMultiple: 2.2,
    minAbsChangeForBreakout: 1.8,
    minDivergenceChange: 2.2,
    minDivergenceSpread: 2.0,
    rocketSurgePct: 1.8,
  },
  FX: {
    minRvolZ: 3.2,
    minRvolMultiple: 2.5,
    minAbsChangeForVolume: 1.2,
    minBreakoutMultiple: 2.3,
    minAbsChangeForBreakout: 1.4,
    minDivergenceChange: 1.8,
    minDivergenceSpread: 1.6,
    rocketSurgePct: 1.2,
  },
};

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
  const sign = isBullish ? "+" : "";
  const isTr = locale === "tr";

  return {
    id: `anomaly:rvol:${asset.id}:${bucketKey}`,
    assetId: asset.id,
    symbol: asset.symbol,
    assetName: asset.name,
    market: asset.market,
    kind: "RVOL_SPIKE",
    severity: bestZ >= profile.minRvolZ + 1.2 ? "high" : "elevated",
    direction: isBullish ? "bullish" : "bearish",
    headline: isTr
      ? `${asset.symbol} yüksek ${isBullish ? "alım" : "satış"} hacmi`
      : `${asset.symbol} heavy ${isBullish ? "buying" : "selling"} volume`,
    summary: isTr
      ? `Normal hacmin ${rvolMultiple.toFixed(1)} katı işlem görüyor (bugün ${sign}${asset.change24h.toFixed(1)}%).`
      : `Trading at ${rvolMultiple.toFixed(1)}x normal volume (${sign}${asset.change24h.toFixed(1)}% today).`,
    metricLabel: isTr
      ? `${rvolMultiple.toFixed(1)}x Hacim`
      : `${rvolMultiple.toFixed(1)}x Volume`,
    metricValue: Number(bestZ.toFixed(2)),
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
    squeezeAvgVol <= 0 || latestBar.volume >= squeezeAvgVol * 1.5;

  if (
    compressionRatio <= 0.75 &&
    expansionMultiple >= profile.minBreakoutMultiple &&
    volConfirmed
  ) {
    const isBullish = asset.change24h >= 0;
    const sign = isBullish ? "+" : "";
    const isTr = locale === "tr";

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
      direction: isBullish ? "bullish" : "bearish",
      headline: isTr
        ? `${asset.symbol} ${isBullish ? "yukarı yönlü kırılım" : "sert geri çekilme"}`
        : `${asset.symbol} ${isBullish ? "upward breakout" : "sharp breakdown"}`,
      summary: isTr
        ? `Dar fiyat bandından güçlü ivmeyle çıktı (bugün ${sign}${asset.change24h.toFixed(1)}%).`
        : `Broke out of a quiet range with strong momentum (${sign}${asset.change24h.toFixed(1)}% today).`,
      metricLabel: isTr
        ? isBullish
          ? "Kırılım"
          : "Sert Düşüş"
        : isBullish
          ? "Breakout"
          : "Breakdown",
      metricValue: Number(expansionMultiple.toFixed(2)),
      detectedAt: Date.now(),
    };
  }

  return null;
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
    asset.symbol === "SPX"
  ) {
    return null;
  }

  const profile = PROFILES[asset.market];
  const spread = asset.change24h - benchmarkChange24h;
  const isTr = locale === "tr";

  if (
    benchmarkChange24h <= 0.3 &&
    asset.change24h >= profile.minDivergenceChange &&
    spread >= profile.minDivergenceSpread
  ) {
    return {
      id: `anomaly:div:${asset.id}:bull:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "MARKET_DIVERGENCE",
      severity: spread >= profile.minDivergenceSpread * 1.4 ? "high" : "elevated",
      direction: "bullish",
      headline: isTr
        ? `${asset.symbol}, ${benchmarkSymbol} endeksinden pozitif ayrışıyor`
        : `${asset.symbol} outperforming ${benchmarkSymbol}`,
      summary: isTr
        ? `${benchmarkSymbol} yatay seyrederken bugün +${asset.change24h.toFixed(1)}% yükseldi.`
        : `Up +${asset.change24h.toFixed(1)}% today while ${benchmarkSymbol} stays subdued (${benchmarkChange24h >= 0 ? "+" : ""}${benchmarkChange24h.toFixed(1)}%).`,
      metricLabel: isTr ? "Pozitif Ayrışma" : "Outperforming",
      metricValue: Number(spread.toFixed(2)),
      detectedAt: Date.now(),
    };
  }

  if (
    benchmarkChange24h >= -0.2 &&
    asset.change24h <= -profile.minDivergenceChange &&
    spread <= -profile.minDivergenceSpread
  ) {
    return {
      id: `anomaly:div:${asset.id}:bear:${bucketKey}`,
      assetId: asset.id,
      symbol: asset.symbol,
      assetName: asset.name,
      market: asset.market,
      kind: "MARKET_DIVERGENCE",
      severity:
        Math.abs(spread) >= profile.minDivergenceSpread * 1.4
          ? "high"
          : "elevated",
      direction: "bearish",
      headline: isTr
        ? `${asset.symbol}, ${benchmarkSymbol} karşısında zayıf seyrediyor`
        : `${asset.symbol} lagging ${benchmarkSymbol}`,
      summary: isTr
        ? `Dengeli ${benchmarkSymbol} piyasasına karşın bugün ${asset.change24h.toFixed(1)}% geriledi.`
        : `Pulling back ${asset.change24h.toFixed(1)}% today against a steady ${benchmarkSymbol} market.`,
      metricLabel: isTr ? "Negatif Ayrışma" : "Sharp Pullback",
      metricValue: Number(Math.abs(spread).toFixed(2)),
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
  const perAsset = new Map<string, PulseAnomaly>();

  for (const asset of assets) {
    const candidates: PulseAnomaly[] = [];

    const rvol = detectRvolAnomaly(asset, bucketKey, locale);
    if (rvol) candidates.push(rvol);

    const breakout = detectVolatilityBreakout(asset, bucketKey, locale);
    if (breakout) candidates.push(breakout);

    const bench = resolveBenchmark(asset.market, assets);
    const div = detectMarketDivergence(
      asset,
      bench.change,
      bench.symbol,
      bucketKey,
      locale
    );
    if (div) candidates.push(div);

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.metricValue - a.metricValue);
      perAsset.set(asset.id, candidates[0]!);
    }
  }

  const results = Array.from(perAsset.values());
  results.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === "high" ? -1 : 1;
    }
    return b.metricValue - a.metricValue;
  });

  return results.slice(0, 8);
}
