import {
  getMarketSessionInfo,
  type MarketSessionInfo,
} from "@/lib/pulse-radar/sessions";
import type {
  CryptoGlobalStats,
  LocaleCode,
  MarketType,
  PulseAnomaly,
  UnifiedAsset,
} from "@/types/market";

export type MarketRegimeKind = "risk_on" | "balanced" | "risk_off";

export interface RegimePillar {
  readonly key: "breadth" | "volatility" | "trend" | "sentiment";
  readonly label: string;
  readonly score: number;
}

export interface MacroRegimeSnapshot {
  readonly score: number;
  readonly regime: MarketRegimeKind;
  readonly label: string;
  readonly thesis: string;
  readonly rotationTitle: string;
  readonly rotationDetail: string;
  readonly advancers: number;
  readonly decliners: number;
  readonly total: number;
  readonly breadthPct: number;
  readonly pillars: readonly RegimePillar[];
}

export interface MarketHeatCell {
  readonly market: MarketType;
  readonly advancers: number;
  readonly decliners: number;
  readonly total: number;
  readonly breadthPct: number;
  readonly avgChange24h: number;
  readonly leader: UnifiedAsset | null;
  readonly laggard: UnifiedAsset | null;
  readonly signalCount: number;
  readonly bullishSignals: number;
  readonly bearishSignals: number;
  readonly session: MarketSessionInfo;
}

export const RADAR_MARKET_ORDER: readonly MarketType[] = [
  "CRYPTO",
  "NASDAQ",
  "SP500",
  "BIST",
  "INDICES",
  "FX",
  "COMMODITY",
];

