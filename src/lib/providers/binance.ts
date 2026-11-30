import { globalMarketCache } from "@/lib/cache/swr-cache";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import type { KlineBar, UnifiedAsset } from "@/types/market";

interface Binance24hrTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  quoteVolume: string;
  highPrice: string;
  lowPrice: string;
}

type RawBinanceKline = [
  number, // Open time
  string, // Open
  string, // High
  string, // Low
  string, // Close
  string, // Volume
  number, // Close time
  string, // Quote asset volume
  ...unknown[]
];

const BINANCE_ENDPOINTS = [
  process.env.BINANCE_REST_URL || "https://data-api.binance.vision",
  "https://api.binance.com",
  "https://api1.binance.com",
  "https://api3.binance.com",
];

const EXCLUDED_BASES = new Set([
  "USDC",
  "FDUSD",
  "TUSD",
  "USDP",
  "DAI",
  "BUSD",
  "EUR",
  "GBP",
  "TRY",
  "PAXG",
  "WBTC",
]);

async function fetchBinanceJson<T>(path: string, timeoutMs = 6000): Promise<T> {
  let lastError: unknown;

  for (const base of BINANCE_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}${path}`, {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = new Error(`Binance HTTP ${res.status} from ${base}`);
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
    : new Error("All Binance public endpoints failed");
}

export async function fetchAllBinanceTickers(): Promise<Map<string, Binance24hrTicker>> {
  return globalMarketCache.getOrFetch(
    "binance:ticker24h:all",
    8_000,
    60_000,
    async () => {
      const list = await fetchBinanceJson<Binance24hrTicker[]>("/api/v3/ticker/24hr");
      const map = new Map<string, Binance24hrTicker>();
      for (const item of list) {
        if (item.symbol.endsWith("USDT")) {
          map.set(item.symbol, item);
        }
      }
      return map;
    }
  );
}

export async function fetchBinanceKlines(
  providerSymbol: string,
  interval = "1h",
  limit = 36
): Promise<KlineBar[]> {
  return globalMarketCache.getOrFetch(
    `binance:klines:${providerSymbol}:${interval}:${limit}`,
    45_000,
    300_000,
    async () => {
      const raw = await fetchBinanceJson<RawBinanceKline[]>(
        `/api/v3/klines?symbol=${encodeURIComponent(providerSymbol)}&interval=${interval}&limit=${limit}`,
        5000
      );
      return raw.map((row) => ({
        time: Math.floor(row[0] / 1000),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
        volume: Number(row[7]) || Number(row[5]), // Prefer quote USDT volume for apples-to-apples scale
      }));
    }
  );
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor++;
      const current = items[idx];
      if (current !== undefined) {
        results[idx] = await worker(current);
      }
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => next()
  );
  await Promise.all(runners);
  return results;
}

async function fetchCoinGeckoTrendingBases(): Promise<Set<string>> {
  return globalMarketCache.getOrFetch(
    "coingecko:trending:bases",
    180_000,
    900_000,
    async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(
          "https://api.coingecko.com/api/v3/search/trending",
          {
            signal: controller.signal,
            headers: { Accept: "application/json" },
            cache: "no-store",
          }
        );
        clearTimeout(timer);
        if (!res.ok) return new Set<string>();
        const json = (await res.json()) as {
          coins?: Array<{ item?: { symbol?: string } }>;
        };
        const out = new Set<string>();
        for (const entry of json.coins ?? []) {
          const sym = entry.item?.symbol?.trim().toUpperCase();
          if (sym && !EXCLUDED_BASES.has(sym)) {
            out.add(sym);
          }
        }
        return out;
      } catch {
        return new Set<string>();
      }
    }
  );
}

export async function fetchUnifiedCryptoAssets(
  seeds: readonly CatalogAssetSeed[]
): Promise<{ assets: UnifiedAsset[]; trendingExtras: UnifiedAsset[] }> {
  const [tickerMap, cgTrendingBases] = await Promise.all([
    fetchAllBinanceTickers(),
    fetchCoinGeckoTrendingBases(),
  ]);
  const now = Date.now();

  const trackedSymbols = new Set(seeds.map((s) => s.providerSymbol));

  // Discover liquid momentum breakouts + CoinGecko trending coins + liquid pullbacks
  const dynamicMovers: CatalogAssetSeed[] = [];
  const chosenSymbols = new Set<string>();
  const gainersPool: Binance24hrTicker[] = [];
  const losersPool: Binance24hrTicker[] = [];

  for (const ticker of tickerMap.values()) {
    if (trackedSymbols.has(ticker.symbol)) continue;
    const base = ticker.symbol.slice(0, -4);
    if (
      EXCLUDED_BASES.has(base) ||
      base.endsWith("UP") ||
      base.endsWith("DOWN") ||
      base.endsWith("BULL") ||
      base.endsWith("BEAR")
    ) {
      continue;
    }
    const vol = Number(ticker.quoteVolume);
    const price = Number(ticker.lastPrice);
    const chg = Number(ticker.priceChangePercent);
    if (price <= 0) continue;

    // 1. CoinGecko global trending coins with healthy Binance liquidity ($12M+)
    if (cgTrendingBases.has(base) && vol >= 12_000_000 && chg > -5) {
      if (!chosenSymbols.has(ticker.symbol) && dynamicMovers.length < 3) {
        chosenSymbols.add(ticker.symbol);
        dynamicMovers.push({
          id: `CRYPTO:${base}`,
          symbol: base,
          providerSymbol: ticker.symbol,
          tvSymbol: `BINANCE:${ticker.symbol}`,
          name: base,
          market: "CRYPTO",
          currency: "USD",
        });
      }
    }

    // 2. High-liquidity ($25M+ 24h USDT volume) genuine breakout gainers & pullbacks
    if (vol >= 25_000_000) {
      if (chg >= 2.0) gainersPool.push(ticker);
      else if (chg <= -2.5) losersPool.push(ticker);
    }
  }

  gainersPool.sort((a, b) => {
    const scoreA =
      Number(a.priceChangePercent) *
      Math.pow(Math.log10(Math.max(100, Number(a.quoteVolume))), 1.35);
    const scoreB =
      Number(b.priceChangePercent) *
      Math.pow(Math.log10(Math.max(100, Number(b.quoteVolume))), 1.35);
    return scoreB - scoreA;
  });

  losersPool.sort(
    (a, b) => Number(a.priceChangePercent) - Number(b.priceChangePercent)
  );

  for (const mover of [...gainersPool.slice(0, 5), ...losersPool.slice(0, 2)]) {
    if (chosenSymbols.has(mover.symbol) || dynamicMovers.length >= 8) continue;
    chosenSymbols.add(mover.symbol);
    const base = mover.symbol.slice(0, -4);
    dynamicMovers.push({
      id: `CRYPTO:${base}`,
      symbol: base,
      providerSymbol: mover.symbol,
      tvSymbol: `BINANCE:${mover.symbol}`,
      name: base,
      market: "CRYPTO",
      currency: "USD",
    });
  }

  const allSeeds = [...seeds, ...dynamicMovers];

  const hydrated = await mapWithConcurrency(allSeeds, 8, async (seed) => {
    const ticker = tickerMap.get(seed.providerSymbol);
    if (!ticker) return null;

    let klines: KlineBar[] = [];
    try {
      klines = await fetchBinanceKlines(seed.providerSymbol, "1h", 36);
    } catch {
      klines = [];
    }

    const price = Number(ticker.lastPrice);
    const sparkline =
      klines.length >= 2
        ? klines.map((k) => k.close)
        : [price * (1 - Number(ticker.priceChangePercent) / 200), price];

    const unified: UnifiedAsset = {
      id: seed.id,
      symbol: seed.symbol,
      providerSymbol: seed.providerSymbol,
      tvSymbol: seed.tvSymbol,
      name: seed.name,
      market: "CRYPTO",
      categories: seed.categories,
      currency: "USD",
      price,
      change24h: Number(ticker.priceChangePercent),
      volume24h: Number(ticker.quoteVolume),
      high24h: Number(ticker.highPrice),
      low24h: Number(ticker.lowPrice),
      sparkline,
      klines,
      updatedAt: now,
    };

    return unified;
  });

  const valid = hydrated.filter((item): item is UnifiedAsset => item !== null);
  const seedIds = new Set(seeds.map((s) => s.id));

  return {
    assets: valid.filter((a) => seedIds.has(a.id)),
    trendingExtras: valid.filter((a) => !seedIds.has(a.id)),
  };
}

export async function searchBinanceAssets(query: string): Promise<CatalogAssetSeed[]> {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const tickerMap = await fetchAllBinanceTickers();
  const matches: { seed: CatalogAssetSeed; vol: number }[] = [];

  for (const ticker of tickerMap.values()) {
    const base = ticker.symbol.slice(0, -4);
    if (EXCLUDED_BASES.has(base)) continue;
    if (base.includes(q)) {
      matches.push({
        seed: {
          id: `CRYPTO:${base}`,
          symbol: base,
          providerSymbol: ticker.symbol,
          tvSymbol: `BINANCE:${ticker.symbol}`,
          name: base,
          market: "CRYPTO",
          currency: "USD",
        },
        vol: Number(ticker.quoteVolume),
      });
    }
  }

  matches.sort((a, b) => {
    if (a.seed.symbol === q) return -1;
    if (b.seed.symbol === q) return 1;
    return b.vol - a.vol;
  });

  return matches.slice(0, 8).map((m) => m.seed);
}
