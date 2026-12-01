import { globalMarketCache } from "@/lib/cache/swr-cache";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import { resolveFxPrefix } from "@/lib/format/currency";
import type { CurrencyCode, KlineBar, MarketType, UnifiedAsset } from "@/types/market";

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        shortName?: string;
        longName?: string;
        currency?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

interface YahooSearchResponse {
  quotes?: Array<{
    symbol?: string;
    shortname?: string;
    longname?: string;
    quoteType?: string;
    exchange?: string;
  }>;
}

const YAHOO_HOSTS = [
  process.env.YAHOO_FINANCE_URL || "https://query1.finance.yahoo.com",
  "https://query2.finance.yahoo.com",
];

const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Accept: "application/json",
};

async function fetchYahooJson<T>(path: string, timeoutMs = 6500): Promise<T> {
  let lastError: unknown;
  for (const host of YAHOO_HOSTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${host}${path}`, {
        signal: controller.signal,
        headers: REQUEST_HEADERS,
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = new Error(`Yahoo HTTP ${res.status} on ${host}`);
        continue;
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Yahoo Finance upstream unreachable");
}

export async function fetchSingleYahooAsset(
  seed: CatalogAssetSeed
): Promise<UnifiedAsset | null> {
  return globalMarketCache.getOrFetch(
    `yahoo:chart:${seed.providerSymbol}`,
    45_000,
    600_000,
    async () => {
      const encoded = encodeURIComponent(seed.providerSymbol);
      const data = await fetchYahooJson<YahooChartResponse>(
        `/v8/finance/chart/${encoded}?interval=1h&range=5d&includePrePost=false`
      );

      const result = data.chart?.result?.[0];
      const meta = result?.meta;
      if (!meta || typeof meta.regularMarketPrice !== "number") {
        throw new Error(`Missing regularMarketPrice for ${seed.providerSymbol}`);
      }

      const timestamps = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      const opens = quote?.open ?? [];
      const highs = quote?.high ?? [];
      const lows = quote?.low ?? [];
      const closes = quote?.close ?? [];
      const volumes = quote?.volume ?? [];

      // Yahoo quotes US grain & soft futures (ZW=F, ZC=F, KC=F) in US cents ("USX")
      const unitScale = meta.currency === "USX" ? 0.01 : 1;

      const klines: KlineBar[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const c = closes[i];
        if (typeof ts !== "number" || typeof c !== "number" || !Number.isFinite(c)) {
          continue;
        }
        const o = opens[i] ?? c;
        const h = highs[i] ?? c;
        const l = lows[i] ?? c;
        const v = volumes[i] ?? 0;
        klines.push({
          time: ts,
          open: (typeof o === "number" ? o : c) * unitScale,
          high: (typeof h === "number" ? h : c) * unitScale,
          low: (typeof l === "number" ? l : c) * unitScale,
          close: c * unitScale,
          volume: typeof v === "number" ? v : 0,
        });
      }

      const recentKlines = klines.slice(-36);
      const price = meta.regularMarketPrice * unitScale;

      // Prefer previous session close for accurate 24h / daily percentage change
      const rawPrevClose =
        meta.previousClose ??
        meta.chartPreviousClose ??
        undefined;
      const prevClose =
        typeof rawPrevClose === "number"
          ? rawPrevClose * unitScale
          : (recentKlines.length > 1 ? recentKlines[0]?.close : price) ?? price;

      const change24h =
        prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;

      const sparkline =
        recentKlines.length >= 2
          ? recentKlines.map((k) => k.close)
          : [prevClose, price];

      const currency: CurrencyCode =
        meta.currency === "TRY" ||
        seed.market === "BIST" ||
        seed.currency === "TRY"
          ? "TRY"
          : "USD";

      const resolvedFxPrefix =
        seed.quoteFormat === "fx"
          ? seed.fxPrefix ?? resolveFxPrefix(meta.currency, seed.symbol)
          : seed.fxPrefix;

      const resolvedName =
        seed.name !== seed.symbol
          ? seed.name
          : meta.shortName || meta.longName || seed.name;

      return {
        id: seed.id,
        symbol: seed.symbol,
        providerSymbol: seed.providerSymbol,
        tvSymbol: seed.tvSymbol,
        name: resolvedName,
        market: seed.market,
        categories: seed.categories,
        currency,
        isIndex: seed.isIndex,
        quoteFormat: seed.quoteFormat,
        fxPrefix: resolvedFxPrefix,
        price,
        change24h,
        volume24h:
          meta.regularMarketVolume ??
          recentKlines.reduce((acc, b) => acc + b.volume, 0),
        high24h:
          typeof meta.regularMarketDayHigh === "number"
            ? meta.regularMarketDayHigh * unitScale
            : price,
        low24h:
          typeof meta.regularMarketDayLow === "number"
            ? meta.regularMarketDayLow * unitScale
            : price,
        sparkline,
        klines: recentKlines,
        updatedAt: Date.now(),
      };
    }
  );
}

export async function fetchYahooAssetsBatch(
  seeds: readonly CatalogAssetSeed[]
): Promise<UnifiedAsset[]> {
  const concurrency = 10;
  const out: Array<UnifiedAsset | null> = new Array(seeds.length).fill(null);
  let idx = 0;

  async function worker(): Promise<void> {
    while (idx < seeds.length) {
      const current = idx++;
      const seed = seeds[current];
      if (!seed) continue;
      try {
        out[current] = await fetchSingleYahooAsset(seed);
      } catch {
        out[current] = null;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, seeds.length) }, () => worker())
  );

  return out.filter((item): item is UnifiedAsset => item !== null);
}

export async function fetchUsdTryRate(): Promise<number> {
  return globalMarketCache.getOrFetch(
    "yahoo:fx:USDTRY",
    60_000,
    900_000,
    async () => {
      const data = await fetchYahooJson<YahooChartResponse>(
        "/v8/finance/chart/USDTRY=X?interval=1h&range=2d"
      );
      const rate = data.chart?.result?.[0]?.meta?.regularMarketPrice;
      if (typeof rate === "number" && rate > 1) {
        return rate;
      }
      return 50.8;
    }
  );
}

export async function searchYahooAssets(query: string): Promise<CatalogAssetSeed[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  return globalMarketCache.getOrFetch(
    `yahoo:search:${trimmed.toLowerCase()}`,
    60_000,
    300_000,
    async () => {
      const data = await fetchYahooJson<YahooSearchResponse>(
        `/v1/finance/search?q=${encodeURIComponent(trimmed)}&quotesCount=10&newsCount=0`
      );
      const quotes = data.quotes ?? [];
      const results: CatalogAssetSeed[] = [];

      for (const item of quotes) {
        const rawSym = item.symbol?.trim();
        if (!rawSym) continue;
        if (item.quoteType === "CRYPTOCURRENCY") continue; // Handled cleanly via Binance stream

        let market: MarketType = "NASDAQ";
        let currency: CurrencyCode = "USD";
        let displaySym = rawSym;

        if (rawSym.endsWith(".IS") || item.exchange === "IST") {
          market = rawSym.startsWith("X") ? "INDICES" : "BIST";
          currency = "TRY";
          displaySym = rawSym.replace(/\.IS$/, "");
        } else if (rawSym.startsWith("^") || item.quoteType === "INDEX") {
          market = "INDICES";
          displaySym = rawSym.replace(/^\^/, "");
        } else if (rawSym.endsWith("=F")) {
          market = "COMMODITY";
          displaySym = rawSym.replace(/=F$/, "");
        } else if (rawSym.endsWith("=X") || item.quoteType === "CURRENCY") {
          market = "FX";
          displaySym = rawSym.replace(/=X$/, "");
        } else if (item.exchange === "NYQ") {
          market = "SP500";
        } else if (rawSym.includes(".")) {
          continue;
        }

        const id =
          market === "COMMODITY"
            ? `COMMODITY:${rawSym}`
            : `${market}:${displaySym.replace(/^\^/, "")}`;

        const cleanSym = displaySym.replace(/^\^/, "");
        const tvSymbol =
          market === "BIST"
            ? `BIST:${cleanSym}`
            : market === "SP500"
              ? `NYSE:${cleanSym.replace(/-/g, ".")}`
              : market === "FX"
                ? `FX_IDC:${cleanSym.replace(/\//g, "")}`
                : market === "NASDAQ"
                  ? `NASDAQ:${cleanSym}`
                  : cleanSym;

        results.push({
          id,
          symbol: cleanSym,
          providerSymbol: rawSym,
          tvSymbol,
          name: item.shortname || item.longname || displaySym,
          market,
          currency:
            market === "FX" && cleanSym.toUpperCase().endsWith("TRY")
              ? "TRY"
              : currency,
          isIndex: market === "INDICES" ? true : undefined,
          quoteFormat:
            market === "INDICES"
              ? "points"
              : market === "FX"
                ? "fx"
                : undefined,
          fxPrefix:
            market === "FX" ? resolveFxPrefix(undefined, cleanSym) : undefined,
        });
      }

      return results.slice(0, 8);
    }
  );
}

