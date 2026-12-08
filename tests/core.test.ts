import { describe, expect, it } from "vitest";
import { buildSmoothSpline } from "@/lib/math/spline";
import {
  computeRsi14,
  computeVwapDeltaPct,
  detectMarketDivergence,
  detectMomentumIgnition,
  detectRangeExtreme,
  detectRvolAnomaly,
  detectVolatilityBreakout,
  isNotableAssetSurge,
  scanMarketAnomalies,
} from "@/lib/pulse-radar/engine";
import {
  computeMarketHeatMatrix,
  computeMarketRegime,
  winsorizedMean,
} from "@/lib/pulse-radar/regime";
import { SwrMemoryCache } from "@/lib/cache/swr-cache";
import {
  convertCurrency,
  formatAssetPrice,
  formatCompactCurrency,
  formatUnifiedAssetQuote,
  getAssetUnitLabel,
  isNativeOnlyQuoteAsset,
  resolveFxPrefix,
} from "@/lib/format/currency";
import {
  CATALOG_BY_ID,
  resolveAssetSeed,
} from "@/lib/catalog/default-assets";
import { getDeterministicMonogram } from "@/lib/logos/resolver";
import {
  buildExchangeSessionEvents,
  getMarketSessionInfo,
} from "@/lib/pulse-radar/sessions";
import { rankTrendingAssets } from "@/lib/pulse-radar/trending";
import type { KlineBar, UnifiedAsset } from "@/types/market";

describe("Catmull-Rom Cubic Bezier Spline Engine", () => {
  it("generates smooth cubic bezier SVG paths clamped inside viewport bounds", () => {
    const series = [100, 102, 98, 115, 95, 120, 118];
    const res = buildSmoothSpline(series, 240, 60, 8, 6);

    expect(res.strokePath.startsWith("M 0 ")).toBe(true);
    expect(res.strokePath.includes(" C ")).toBe(true);
    expect(res.points).toHaveLength(series.length);

    for (const pt of res.points) {
      expect(pt.x).toBeGreaterThanOrEqual(0);
      expect(pt.x).toBeLessThanOrEqual(240);
      expect(pt.y).toBeGreaterThanOrEqual(8);
      expect(pt.y).toBeLessThanOrEqual(54);
    }
  });

  it("handles flat single-value series gracefully without NaN", () => {
    const res = buildSmoothSpline([42], 200, 50);
    expect(res.strokePath).not.toContain("NaN");
    expect(res.points).toHaveLength(2);
  });
});

