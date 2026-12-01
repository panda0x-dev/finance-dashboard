import type { CurrencyCode, LocaleCode, UnifiedAsset } from "@/types/market";

const FX_SYMBOL_PREFIX_MAP: Readonly<Record<string, string>> = {
  TRY: "₺",
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CNY: "¥",
  CHF: "Fr ",
  CAD: "C$",
  AUD: "A$",
};

/**
 * Resolves a display prefix for an FX quote currency code (e.g. TRY -> "₺", JPY -> "¥").
 */
export function resolveFxPrefix(
  quoteCurrency?: string,
  pairSymbol?: string
): string {
  const cleanCur = quoteCurrency?.trim().toUpperCase();
  if (cleanCur && FX_SYMBOL_PREFIX_MAP[cleanCur]) {
    return FX_SYMBOL_PREFIX_MAP[cleanCur]!;
  }
  const cleanSym = pairSymbol?.replace(/[^A-Z]/gi, "").toUpperCase() ?? "";
  if (cleanSym.length >= 6) {
    const suffix = cleanSym.slice(-3);
    if (FX_SYMBOL_PREFIX_MAP[suffix]) {
      return FX_SYMBOL_PREFIX_MAP[suffix]!;
    }
  }
  return "";
}

/**
 * Returns true when an asset's quote is a non-convertible unit (index points, yield %, or FX rate).
 */
export function isNativeOnlyQuoteAsset(
  asset: Pick<UnifiedAsset, "quoteFormat" | "isIndex">
): boolean {
  return (
    asset.quoteFormat === "points" ||
    asset.quoteFormat === "percent" ||
    asset.quoteFormat === "fx" ||
    Boolean(asset.isIndex)
  );
}

/**
 * Converts a monetary amount between USD and TRY using the live USDTRY=X FX rate.
 * Used strictly for cross-currency Portfolio aggregation and Market Cap reporting.
 */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fxUsdTry: number
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const safeRate = fxUsdTry > 0 ? fxUsdTry : 50.8;
  return from === "USD" && to === "TRY" ? amount * safeRate : amount / safeRate;
}

/**
 * Formats prices with adaptive decimal precision ($84,210.50, $0.9279, $0.0000084, ₺338.25).
 */
export function formatAssetPrice(
  value: number,
  currency: CurrencyCode = "USD"
): string {
  const prefix = currency === "TRY" ? "₺" : "$";
  if (!Number.isFinite(value)) return `${prefix}0.00`;

  const abs = Math.abs(value);
  let minDecimals = 2;
  let maxDecimals = 2;

  if (abs > 0 && abs < 0.0001) {
    minDecimals = 6;
    maxDecimals = 7;
  } else if (abs > 0 && abs < 0.01) {
    minDecimals = 5;
    maxDecimals = 6;
  } else if (abs > 0 && abs < 1.5) {
    minDecimals = 4;
    maxDecimals = 4;
  }

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(value);

  return `${prefix}${formatted}`;
}

/**
 * Formats any numeric price/value in an asset's own native quote unit & local currency:
 * - Index points (DXY 104.35, VIX 15.20, SPX 7,297.49, XU100 11,180.78) -> no currency symbol
 * - Bond yields (US10Y 4.92%) -> % suffix
 * - FX pairs (EUR/USD $1.0911, USD/TRY ₺50.83, USD/JPY ¥159.87) -> pair-accurate quote format
 * - BIST equities -> ₺ TRY; Crypto, US Equities & Commodities -> $ USD
 */
export function formatAssetValue(
  value: number,
  asset: Pick<UnifiedAsset, "currency" | "quoteFormat" | "fxPrefix" | "symbol">
): string {
  if (!Number.isFinite(value)) {
    if (asset.quoteFormat === "percent") return "0.00%";
    if (asset.quoteFormat === "points") return "0.00";
    if (asset.quoteFormat === "fx") return `${asset.fxPrefix ?? ""}0.00`;
    return formatAssetPrice(0, asset.currency);
  }

  if (asset.quoteFormat === "points") {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  if (asset.quoteFormat === "percent") {
    return `${value.toFixed(2)}%`;
  }

  if (asset.quoteFormat === "fx") {
    const decimals = Math.abs(value) < 10 ? 4 : 2;
    const num = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value);
    const prefix = asset.fxPrefix ?? resolveFxPrefix(undefined, asset.symbol);
    return `${prefix}${num}`;
  }

  return formatAssetPrice(value, asset.currency);
}

/**
 * Formats a UnifiedAsset's live quote strictly in its own native local currency / unit.
 */
export function formatUnifiedAssetQuote(
  asset: Pick<
    UnifiedAsset,
    "price" | "currency" | "quoteFormat" | "fxPrefix" | "symbol"
  >
): string {
  return formatAssetValue(asset.price, asset);
}

/**
 * Short human-readable unit badge for inputs (e.g. Price Alerts): "$ USD", "₺ TRY", "pts"/"puan", "%", "¥".
 */
export function getAssetUnitLabel(
  asset: Pick<UnifiedAsset, "currency" | "quoteFormat" | "fxPrefix" | "symbol">,
  locale: LocaleCode = "en"
): string {
  if (asset.quoteFormat === "points") {
    return locale === "tr" ? "puan" : "pts";
  }
  if (asset.quoteFormat === "percent") {
    return "%";
  }
  if (asset.quoteFormat === "fx") {
    const prefix = (
      asset.fxPrefix ?? resolveFxPrefix(undefined, asset.symbol)
    ).trim();
    return prefix || "FX";
  }
  return asset.currency === "TRY" ? "₺ TRY" : "$ USD";
}

export function formatMoney(
  value: number,
  currency: CurrencyCode = "USD",
  showSign = false
): string {
  const sym = currency === "TRY" ? "₺" : "$";
  if (!Number.isFinite(value)) return `${sym}0.00`;

  const sign = value < 0 ? "-" : showSign && value > 0 ? "+" : "";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));

  return `${sign}${sym}${formatted}`;
}

export function formatCompactCurrency(
  value: number,
  currency: CurrencyCode = "USD"
): string {
  const sym = currency === "TRY" ? "₺" : "$";
  if (!Number.isFinite(value) || value <= 0) return `${sym}0`;
  if (value >= 1e12) return `${sym}${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `${sym}${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${sym}${(value / 1e6).toFixed(2)}M`;
  return `${sym}${value.toFixed(0)}`;
}

export function formatCompactUsd(value: number): string {
  return formatCompactCurrency(value, "USD");
}

export function formatSignedPercent(pct: number): string {
  if (!Number.isFinite(pct)) return "0.00%";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}
