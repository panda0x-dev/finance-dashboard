"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  BellPlus,
  Star,
  Plus,
  X,
  Check,
  Radio,
  CandlestickChart,
  TrendingUp,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import {
  TradingViewChartPanel,
  type TvChartStyle,
} from "@/components/dashboard/TradingViewChartPanel";
import { resolveTradingViewSymbol } from "@/lib/catalog/default-assets";
import {
  convertCurrency,
  formatAssetPrice,
  formatCompactUsd,
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import { localizeAssetName } from "@/lib/i18n/translations";
import {
  formatCountdownShort,
  getMarketSessionInfo,
} from "@/lib/pulse-radar/sessions";
import type {
  CurrencyCode,
  KlineBar,
  PriceAlertCondition,
} from "@/types/market";

type TimeframeKey = "5m" | "15m" | "1h" | "4h" | "1d" | "1w";
type ViewMode = TvChartStyle | "tv_embed";

const TF_ITEMS: readonly { key: TimeframeKey; en: string; tr: string }[] = [
  { key: "5m", en: "5m", tr: "5dk" },
  { key: "15m", en: "15m", tr: "15dk" },
  { key: "1h", en: "1H", tr: "1S" },
  { key: "4h", en: "4H", tr: "4S" },
  { key: "1d", en: "1D", tr: "1G" },
  { key: "1w", en: "1W", tr: "1H" },
];

const TV_INTERVAL_MAP: Record<TimeframeKey, string> = {
  "5m": "5",
  "15m": "15",
  "1h": "60",
  "4h": "240",
  "1d": "D",
  "1w": "W",
};

export function AssetDetailModal() {
  const {
    t,
    detailAssetId,
    setDetailAssetId,
    assetsById,
    anomalyByAssetId,
    activeAlertsByAssetId,
    fxUsdTry,
    nowClock,
    preferences,
    toggleWatchlistAsset,
    addPriceAlert,
    removePriceAlert,
    setActiveTab,
  } = useTerminal();

  const [mounted, setMounted] = useState(false);
  const [timeframe, setTimeframe] = useState<TimeframeKey>("1h");
  const [viewMode, setViewMode] = useState<ViewMode>("candles");
  const [fetchedBars, setFetchedBars] = useState<readonly KlineBar[]>([]);
  const [loadingBars, setLoadingBars] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertCondition, setAlertCondition] =
    useState<PriceAlertCondition>("above");
  const [alertPriceStr, setAlertPriceStr] = useState("");
  const [alertCurrency, setAlertCurrency] = useState<CurrencyCode>("USD");

  useEffect(() => {
    setMounted(true);
  }, []);

  const asset = detailAssetId ? assetsById.get(detailAssetId) : undefined;
  const anomaly = detailAssetId
    ? anomalyByAssetId.get(detailAssetId)
    : undefined;
  const tvSymbol = asset ? resolveTradingViewSymbol(asset) : "";
  const isTr = preferences.locale === "tr";

  useEffect(() => {
    if (!detailAssetId) return;
    setTimeframe("1h");
    setViewMode("candles");
    setAlertOpen(false);
  }, [detailAssetId]);

  useEffect(() => {
    if (!detailAssetId) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailAssetId(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onEsc);
    };
  }, [detailAssetId, setDetailAssetId]);

  // Fetch multi-timeframe OHLCV candlesticks via cached /api/market/klines
  useEffect(() => {
    if (!detailAssetId) {
      setFetchedBars([]);
      return;
    }
    let cancelled = false;
    setLoadingBars(true);

    void fetch(
      `/api/market/klines?id=${encodeURIComponent(detailAssetId)}&tf=${timeframe}`
    )
      .then((res) => (res.ok ? res.json() : { bars: [] }))
      .then((json: { bars?: KlineBar[] }) => {
        if (!cancelled) {
          setFetchedBars(json.bars ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setFetchedBars([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBars(false);
      });

    return () => {
      cancelled = true;
    };
  }, [detailAssetId, timeframe]);

  const activeBars = useMemo<readonly KlineBar[]>(() => {
    if (fetchedBars.length >= 2) return fetchedBars;
    if (asset?.klines && asset.klines.length >= 2) return asset.klines;
    if (asset && asset.sparkline.length >= 2) {
      const nowSec = Math.floor(Date.now() / 1000);
      return asset.sparkline.map((v, idx) => ({
        time: nowSec - (asset.sparkline.length - idx) * 3600,
        open: idx > 0 ? (asset.sparkline[idx - 1] ?? v) : v,
        high: v * 1.0015,
        low: v * 0.9985,
        close: v,
        volume: 0,
      }));
    }
    return [];
  }, [fetchedBars, asset]);

  if (!mounted || !asset) return null;

  const positive = asset.change24h >= 0;
  const inWatchlist = preferences.watchlistIds.includes(asset.id);
  const localizedName = localizeAssetName(asset.name, preferences.locale);
  const session = getMarketSessionInfo(
    asset.market,
    asset.providerSymbol,
    nowClock
  );

  const sessionDotColor =
    session.state === "open"
      ? "bg-[#22c55e]"
      : session.state === "pre"
        ? "bg-[#f59e0b]"
        : "bg-[#ef4444]";

  const sessionText =
    session.state === "open"
      ? session.is24h
        ? `24/7 ${t.marketOpen}`
        : session.countdownMinutes
          ? `${t.marketOpen} · ${t.closesIn} ${formatCountdownShort(session.countdownMinutes, preferences.locale)}`
          : t.marketOpen
      : session.state === "pre"
        ? `${t.preMarket}${session.countdownMinutes ? ` · ${t.opensIn} ${formatCountdownShort(session.countdownMinutes, preferences.locale)}` : ""}`
        : `${t.marketClosed}${session.countdownMinutes ? ` · ${t.opensIn} ${formatCountdownShort(session.countdownMinutes, preferences.locale)}` : ""}`;

  // Convert chart bar prices to match user's selected $ / ₺ display currency
  const priceMultiplier =
    asset.quoteFormat === "points" || asset.quoteFormat === "fx" || asset.isIndex
      ? 1
      : convertCurrency(1, asset.currency, preferences.displayCurrency, fxUsdTry);

  const formatQuote = (convertedValue: number) => {
    const rawEquivalent =
      priceMultiplier > 0 ? convertedValue / priceMultiplier : convertedValue;
    return formatUnifiedAssetQuote(
      { ...asset, price: rawEquivalent },
      preferences.displayCurrency,
      fxUsdTry
    );
  };

  const tvEmbedUrl = `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tvSymbol)}&interval=${TV_INTERVAL_MAP[timeframe]}&theme=${preferences.theme}&style=1&locale=${preferences.locale}&hide_side_toolbar=0&allow_symbol_change=1&saveimage=0`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={localizedName}
      onClick={(e) => {
        if (e.target === e.currentTarget) setDetailAssetId(null);
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-2.5 backdrop-blur-xs sm:p-5"
    >
      <div
        style={{
          background: "var(--bg-modal)",
          borderColor: "var(--border-rail)",
        }}
        className="flex h-[88dvh] max-h-[820px] min-h-[500px] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border shadow-2xl sm:h-[84dvh]"
      >
        {/* 1. Top Identity & Actions Bar */}
        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <AssetLogo
              assetId={asset.id}
              symbol={asset.symbol}
              name={localizedName}
              market={asset.market}
              size={40}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-[var(--text-primary)] sm:text-lg">
                  {localizedName}
                </h2>
                <span className="zen-rail-inner num rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-secondary)]">
                  {tvSymbol}
                </span>
              </div>

              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${sessionDotColor}`}
                />
                <span className="num truncate">{sessionText}</span>
              </div>
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!alertOpen) {
                  const cur: CurrencyCode =
                    asset.market === "BIST"
                      ? "TRY"
                      : preferences.displayCurrency;
                  setAlertCurrency(cur);
                  const liveConv = convertCurrency(
                    asset.price,
                    asset.currency,
                    cur,
                    fxUsdTry
                  );
                  const suggested = liveConv * 1.02;
                  setAlertPriceStr(
                    suggested < 1
                      ? suggested.toPrecision(4)
                      : suggested.toFixed(2)
                  );
                  setAlertCondition("above");
                }
                setAlertOpen((v) => !v);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                alertOpen
                  ? "zen-pill-active"
                  : "zen-btn-subtle"
              }`}
            >
              <BellPlus
                className={`h-3.5 w-3.5 ${
                  (activeAlertsByAssetId.get(asset.id)?.length ?? 0) > 0
                    ? "text-[var(--color-up)]"
                    : ""
                }`}
              />
              <span className="hidden sm:inline">{t.detailSetAlert}</span>
              {(activeAlertsByAssetId.get(asset.id)?.length ?? 0) > 0 && (
                <span className="num text-[11px] text-[var(--color-up)]">
                  {activeAlertsByAssetId.get(asset.id)!.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleWatchlistAsset(asset.id)}
              className="zen-btn-subtle inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors"
            >
              {inWatchlist ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--color-up)]" />
                  <span className="hidden sm:inline">
                    {t.detailPinnedWatchlist}
                  </span>
                </>
              ) : (
                <>
                  <Star className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {t.detailPinWatchlist}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setDetailAssetId(null);
                setActiveTab("portfolio");
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent-indigo)] px-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.detailAddToPortfolio}</span>
            </button>

            <a
              href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol)}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open on TradingView.com"
              className="zen-btn-subtle hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setDetailAssetId(null)}
              aria-label="Close modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Inline 1-Click Price Alert Bar */}
        {alertOpen && (
          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="flex flex-wrap items-center justify-between gap-2.5 border-b bg-[var(--bg-rail-inner)]/55 px-4 py-2 text-xs sm:px-5"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = Number(alertPriceStr);
                if (!Number.isFinite(target) || target <= 0) return;
                addPriceAlert({
                  assetId: asset.id,
                  symbol: asset.symbol,
                  name: asset.name,
                  market: asset.market,
                  condition: alertCondition,
                  targetPrice: target,
                  currency: alertCurrency,
                });
                setAlertOpen(false);
              }}
              className="flex flex-wrap items-center gap-1.5"
            >
              <div className="flex h-7 items-center gap-0.5 rounded-lg p-0.5">
                {(
                  [
                    ["above", t.notifAlertAbove],
                    ["below", t.notifAlertBelow],
                  ] as const
                ).map(([cond, label]) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setAlertCondition(cond)}
                    className={`h-full rounded-md px-2 text-[11px] font-medium ${
                      alertCondition === cond
                        ? cond === "above"
                          ? "zen-pill-active text-[var(--color-up)]"
                          : "zen-pill-active text-[var(--color-down)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <input
                type="number"
                step="any"
                min="0"
                required
                value={alertPriceStr}
                onChange={(e) => setAlertPriceStr(e.target.value)}
                placeholder={t.notifAlertTargetPlaceholder}
                style={{
                  background: "var(--bg-input)",
                  borderColor: "var(--border-input)",
                }}
                className="num h-7 w-28 rounded-lg border px-2 text-xs text-[var(--text-primary)] focus:outline-none"
              />

              <button
                type="button"
                onClick={() =>
                  setAlertCurrency((c) => (c === "USD" ? "TRY" : "USD"))
                }
                className="zen-btn-subtle num h-7 rounded-lg px-2 text-[11px] font-medium"
              >
                {alertCurrency === "USD" ? "$ USD" : "₺ TRY"}
              </button>

              <button
                type="submit"
                className="h-7 rounded-lg bg-[var(--accent-indigo)] px-3 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                {t.notifSetAlert}
              </button>
            </form>

            {(activeAlertsByAssetId.get(asset.id)?.length ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeAlertsByAssetId.get(asset.id)!.map((al) => (
                  <span
                    key={al.id}
                    className="num inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-btn-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-primary)]"
                  >
                    <span
                      className={
                        al.condition === "above"
                          ? "text-[var(--color-up)]"
                          : "text-[var(--color-down)]"
                      }
                    >
                      {al.condition === "above" ? "≥" : "≤"}
                    </span>
                    <span>{formatAssetPrice(al.targetPrice, al.currency)}</span>
                    <button
                      type="button"
                      onClick={() => removePriceAlert(al.id)}
                      aria-label="Remove alert"
                      className="text-[var(--text-muted)] hover:text-[var(--color-down)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. Live Quote + Key Market Stats + Timeframe & TradingView Mode Bar */}
        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-5"
        >
          {/* Price + Telemetry */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-baseline gap-2.5">
              <span className="num text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                {formatUnifiedAssetQuote(
                  asset,
                  preferences.displayCurrency,
                  fxUsdTry
                )}
              </span>
              <span
                className={`num rounded-md px-1.5 py-0.5 text-xs font-semibold ${
                  positive
                    ? "bg-[#22c55e]/12 text-[var(--color-up)]"
                    : "bg-[#ef4444]/12 text-[var(--color-down)]"
                }`}
              >
                {positive ? "↗ " : "↘ "}
                {formatSignedPercent(asset.change24h)}
              </span>
            </div>

            <div className="hidden items-center gap-4 border-l border-[var(--border-subtle)] pl-4 md:flex">
              {asset.marketCapUsd && asset.marketCapUsd > 0 ? (
                <div>
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                    {t.detailMktCap}
                  </div>
                  <div className="num text-xs font-semibold text-[var(--text-primary)]">
                    {formatCompactUsd(asset.marketCapUsd)}
                  </div>
                </div>
              ) : null}

              <div>
                <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.detailLow24h} / {t.detailHigh24h}
                </div>
                <div className="num text-xs font-semibold text-[var(--text-primary)]">
                  {formatUnifiedAssetQuote(
                    { ...asset, price: asset.low24h },
                    preferences.displayCurrency,
                    fxUsdTry
                  )}{" "}
                  <span className="text-[var(--text-muted)]">—</span>{" "}
                  {formatUnifiedAssetQuote(
                    { ...asset, price: asset.high24h },
                    preferences.displayCurrency,
                    fxUsdTry
                  )}
                </div>
              </div>

              {asset.volume24h > 0 ? (
                <div className="hidden lg:block">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--text-muted)]">
                    {t.detailVolume24h}
                  </div>
                  <div className="num text-xs font-semibold text-[var(--text-primary)]">
                    {asset.market === "CRYPTO"
                      ? formatCompactUsd(asset.volume24h)
                      : asset.volume24h.toLocaleString("en-US", {
                          notation: "compact",
                          maximumFractionDigits: 1,
                        })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Timeframe & Chart Mode Segmented Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="zen-rail-inner flex items-center gap-0.5 rounded-lg p-0.5">
              {TF_ITEMS.map((item) => {
                const active = timeframe === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTimeframe(item.key)}
                    className={`num h-6.5 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                      active
                        ? "zen-pill-active shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isTr ? item.tr : item.en}
                  </button>
                );
              })}
            </div>

            <div className="zen-rail-inner flex items-center gap-0.5 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("candles")}
                className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                  viewMode === "candles"
                    ? "zen-pill-active shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <CandlestickChart className="h-3 w-3" />
                <span>{isTr ? "Mum" : "Candles"}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("area")}
                className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                  viewMode === "area"
                    ? "zen-pill-active shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <TrendingUp className="h-3 w-3" />
                <span>{isTr ? "Alan" : "Area"}</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("tv_embed")}
                className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                  viewMode === "tv_embed"
                    ? "zen-pill-active shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>TradingView</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Optional Active Pulse Radar Signal Strip */}
        {anomaly && (
          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="flex flex-wrap items-center justify-between gap-2 border-b bg-[var(--bg-rail-inner)]/65 px-4 py-1.5 text-xs sm:px-5"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Radio
                className={`h-3.5 w-3.5 shrink-0 ${
                  anomaly.direction === "bearish"
                    ? "text-[var(--color-down)]"
                    : "text-[var(--color-up)]"
                }`}
              />
              <span
                className={`num shrink-0 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold leading-none ${
                  anomaly.direction === "bearish"
                    ? "border-[#ef4444]/25 bg-[#ef4444]/12 text-[var(--color-down)]"
                    : "border-[#22c55e]/25 bg-[#22c55e]/12 text-[var(--color-up)]"
                }`}
              >
                {anomaly.shortTag || anomaly.metricLabel}
              </span>
              {(anomaly.confluences ?? []).slice(1).map((c) => (
                <span
                  key={c.kind}
                  className="zen-rail-inner num shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium leading-none text-[var(--text-secondary)]"
                >
                  +{c.shortTag}
                </span>
              ))}
              <span className="truncate text-[var(--text-secondary)]">
                {anomaly.summary}
              </span>
            </div>

            <div className="num flex shrink-0 flex-wrap items-center gap-2.5 text-[11px] text-[var(--text-muted)]">
              {anomaly.quant && (
                <>
                  <span>
                    {anomaly.quant.sigmaMove >= 0 ? "+" : ""}
                    {anomaly.quant.sigmaMove.toFixed(1)}σ
                  </span>
                  {anomaly.quant.rsi14 !== null && (
                    <span
                      className={
                        anomaly.quant.overextended ? "text-[#f59e0b]" : ""
                      }
                    >
                      RSI {anomaly.quant.rsi14}
                    </span>
                  )}
                  {anomaly.quant.vwapDeltaPct !== null && (
                    <span
                      className={
                        anomaly.quant.vwapDeltaPct >= 0
                          ? "text-[var(--color-up)]"
                          : "text-[var(--color-down)]"
                      }
                    >
                      VWAP {anomaly.quant.vwapDeltaPct >= 0 ? "+" : ""}
                      {anomaly.quant.vwapDeltaPct.toFixed(1)}%
                    </span>
                  )}
                </>
              )}
              <span>
                {anomaly.tier}{" "}
                <strong
                  className={
                    anomaly.direction === "bearish"
                      ? "text-[var(--color-down)]"
                      : "text-[var(--color-up)]"
                  }
                >
                  {anomaly.score}
                </strong>
              </span>
              {anomaly.sessionState === "closed" && (
                <span className="rounded bg-[var(--bg-btn-subtle)] px-1.5 py-0.5 text-[10px]">
                  {t.radarLastSession}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 4. Interactive Chart Surface (TradingView Lightweight Charts OR Full TradingView Widget) */}
        <div className="relative min-h-0 flex-1 w-full bg-[var(--bg-modal)]">
          {viewMode === "tv_embed" ? (
            <iframe
              key={`${tvSymbol}:${timeframe}:${preferences.theme}:${preferences.locale}`}
              title={`${localizedName} TradingView Advanced Chart`}
              src={tvEmbedUrl}
              className="h-full w-full border-0"
              allowFullScreen
            />
          ) : (
            <TradingViewChartPanel
              bars={activeBars}
              loading={loadingBars}
              chartStyle={viewMode}
              dark={preferences.theme === "dark"}
              locale={preferences.locale}
              priceMultiplier={priceMultiplier}
              formatQuote={formatQuote}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
