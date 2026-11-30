import { describe, expect, it } from "vitest";
import { buildSmoothSpline } from "@/lib/math/spline";
import {
  detectMarketDivergence,
  detectRvolAnomaly,
  detectVolatilityBreakout,
  isNotableAssetSurge,
  scanMarketAnomalies,
} from "@/lib/pulse-radar/engine";
import { SwrMemoryCache } from "@/lib/cache/swr-cache";
import { convertCurrency, formatAssetPrice } from "@/lib/format/currency";
import { getDeterministicMonogram } from "@/lib/logos/resolver";
import { getMarketSessionInfo } from "@/lib/pulse-radar/sessions";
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

    // Saturday 15:00 UTC -> Both FX and Commodity closed
    const satUtc = new Date("2026-01-17T15:00:00Z");
    expect(getMarketSessionInfo("FX", "EURUSD=X", satUtc).state).toBe("closed");
    expect(getMarketSessionInfo("COMMODITY", "GC=F", satUtc).state).toBe("closed");
  });
});