describe("Asset-Class Calibrated Pulse Radar Engine", () => {
  function makeKlines(count: number, baseVol = 1000): KlineBar[] {
    return Array.from({ length: count }, (_, idx) => ({
      time: 1_700_000_000 + idx * 3600,
      open: 100 + (idx % 2 === 0 ? 0.2 : -0.2),
      high: 100.8,
      low: 99.4,
      close: 100.2,
      volume: baseVol + (idx % 3) * 50,
    }));
  }

  it("ignores minor crypto noise and only flags genuine volume surges", () => {
    const klines = makeKlines(26, 1000);
    klines[klines.length - 1] = {
      time: 1_700_099_000,
      open: 100,
      high: 106,
      low: 99.8,
      close: 105.5,
      volume: 4200,
    };

    const noisyCrypto: UnifiedAsset = {
      id: "CRYPTO:SOL",
      symbol: "SOL",
      providerSymbol: "SOLUSDT",
      name: "Solana",
      market: "CRYPTO",
      currency: "USD",
      price: 101.2,
      change24h: 1.1, // Minor normal move -> should NOT spam
      volume24h: 500_000_000,
      high24h: 102,
      low24h: 99,
      sparkline: klines.map((k) => k.close),
      klines,
      updatedAt: Date.now(),
    };

    expect(detectRvolAnomaly(noisyCrypto, 101)).toBeNull();

    const genuineCrypto: UnifiedAsset = {
      ...noisyCrypto,
      price: 105.5,
      change24h: 5.2,
    };
    const signal = detectRvolAnomaly(genuineCrypto, 101);
    expect(signal).not.toBeNull();
    expect(signal?.kind).toBe("RVOL_SPIKE");
    expect(signal?.direction).toBe("bullish");
  });

  it("detects US equity range breakouts at equity-appropriate thresholds", () => {
    const klines: KlineBar[] = [];
    for (let i = 0; i < 14; i++) {
      klines.push({
        time: 1000 + i * 60,
        open: 100,
        high: 102,
        low: 98,
        close: 100,
        volume: 1000,
      });
    }
    for (let i = 14; i < 19; i++) {
      klines.push({
        time: 1000 + i * 60,
        open: 100,
        high: 100.3,
        low: 99.7,
        close: 100,
        volume: 900,
      });
    }
    klines.push({
      time: 2200,
      open: 100,
      high: 103.8,
      low: 100,
      close: 103.6,
      volume: 2400,
    });

    const asset: UnifiedAsset = {
      id: "NASDAQ:NVDA",
      symbol: "NVDA",
      providerSymbol: "NVDA",
      name: "NVIDIA",
      market: "NASDAQ",
      currency: "USD",
      price: 103.6,
      change24h: 3.6,
      volume24h: 20_000_000,
      high24h: 103.8,
      low24h: 99.7,
      sparkline: klines.map((k) => k.close),
      klines,
      updatedAt: Date.now(),
    };

    const breakout = detectVolatilityBreakout(asset, 101);
    expect(breakout).not.toBeNull();
    expect(breakout?.kind).toBe("VOLATILITY_BREAKOUT");
    expect(isNotableAssetSurge(asset)).toBe(true);
  });

  it("captures strong market divergence calibrated to crypto volatility", () => {
    const btc: UnifiedAsset = {
      id: "CRYPTO:BTC",
      symbol: "BTC",
      providerSymbol: "BTCUSDT",
      name: "Bitcoin",
      market: "CRYPTO",
      currency: "USD",
      price: 82_000,
      change24h: -1.2,
      volume24h: 20_000_000_000,
      high24h: 83_500,
      low24h: 81_500,
      sparkline: [83000, 82000],
      updatedAt: Date.now(),
    };

    const sui: UnifiedAsset = {
      ...btc,
      id: "CRYPTO:SUI",
      symbol: "SUI",
      providerSymbol: "SUIUSDT",
      name: "Sui",
      price: 3.4,
      change24h: 8.4,
    };

    const div = detectMarketDivergence(sui, btc.change24h, "BTC", 101);
    expect(div).not.toBeNull();
    expect(div?.kind).toBe("MARKET_DIVERGENCE");

    const scanned = scanMarketAnomalies([btc, sui]);
    expect(scanned.some((s) => s.assetId === "CRYPTO:SUI")).toBe(true);
    expect(scanned[0]?.shortTag).toBeTruthy();
    expect(scanned[0]?.score).toBeGreaterThanOrEqual(45);
  });

  it("detects intraday range extremes and computes macro regime & market heat matrix", () => {
    const highPressStock: UnifiedAsset = {
      id: "NASDAQ:AAPL",
      symbol: "AAPL",
      providerSymbol: "AAPL",
      name: "Apple",
      market: "NASDAQ",
      currency: "USD",
      price: 239.8,
      change24h: 3.4,
      volume24h: 55_000_000,
      high24h: 240.0,
      low24h: 231.0,
      sparkline: [232, 235, 238, 239.8],
      updatedAt: Date.now(),
    };

    const rangeSig = detectRangeExtreme(highPressStock, 101, "tr");
    expect(rangeSig).not.toBeNull();
    expect(rangeSig?.kind).toBe("RANGE_EXTREME");
    expect(rangeSig?.shortTag).toBe("ZİRVE");

    const vixLow: UnifiedAsset = {
      id: "INDICES:VIX",
      symbol: "VIX",
      providerSymbol: "^VIX",
      name: "CBOE Volatility",
      market: "INDICES",
      currency: "USD",
      price: 13.5,
      change24h: -5.2,
      volume24h: 0,
      high24h: 14.5,
      low24h: 13.2,
      sparkline: [14.2, 13.5],
      updatedAt: Date.now(),
    };

    const btcUp: UnifiedAsset = {
      id: "CRYPTO:BTC",
      symbol: "BTC",
      providerSymbol: "BTCUSDT",
      name: "Bitcoin",
      market: "CRYPTO",
      currency: "USD",
      price: 92_000,
      change24h: 4.1,
      volume24h: 28_000_000_000,
      high24h: 92_500,
      low24h: 88_000,
      sparkline: [88_500, 90_000, 92_000],
      updatedAt: Date.now(),
    };

    const regime = computeMarketRegime(
      [highPressStock, vixLow, btcUp],
      {
        totalMarketCapUsd: 3_100_000_000_000,
        totalVolume24hUsd: 120_000_000_000,
        btcDominance: 58.2,
        ethDominance: 12.1,
        marketCapChange24h: 3.2,
        momentumScore: 72,
        momentumLabel: "Greed",
        updatedAt: Date.now(),
      },
      "en"
    );
    expect(regime.regime).toBe("risk_on");
    expect(regime.score).toBeGreaterThanOrEqual(60);

    const matrix = computeMarketHeatMatrix(
      [highPressStock, vixLow, btcUp],
      rangeSig ? [rangeSig] : []
    );
    const nasdaqCell = matrix.find((c) => c.market === "NASDAQ");
    expect(nasdaqCell?.signalCount).toBe(1);
    expect(nasdaqCell?.breadthPct).toBe(100);
    expect(regime.pillars).toHaveLength(4);
  });

  it("computes RSI-14, VWAP deviation, momentum ignition, multi-factor confluence, and outlier-resistant market means", () => {
    // Rising 20-bar series with sharp 3-bar ignition thrust at the end
    const klines: KlineBar[] = [];
    for (let i = 0; i < 17; i++) {
      const base = 100 + i * 0.05;
      klines.push({
        time: 1_700_000_000 + i * 3600,
        open: base,
        high: base + 0.3,
        low: base - 0.3,
        close: base + 0.05,
        volume: 1000,
      });
    }
    klines.push(
      { time: 1_700_061_200, open: 100.9, high: 102.6, low: 100.8, close: 102.5, volume: 2200 },
      { time: 1_700_064_800, open: 102.5, high: 104.4, low: 102.4, close: 104.2, volume: 3200 },
      { time: 1_700_068_400, open: 104.2, high: 106.5, low: 104.1, close: 106.4, volume: 5200 }
    );

    const rsi = computeRsi14(klines.map((k) => k.close));
    expect(rsi).not.toBeNull();
    expect(rsi!).toBeGreaterThan(70);

    const ignitingAsset: UnifiedAsset = {
      id: "NASDAQ:META",
      symbol: "META",
      providerSymbol: "META",
      name: "Meta Platforms",
      market: "NASDAQ",
      currency: "USD",
      price: 106.4,
      change24h: 6.4,
      volume24h: 35_000_000,
      high24h: 106.5,
      low24h: 100.0,
      sparkline: klines.map((k) => k.close),
      klines,
      updatedAt: Date.now(),
    };

    const vwapDelta = computeVwapDeltaPct(ignitingAsset);
    expect(vwapDelta).not.toBeNull();
    expect(vwapDelta!).toBeGreaterThan(1.5);

    const ignition = detectMomentumIgnition(ignitingAsset, 101, "en");
    expect(ignition).not.toBeNull();
    expect(ignition?.kind).toBe("MOMENTUM_IGNITION");

    // Multi-factor confluence: RVOL + Ignition + Range Extreme should aggregate & achieve A+ tier
    const scanned = scanMarketAnomalies([ignitingAsset]);
    expect(scanned[0]?.confluences.length).toBeGreaterThanOrEqual(2);
    expect(scanned[0]?.tier).toBe("A+");
    expect(scanned[0]?.quant.sigmaMove).toBeGreaterThan(2.5);

    // Outlier-resistant winsorized mean should clamp a +121% single-coin outlier
    const distorted = winsorizedMean([1.5, 2.0, 1.8, 121.5], 12);
    expect(distorted).toBeLessThan(5);
  });
});

