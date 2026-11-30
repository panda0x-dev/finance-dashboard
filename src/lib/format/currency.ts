import type { CurrencyCode, UnifiedAsset } from "@/types/market";

/**
 * Converts a monetary amount between USD and TRY using the live USDTRY=X FX rate.
 */
export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  fxUsdTry: number
): number {
  if (!Number.isFinite(amount)) return 0;
  if (from === to) return amount;
  const safeRate = fxUsdTry > 0 ? fxUsdTry : 36.5;
  return from === "USD" && to === "TRY" ? amount * safeRate : amount / safeRate;
}

/**
 * Formats prices with adaptive decimal precision ($84,210.50, $0.9279, $0.0000084).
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
 * Formats any UnifiedAsset respecting its native quote unit:
 * - Index points (DXY 104.35, VIX 15.20, SPX 7,297.49, XU100 9,840.10) -> no currency symbol
 * - Bond yields (US10Y 4.24%) -> % suffix
 * - FX pairs (EUR/USD 1.0542, USD/TRY ₺50.77, USD/JPY ¥151.40) -> pair-accurate quote format
 * - Priced assets (Crypto, Stocks, Commodities) -> converted to user's selected USD/TRY currency
 */
export function formatUnifiedAssetQuote(
  asset: UnifiedAsset,
  displayCurrency: CurrencyCode,
  fxUsdTry: number
): string {
  if (asset.quoteFormat === "points") {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(asset.price);
  }

  if (asset.quoteFormat === "percent") {
    return `${asset.price.toFixed(2)}%`;
  }

  if (asset.quoteFormat === "fx") {
    const decimals = asset.price < 10 ? 4 : 2;
    const num = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(asset.price);
    return `${asset.fxPrefix ?? ""}${num}`;
  }

  const converted = convertCurrency(
    asset.price,
    asset.currency,
    displayCurrency,
    fxUsdTry
  );
  return formatAssetPrice(converted, displayCurrency);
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

export function formatCompactUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "$0";
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  return `$${value.toFixed(0)}`;
}

export function formatSignedPercent(pct: number): string {
  if (!Number.isFinite(pct)) return "0.00%";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}