const MARKET_OUTLIER_CAPS: Record<MarketType, number> = {
  CRYPTO: 12,
  NASDAQ: 8,
  SP500: 7,
  BIST: 8,
  INDICES: 5,
  COMMODITY: 6,
  FX: 3.5,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function avg(nums: readonly number[]): number {
  if (nums.length === 0) return 0;
  let total = 0;
  for (const n of nums) total += n;
  return total / nums.length;
}

/**
 * Winsorized mean prevents a single illiquid +120% micro-cap outlier from
 * distorting an entire market's reported average daily return.
 */
export function winsorizedMean(
  nums: readonly number[],
  capAbs: number
): number {
  if (nums.length === 0) return 0;
  let total = 0;
  for (const n of nums) {
    total += clamp(n, -capAbs, capAbs);
  }
  return total / nums.length;
}

export function computeMarketHeatMatrix(
  assets: readonly UnifiedAsset[],
  anomalies: readonly PulseAnomaly[],
  now = new Date()
): MarketHeatCell[] {
  return RADAR_MARKET_ORDER.map((market) => {
    const members = assets.filter((a) => {
      if (market === "SP500" || market === "NASDAQ") {
        return (
          !a.isIndex &&
          (a.market === market || (a.categories?.includes(market) ?? false))
        );
      }
      return a.market === market;
    });

    const scoredMembers = members.filter((a) => a.symbol !== "VIX");
    const advancers = scoredMembers.filter((a) => a.change24h >= 0).length;
    const total = scoredMembers.length;
    const decliners = Math.max(0, total - advancers);
    const breadthPct = total > 0 ? Math.round((advancers / total) * 100) : 50;

    // Prefer liquid core members for market average when available (prevents micro-cap distortion)
    const coreMembers =
      market === "CRYPTO"
        ? scoredMembers.filter(
            (a) =>
              (a.marketCapUsd ?? 0) > 0 || a.volume24h >= 40_000_000
          )
        : scoredMembers;
    const avgPool = coreMembers.length >= 4 ? coreMembers : scoredMembers;
    const rawAvg = winsorizedMean(
      avgPool.map((a) => a.change24h),
      MARKET_OUTLIER_CAPS[market]
    );
    const avgChange24h = Math.abs(rawAvg) < 0.005 ? 0 : rawAvg;

    const leaderPool = coreMembers.length >= 4 ? coreMembers : scoredMembers;
    let leader: UnifiedAsset | null = null;
    let laggard: UnifiedAsset | null = null;
    for (const item of leaderPool) {
      if (!leader || item.change24h > leader.change24h) leader = item;
      if (!laggard || item.change24h < laggard.change24h) laggard = item;
    }

    const marketAnomalies = anomalies.filter((a) => a.market === market);
    const bullishSignals = marketAnomalies.filter(
      (a) => a.direction === "bullish"
    ).length;
    const bearishSignals = marketAnomalies.filter(
      (a) => a.direction === "bearish"
    ).length;

    const sampleSymbol =
      market === "BIST"
        ? "THYAO.IS"
        : market === "COMMODITY"
          ? "GC=F"
          : market === "FX"
            ? "EURUSD=X"
            : "";

    return {
      market,
      advancers,
      decliners,
      total,
      breadthPct,
      avgChange24h,
      leader,
      laggard,
      signalCount: marketAnomalies.length,
      bullishSignals,
      bearishSignals,
      session: getMarketSessionInfo(market, sampleSymbol, now),
    };
  });
}

export function computeMarketRegime(
  assets: readonly UnifiedAsset[],
  cryptoStats: CryptoGlobalStats,
  locale: LocaleCode = "en",
  previousRegime?: MarketRegimeKind
): MacroRegimeSnapshot {
  const byId = new Map<string, UnifiedAsset>();
  for (const a of assets) byId.set(a.id, a);

  const riskAssets = assets.filter(
    (a) =>
      a.symbol !== "VIX" &&
      (a.market === "CRYPTO" ||
        a.market === "NASDAQ" ||
        a.market === "SP500" ||
        a.market === "BIST")
  );
  const advancers = riskAssets.filter((a) => a.change24h >= 0).length;
  const total = riskAssets.length;
  const decliners = Math.max(0, total - advancers);
  const breadthPct = total > 0 ? Math.round((advancers / total) * 100) : 50;

  // 1. Breadth component (0..100)
  const breadthScore = Math.round(breadthPct);

  // 2. VIX component (VIX 12 => ~95, VIX 20 => 60, VIX 32 => ~6)
  const vix = byId.get("INDICES:VIX");
  const vixScore = Math.round(
    vix ? clamp(100 - (vix.price - 11) * 4.5, 5, 95) : 52
  );

  // 3. Crypto momentum / Fear & Greed (0..100)
  const sentimentScore = Math.round(
    clamp(cryptoStats.momentumScore || 50, 5, 95)
  );

  // 4. Major risk benchmarks (BTC, NDX, SPX)
  const benchChanges: number[] = [];
  const btc = byId.get("CRYPTO:BTC");
  const ndx = byId.get("INDICES:NDX");
  const spx = byId.get("INDICES:SPX");
  if (btc) benchChanges.push(clamp(btc.change24h / 3.5, -2.5, 2.5));
  if (ndx) benchChanges.push(clamp(ndx.change24h / 1.5, -2.5, 2.5));
  if (spx) benchChanges.push(clamp(spx.change24h / 1.1, -2.5, 2.5));
  const benchNorm = avg(benchChanges);
  const benchmarkScore = Math.round(clamp(50 + benchNorm * 22, 8, 92));

  // 5. Dollar / Safe-haven counterbalance
  const dxy = byId.get("INDICES:DXY");
  const gold = byId.get("COMMODITY:GC=F");
  const dxyPenalty = dxy ? clamp(dxy.change24h * 14, -18, 18) : 0;
  const safeHavenScore = clamp(50 - dxyPenalty, 15, 85);

  const score = Math.round(
    clamp(
      breadthScore * 0.32 +
        vixScore * 0.24 +
        sentimentScore * 0.18 +
        benchmarkScore * 0.18 +
        safeHavenScore * 0.08,
      0,
      100
    )
  );

  // 3-point hysteresis prevents nervous label flipping on boundary scores (e.g. 59 <-> 60)
  let regime: MarketRegimeKind;
  if (previousRegime === "risk_on") {
    regime = score >= 57 ? "risk_on" : score <= 40 ? "risk_off" : "balanced";
  } else if (previousRegime === "risk_off") {
    regime = score <= 43 ? "risk_off" : score >= 60 ? "risk_on" : "balanced";
  } else {
    regime = score >= 60 ? "risk_on" : score <= 40 ? "risk_off" : "balanced";
  }

  const isTr = locale === "tr";
  const label =
    regime === "risk_on"
      ? isTr
        ? "Risk İştahı"
        : "Risk-On"
      : regime === "risk_off"
        ? isTr
          ? "Savunmacı"
          : "Risk-Off"
        : isTr
          ? "Dengeli"
          : "Balanced";

  const vixHigh = (vix?.price ?? 0) >= 22;
  const goldUp = (gold?.change24h ?? 0) >= 0.7;
  const cryptoUp = (btc?.change24h ?? 0) >= 1.5;
  const usUp = ((ndx?.change24h ?? 0) + (spx?.change24h ?? 0)) / 2 >= 0.6;
  const usDown = ((ndx?.change24h ?? 0) + (spx?.change24h ?? 0)) / 2 <= -0.6;

  let thesis: string;
  if (regime === "risk_on") {
    thesis = isTr
      ? `Riskli varlıklarda geniş tabanlı alım var (%${breadthPct} pozitif)${vixHigh ? "; ancak VIX hâlâ yüksek seyrediyor." : " ve volatilite kontrollü."}`
      : `Broad buying across risk assets (${breadthPct}% advancing)${vixHigh ? ", though elevated VIX warrants selectivity." : " with contained volatility."}`;
  } else if (regime === "risk_off") {
    thesis = isTr
      ? `Savunmacı fiyatlama baskın (%${100 - breadthPct} ekside)${vixHigh ? " ve VIX yüksek bölgede." : "; seçici destek bölgeleri izleniyor."}`
      : `Defensive positioning dominates (${100 - breadthPct}% declining)${vixHigh ? " alongside elevated VIX stress." : " with cautious intraday breadth."}`;
  } else if (breadthPct >= 65 && (vixHigh || sentimentScore <= 35)) {
    thesis = isTr
      ? `Geniş tabanlı alım öne çıkıyor (%${breadthPct} pozitif), ancak ${vixHigh ? "yüksek VIX" : "temkinli duyarlılık"} genel skoru dengede tutuyor.`
      : `Broad buying across assets (${breadthPct}% advancing), tempered by ${vixHigh ? "elevated VIX" : "cautious sentiment"} holding the regime balanced.`;
  } else {
    thesis = isTr
      ? `Piyasalar seçici seyrediyor (%${breadthPct} pozitif); endeksten ayrışan hacim ve kırılım liderleri öne çıkıyor.`
      : `Cross-market tone is selective (${breadthPct}% advancing); single-asset breakouts and divergences lead flow.`;
  }

  let rotationTitle: string;
  let rotationDetail: string;
  if (usUp && cryptoUp) {
    rotationTitle = isTr ? "Büyüme & Kripto Liderliği" : "Growth & Crypto Expansion";
    rotationDetail = isTr
      ? "ABD teknoloji endeksleri ve kripto eş zamanlı güçleniyor; yüksek beta varlıklara akış var."
      : "US tech and crypto are advancing in sync, signaling broad appetite for high-beta risk.";
  } else if (
    (usDown || regime === "risk_off") &&
    (goldUp || (dxy?.change24h ?? 0) > 0.35)
  ) {
    rotationTitle = isTr ? "Güvenli Liman Rotasyonu" : "Safe-Haven Rotation";
    rotationDetail = isTr
      ? "Altın ve dolar tarafına savunmacı akış gözlenirken hisse senetlerinde baskı hissediliyor."
      : "Capital is rotating toward gold and dollar liquidity while risk assets face overhead supply.";
  } else if (cryptoUp && !usUp) {
    rotationTitle = isTr ? "Kripto Bağımsız Ayrışması" : "Crypto-Led Decoupling";
    rotationDetail = isTr
      ? "Geleneksel endeksler sakin veya yatayken kripto tarafında bağımsız ivme oluşuyor."
      : "Crypto is building independent upside momentum while traditional equities consolidate.";
  } else if (usUp && !cryptoUp) {
    rotationTitle = isTr ? "Hisse Senedi Öncülüğü" : "Equities Leading Flow";
    rotationDetail = isTr
      ? "Kurumsal hisse talebi öne çıkarken kripto piyasası daha temkinli konsolide oluyor."
      : "Institutional equity flow is setting the pace while crypto consolidates selectively.";
  } else {
    rotationTitle = isTr ? "Seçici Varlık Rotasyonu" : "Selective Alpha Rotation";
    rotationDetail = isTr
      ? "Tek yönlü makro ralli yerine hacim ve kırılım sinyali veren varlıklarda ayrışma öne çıkıyor."
      : "Rather than a one-way macro sweep, capital is concentrating in specific breakout and volume leaders.";
  }

  const pillars: RegimePillar[] = [
    { key: "breadth", label: isTr ? "Genişlik" : "Breadth", score: breadthScore },
    { key: "trend", label: isTr ? "Trend" : "Trend", score: benchmarkScore },
    { key: "volatility", label: isTr ? "VIX" : "VIX", score: vixScore },
    { key: "sentiment", label: isTr ? "Duyarlılık" : "Sentiment", score: sentimentScore },
  ];

  return {
    score,
    regime,
    label,
    thesis,
    rotationTitle,
    rotationDetail,
    advancers,
    decliners,
    total,
    breadthPct,
    pillars,
  };
}
