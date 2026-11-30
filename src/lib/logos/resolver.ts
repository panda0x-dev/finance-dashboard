import { CATALOG_BY_ID } from "@/lib/catalog/default-assets";
import type { MarketType } from "@/types/market";

export interface MonogramPalette {
  readonly bg: string;
  readonly fg: string;
}

const FX_FLAG_BY_SYMBOL: Readonly<Record<string, string>> = {
  DXY: "US",
  "USD/TRY": "US",
  "EUR/TRY": "EU",
  "GBP/TRY": "GB",
  "CHF/TRY": "CH",
  "EUR/USD": "EU",
  "GBP/USD": "GB",
  "USD/JPY": "JP",
  "USD/CHF": "CH",
  "AUD/USD": "AU",
  "USD/CAD": "CA",
  "USD/CNY": "CN",
  "EUR/GBP": "EU",
};

/**
 * Deterministic pleasant hue from a string (matching crypto-dashboard-v3's monogram aesthetic).
 */
export function hueFromString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) % 360;
  }
  return h;
}

export function monogramColors(seed: string): MonogramPalette {
  const hue = hueFromString(seed);
  return {
    bg: `hsl(${hue} 45% 92%)`,
    fg: `hsl(${hue} 55% 36%)`,
  };
}

export function computeMonogramInitials(symbol: string, name?: string): string {
  const clean = symbol.replace(/[^A-Za-z0-9]/g, "");
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  if (name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2 && parts[0]?.[0] && parts[1]?.[0]) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    if (name.length >= 2) return name.slice(0, 2).toUpperCase();
  }
  return clean.toUpperCase() || "PX";
}

export function getDeterministicMonogram(symbol: string): {
  letters: string;
  palette: MonogramPalette;
} {
  return {
    letters: computeMonogramInitials(symbol),
    palette: monogramColors(symbol),
  };
}

/**
 * Ordered logo candidate URLs matching crypto-dashboard-v3's proven pipeline:
 * - Crypto: CoinCap @2x PNG -> jsDelivr 128px PNG -> Monogram
 * - US & BIST Equities: Parqet full-bleed SVG -> Server TradingView logoid SVG -> FMP PNG -> Monogram
 * - Indices: Clean crisp monogram badge (matching ND / SP in reference UI)
 * - FX: Official TradingView circular country flag SVG -> Monogram
 */
export function getAssetLogoCandidates(
  assetId: string,
  symbol: string,
  market: MarketType
): string[] {
  const seed = CATALOG_BY_ID.get(assetId);
  const providerSym = seed?.providerSymbol ?? symbol;

  // Benchmark indices render crisp monogram chips directly (ND, SP, DJ, XU...)
  if (
    seed?.isIndex ||
    market === "INDICES" ||
    providerSym.startsWith("^") ||
    /^X[A-Z0-9]+\.IS$/.test(providerSym)
  ) {
    return [];
  }

  if (market === "COMMODITY") {
    return [];
  }

  if (market === "FX") {
    const flagCode = FX_FLAG_BY_SYMBOL[symbol.toUpperCase()];
    if (flagCode) {
      return [`https://s3-symbol-logo.tradingview.com/country/${flagCode}.svg`];
    }
    return [];
  }

  if (market === "CRYPTO") {
    const base = symbol
      .toUpperCase()
      .replace(/(USDT|USDC|FDUSD|BUSD)$/, "")
      .toLowerCase();
    return [
      `https://assets.coincap.io/assets/icons/${base}@2x.png`,
      `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${base}.png`,
    ];
  }

  if (market === "NASDAQ" || market === "SP500" || market === "BIST") {
    const up = providerSym.toUpperCase();
    const isBist = market === "BIST" || up.endsWith(".IS");
    const bistPair = isBist && !up.endsWith(".IS") ? `${up}.IS` : up;
    const bare = up.replace(/\.IS$/i, "").replace(/\./g, "-");

    const list: Array<string | undefined> = [
      isBist
        ? `https://assets.parqet.com/logos/symbol/${bistPair}?format=svg`
        : `https://assets.parqet.com/logos/symbol/${bare}?format=svg`,
      `/api/stock-logo?symbol=${encodeURIComponent(isBist ? bistPair : bare)}`,
      isBist
        ? undefined
        : `https://financialmodelingprep.com/image-stock/${bare}.png`,
    ];

    return list.filter((u): u is string => Boolean(u));
  }

  return [];
}