const YAHOO_TF_PARAMS: Record<string, { interval: string; range: string }> = {
  "5m": { interval: "5m", range: "5d" },
  "15m": { interval: "15m", range: "10d" },
  "1h": { interval: "60m", range: "1mo" },
  "4h": { interval: "60m", range: "3mo" },
  "1d": { interval: "1d", range: "1y" },
  "1w": { interval: "1wk", range: "5y" },
};

export async function fetchYahooKlines(
  providerSymbol: string,
  tf = "1h"
): Promise<KlineBar[]> {
  const spec = YAHOO_TF_PARAMS[tf] ?? YAHOO_TF_PARAMS["1h"]!;
  return globalMarketCache.getOrFetch(
    `yahoo:klines:${providerSymbol}:${tf}`,
    45_000,
    600_000,
    async () => {
      const encoded = encodeURIComponent(providerSymbol);
      const data = await fetchYahooJson<YahooChartResponse>(
        `/v8/finance/chart/${encoded}?interval=${spec.interval}&range=${spec.range}&includePrePost=false`
      );
      const result = data.chart?.result?.[0];
      const unitScale = result?.meta?.currency === "USX" ? 0.01 : 1;
      const timestamps = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      const raw: KlineBar[] = [];

      for (let i = 0; i < timestamps.length; i++) {
        const ts = timestamps[i];
        const c = quote?.close?.[i];
        if (typeof ts !== "number" || typeof c !== "number" || !Number.isFinite(c)) {
          continue;
        }
        const o = quote?.open?.[i];
        const h = quote?.high?.[i];
        const l = quote?.low?.[i];
        const v = quote?.volume?.[i];
        raw.push({
          time: ts,
          open: (typeof o === "number" && Number.isFinite(o) ? o : c) * unitScale,
          high: (typeof h === "number" && Number.isFinite(h) ? h : c) * unitScale,
          low: (typeof l === "number" && Number.isFinite(l) ? l : c) * unitScale,
          close: c * unitScale,
          volume: typeof v === "number" && Number.isFinite(v) ? v : 0,
        });
      }

      if (tf !== "4h" || raw.length < 4) {
        return raw.slice(-220);
      }

      // Aggregate 1h Yahoo candles into clean 4-hour institutional candles
      const bucketMap = new Map<number, KlineBar>();
      for (const bar of raw) {
        const bucket = Math.floor(bar.time / (4 * 3600)) * (4 * 3600);
        const existing = bucketMap.get(bucket);
        if (!existing) {
          bucketMap.set(bucket, { ...bar, time: bucket });
        } else {
          bucketMap.set(bucket, {
            time: bucket,
            open: existing.open,
            high: Math.max(existing.high, bar.high),
            low: Math.min(existing.low, bar.low),
            close: bar.close,
            volume: existing.volume + bar.volume,
          });
        }
      }
      return Array.from(bucketMap.values()).slice(-200);
    }
  );
}
