import { globalMarketCache } from "@/lib/cache/swr-cache";

interface TvCapScanResponse {
  data?: Array<{
    s?: string;
    d?: [string, number | null];
  }>;
}

async function scanTradingViewMarketCaps(
  endpoint: string,
  tickers: readonly string[]
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (tickers.length === 0) return map;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0",
      },
      body: JSON.stringify({
        symbols: { tickers, query: { types: [] } },
        columns: ["name", "market_cap_basic"],
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) return map;
    const json = (await res.json()) as TvCapScanResponse;
    for (const row of json.data ?? []) {
      const sym = row.d?.[0]?.toUpperCase();
      const cap = row.d?.[1];
      if (sym && typeof cap === "number" && Number.isFinite(cap) && cap > 0) {
        map.set(sym, cap);
      }
    }
  } catch {
    // Fallback gracefully
  } finally {
    clearTimeout(timer);
  }
  return map;
}

/**
 * Fetches live equity market capitalizations from TradingView scanners
 * (cached 5 minutes in SWR LRU cache) so equity tabs sort by true live Market Cap.
 */
export async function fetchEquityMarketCapsUsd(
  usSymbols: readonly string[],
  bistSymbols: readonly string[],
  fxUsdTry: number
): Promise<ReadonlyMap<string, number>> {
  return globalMarketCache.getOrFetch(
    "equity:mcaps:usd",
    300_000,
    1_800_000,
    async () => {
      const usTickers = usSymbols.flatMap((s) => {
        const clean = s.replace(/-/g, ".").toUpperCase();
        return [`NASDAQ:${clean}`, `NYSE:${clean}`];
      });
      const bistTickers = bistSymbols.map(
        (s) => `BIST:${s.replace(/\.IS$/i, "").toUpperCase()}`
      );

      const [usMap, bistMap] = await Promise.all([
        scanTradingViewMarketCaps(
          "https://scanner.tradingview.com/america/scan",
          usTickers
        ),
        scanTradingViewMarketCaps(
          "https://scanner.tradingview.com/turkey/scan",
          bistTickers
        ),
      ]);

      const combined = new Map<string, number>();
      for (const [sym, capUsd] of usMap) {
        combined.set(sym.replace(/\./g, "-"), capUsd);
        combined.set(sym, capUsd);
      }
      const safeFx = fxUsdTry > 0 ? fxUsdTry : 50;
      for (const [sym, capTry] of bistMap) {
        combined.set(`${sym}.IS`, capTry / safeFx);
      }
      return combined;
    }
  );
}