describe("SWR Cache, Cross-Currency FX & Logo Monogram Fallbacks", () => {
  it("deduplicates concurrent upstream requests in SwrMemoryCache", async () => {
    const cache = new SwrMemoryCache(32);
    let calls = 0;

    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 20));
      return { price: 123.45 };
    };

    const [a, b, c] = await Promise.all([
      cache.getOrFetch("k1", 5000, 10000, fetcher),
      cache.getOrFetch("k1", 5000, 10000, fetcher),
      cache.getOrFetch("k1", 5000, 10000, fetcher),
    ]);

    expect(calls).toBe(1);
    expect(a.price).toBe(123.45);
    expect(b.price).toBe(123.45);
    expect(c.price).toBe(123.45);
  });

  it("converts USD <-> TRY accurately and formats micro-cap prices cleanly", () => {
    expect(convertCurrency(100, "USD", "TRY", 36.5)).toBeCloseTo(3650);
    expect(convertCurrency(3650, "TRY", "USD", 36.5)).toBeCloseTo(100);
    expect(formatAssetPrice(0.0000084, "USD")).toBe("$0.0000084");
    expect(formatAssetPrice(59340.73, "USD")).toBe("$59,340.73");
    expect(formatCompactCurrency(1_540_000_000_000, "TRY")).toBe("₺1.54T");
  });

  it("formats every asset class strictly in its own native local currency or quote unit", () => {
    expect(
      formatUnifiedAssetQuote({
        symbol: "ASELS",
        price: 338.25,
        currency: "TRY",
      })
    ).toBe("₺338.25");

    expect(
      formatUnifiedAssetQuote({
        symbol: "AAPL",
        price: 354,
        currency: "USD",
      })
    ).toBe("$354.00");

    expect(
      formatUnifiedAssetQuote({
        symbol: "BTC",
        price: 60216.92,
        currency: "USD",
      })
    ).toBe("$60,216.92");

    expect(
      formatUnifiedAssetQuote({
        symbol: "XU100",
        price: 11180.78,
        currency: "TRY",
        quoteFormat: "points",
      })
    ).toBe("11,180.78");

    expect(
      formatUnifiedAssetQuote({
        symbol: "US10Y",
        price: 4.923,
        currency: "USD",
        quoteFormat: "percent",
      })
    ).toBe("4.92%");

    expect(
      formatUnifiedAssetQuote({
        symbol: "USD/TRY",
        price: 50.8343,
        currency: "TRY",
        quoteFormat: "fx",
        fxPrefix: "₺",
      })
    ).toBe("₺50.83");

    expect(
      formatUnifiedAssetQuote({
        symbol: "EUR/USD",
        price: 1.0911,
        currency: "USD",
        quoteFormat: "fx",
        fxPrefix: "$",
      })
    ).toBe("$1.0911");

    expect(
      formatUnifiedAssetQuote({
        symbol: "USD/JPY",
        price: 159.872,
        currency: "USD",
        quoteFormat: "fx",
        fxPrefix: "¥",
      })
    ).toBe("¥159.87");

    expect(resolveFxPrefix("JPY")).toBe("¥");
    expect(resolveFxPrefix(undefined, "EURGBP")).toBe("£");

    const customFx = resolveAssetSeed("FX:EURJPY");
    expect(customFx.quoteFormat).toBe("fx");
    expect(customFx.fxPrefix).toBe("¥");
    expect(customFx.symbol).toBe("EUR/JPY");

    expect(isNativeOnlyQuoteAsset({ quoteFormat: "points" })).toBe(true);
    expect(isNativeOnlyQuoteAsset({ quoteFormat: "fx" })).toBe(true);
    expect(isNativeOnlyQuoteAsset({ quoteFormat: "percent" })).toBe(true);
    expect(isNativeOnlyQuoteAsset({})).toBe(false);

    expect(getAssetUnitLabel({ symbol: "ASELS", currency: "TRY" }, "tr")).toBe("₺ TRY");
    expect(getAssetUnitLabel({ symbol: "SPX", currency: "USD", quoteFormat: "points" }, "tr")).toBe("puan");
    expect(getAssetUnitLabel({ symbol: "US10Y", currency: "USD", quoteFormat: "percent" }, "en")).toBe("%");
  });

  it("produces deterministic non-empty monogram badges for any ticker", () => {
    const m1 = getDeterministicMonogram("THYAO");
    const m2 = getDeterministicMonogram("THYAO");
    expect(m1.letters).toBe("TH");
    expect(m1.palette.bg).toBe(m2.palette.bg);
  });

  it("ranks positive volatility-adjusted breakouts above crashing tokens in Trending", () => {
    const crashingCoin: UnifiedAsset = {
      id: "CRYPTO:DUMP",
      symbol: "DUMP",
      providerSymbol: "DUMPUSDT",
      name: "DumpToken",
      market: "CRYPTO",
      currency: "USD",
      price: 0.02,
      change24h: -14.5,
      volume24h: 28_000_000,
      high24h: 0.025,
      low24h: 0.019,
      sparkline: [0.024, 0.02],
      updatedAt: Date.now(),
    };

    const surgingStock: UnifiedAsset = {
      id: "NASDAQ:NVDA",
      symbol: "NVDA",
      providerSymbol: "NVDA",
      name: "NVIDIA",
      market: "NASDAQ",
      currency: "USD",
      marketCapUsd: 3_400_000_000_000,
      price: 150,
      change24h: 5.4,
      volume24h: 45_000_000,
      high24h: 151,
      low24h: 142,
      sparkline: [143, 150],
      updatedAt: Date.now(),
    };

    const ranked = rankTrendingAssets(
      [crashingCoin, surgingStock],
      "ALL",
      "momentum",
      new Map()
    );
    expect(ranked[0]?.id).toBe("NASDAQ:NVDA");

    const pullbacks = rankTrendingAssets(
      [crashingCoin, surgingStock],
      "ALL",
      "pullbacks",
      new Map()
    );
    expect(pullbacks[0]?.id).toBe("CRYPTO:DUMP");
  });

  it("models FX 24/5 hours and CME Commodity daily 17:00-18:00 ET maintenance halt", () => {
    // Wednesday 22:30 UTC in winter = Wednesday 17:30 ET (inside CME 17:00-18:00 ET break!)
    const wedMaintenanceUtc = new Date("2026-01-14T22:30:00Z");
    const fxDuringBreak = getMarketSessionInfo("FX", "EURUSD=X", wedMaintenanceUtc);
    const cmeDuringBreak = getMarketSessionInfo("COMMODITY", "GC=F", wedMaintenanceUtc);

    expect(fxDuringBreak.state).toBe("open");
    expect(cmeDuringBreak.state).toBe("closed");
    expect(cmeDuringBreak.countdownMinutes).toBe(30);

    // Saturday 15:00 UTC -> Both FX and Commodity closed, and zero passive session notifications emitted
    const satUtc = new Date("2026-01-17T15:00:00Z");
    expect(getMarketSessionInfo("FX", "EURUSD=X", satUtc).state).toBe("closed");
    expect(getMarketSessionInfo("COMMODITY", "GC=F", satUtc).state).toBe("closed");
    expect(buildExchangeSessionEvents(satUtc, "tr")).toHaveLength(0);

    // Wednesday 14:15 UTC in winter = 09:15 ET (15m before NYSE/NASDAQ open) -> emits genuine opening transition event
    const usOpeningSoonUtc = new Date("2026-01-14T14:15:00Z");
    const transitionEvents = buildExchangeSessionEvents(usOpeningSoonUtc, "en");
    expect(transitionEvents.some((e) => e.id.startsWith("session:us:opening:"))).toBe(true);
  });

  it("associates key benchmark indices with their respective stock tabs without polluting stock-only analytics", () => {
    expect(CATALOG_BY_ID.get("INDICES:XU100")?.categories).toContain("BIST");
    expect(CATALOG_BY_ID.get("INDICES:XBANK")?.categories).toContain("BIST");
    expect(CATALOG_BY_ID.get("INDICES:NDX")?.categories).toContain("NASDAQ");
    expect(CATALOG_BY_ID.get("INDICES:SPX")?.categories).toContain("SP500");
    expect(CATALOG_BY_ID.get("INDICES:VIX")?.categories).toContain("SP500");

    const xu100: UnifiedAsset = {
      id: "INDICES:XU100",
      symbol: "XU100",
      providerSymbol: "XU100.IS",
      name: "BIST 100",
      market: "INDICES",
      categories: ["INDICES", "BIST"],
      currency: "TRY",
      isIndex: true,
      quoteFormat: "points",
      price: 11_200,
      change24h: 3.5,
      volume24h: 0,
      high24h: 11_250,
      low24h: 10_800,
      sparkline: [10_850, 11_200],
      updatedAt: Date.now(),
    };

    const asels: UnifiedAsset = {
      id: "BIST:ASELS",
      symbol: "ASELS",
      providerSymbol: "ASELS.IS",
      name: "Aselsan",
      market: "BIST",
      currency: "TRY",
      price: 120,
      change24h: 2.1,
      volume24h: 15_000_000,
      high24h: 121,
      low24h: 117,
      sparkline: [118, 120],
      updatedAt: Date.now(),
    };

    const bistTrending = rankTrendingAssets(
      [xu100, asels],
      "BIST",
      "momentum",
      new Map()
    );
    expect(bistTrending.map((a) => a.id)).toEqual(["BIST:ASELS"]);
  });
});
