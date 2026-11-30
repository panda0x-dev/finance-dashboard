"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Pause, Play, RefreshCw, Star } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import { SmoothSparkline } from "@/components/visual/SmoothSparkline";
import {
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import {
  formatTimeAgo,
  localizeAssetName,
  translateSentimentLabel,
} from "@/lib/i18n/translations";
import {
  computeMarketHeatMatrix,
  winsorizedMean,
} from "@/lib/pulse-radar/regime";
import { rankTrendingAssets } from "@/lib/pulse-radar/trending";
import type { PulseAnomaly, UnifiedAsset } from "@/types/market";

type ScopeFilter = "all" | "bullish" | "bearish" | "mine";

function formatSigma(val: number): string {
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1)}σ`;
}

function getVerdictHeadline(
  regime: "risk_on" | "balanced" | "risk_off",
  locale: "en" | "tr"
): string {
  if (locale === "tr") {
    if (regime === "risk_on") return "Risk iştahı güçlü";
    if (regime === "risk_off") return "Savunmacı piyasa";
    return "Dengeli ve seçici seyir";
  }
  if (regime === "risk_on") return "Risk appetite is broad";
  if (regime === "risk_off") return "Defensive positioning leads";
  return "Selective, balanced tape";
}

function humanSignalLabel(signal: PulseAnomaly, locale: "en" | "tr"): string {
  const isTr = locale === "tr";
  const isBearish = signal.direction === "bearish";
  switch (signal.kind) {
    case "RVOL_SPIKE":
      return signal.metricLabel;
    case "VOLATILITY_BREAKOUT":
      return isTr
        ? isBearish
          ? "Sert kırılım"
          : "Yukarı kırılım"
        : isBearish
          ? "Breakdown"
          : "Breakout";
    case "MOMENTUM_IGNITION":
      return isTr
        ? isBearish
          ? "Satış ivmesi"
          : "Hızlanan alım"
        : isBearish
          ? "Downside wave"
          : "Momentum ignition";
    case "MARKET_DIVERGENCE":
      return isTr
        ? isBearish
          ? "Negatif ayrışma"
          : "Pozitif ayrışma"
        : isBearish
          ? "Lagging index"
          : "Outperforming";
    case "RANGE_EXTREME":
      return isTr
        ? isBearish
          ? "Gün dibi"
          : "Gün zirvesi"
        : isBearish
          ? "Day low"
          : "Day high";
  }
}

export function RadarView() {
  const {
    t,
    radarAssets,
    radarPaused,
    setRadarPaused,
    refreshRadarNow,
    radarMarketFilter: selectedMarket,
    setRadarMarketFilter: setSelectedMarket,
    anomalies,
    anomalyByAssetId,
    macroRegime,
    cryptoStats,
    fxUsdTry,
    nowClock,
    preferences,
    portfolioByAssetId,
    setDisplayCurrency,
    setDetailAssetId,
    toggleWatchlistAsset,
  } = useTerminal();

  const [scope, setScope] = useState<ScopeFilter>("all");
  const [hoverLocked, setHoverLocked] = useState(false);
  const [frozenSignals, setFrozenSignals] = useState<
    readonly PulseAnomaly[] | null
  >(null);

  const isTr = preferences.locale === "tr";
  const displayCurrency = preferences.displayCurrency;
  const watchlistSet = useMemo(
    () => new Set(preferences.watchlistIds),
    [preferences.watchlistIds]
  );

  const radarAssetsById = useMemo(() => {
    const map = new Map<string, UnifiedAsset>();
    for (const a of radarAssets) map.set(a.id, a);
    return map;
  }, [radarAssets]);

  const heatMatrix = useMemo(
    () => computeMarketHeatMatrix(radarAssets, anomalies, nowClock),
    [radarAssets, anomalies, nowClock]
  );

  const globalAvgChange = useMemo(() => {
    const scored = radarAssets.filter((a) => a.symbol !== "VIX");
    if (scored.length === 0) return 0;
    const val = winsorizedMean(
      scored.map((a) => a.change24h),
      10
    );
    return Math.abs(val) < 0.005 ? 0 : val;
  }, [radarAssets]);

  const personalCount = useMemo(
    () =>
      anomalies.filter(
        (a) => watchlistSet.has(a.assetId) || portfolioByAssetId.has(a.assetId)
      ).length,
    [anomalies, watchlistSet, portfolioByAssetId]
  );

  const computedSignals = useMemo(() => {
    const scoped = anomalies.filter((a) => {
      if (selectedMarket !== "ALL") {
        const asset = radarAssetsById.get(a.assetId);
        const matchesMarket =
          a.market === selectedMarket ||
          (asset?.categories?.includes(selectedMarket) ?? false);
        if (!matchesMarket) return false;
      }
      if (scope === "bullish" && a.direction !== "bullish") return false;
      if (scope === "bearish" && a.direction !== "bearish") return false;
      if (
        scope === "mine" &&
        !watchlistSet.has(a.assetId) &&
        !portfolioByAssetId.has(a.assetId)
      ) {
        return false;
      }
      return true;
    });

    return [...scoped].sort((a, b) => {
      const aMine =
        watchlistSet.has(a.assetId) || portfolioByAssetId.has(a.assetId)
          ? 1
          : 0;
      const bMine =
        watchlistSet.has(b.assetId) || portfolioByAssetId.has(b.assetId)
          ? 1
          : 0;
      if (aMine !== bMine) return bMine - aMine;
      const aLive = a.sessionState !== "closed" ? 1 : 0;
      const bLive = b.sessionState !== "closed" ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      if (Math.abs(b.score - a.score) >= 4) return b.score - a.score;
      return a.assetId.localeCompare(b.assetId);
    });
  }, [
    anomalies,
    selectedMarket,
    scope,
    watchlistSet,
    portfolioByAssetId,
    radarAssetsById,
  ]);

  useEffect(() => {
    setFrozenSignals(null);
  }, [selectedMarket, scope, preferences.locale]);

  const signals =
    hoverLocked && frozenSignals ? frozenSignals : computedSignals;

  const focusSignals = signals.slice(0, 3);
  const restSignals = signals.slice(3);

  const fallbackMovers = useMemo(
    () =>
      rankTrendingAssets(
        radarAssets,
        selectedMarket,
        "momentum",
        anomalyByAssetId,
        3
      ),
    [radarAssets, selectedMarket, anomalyByAssetId]
  );

  const macroItems = useMemo(() => {
    const vix = radarAssetsById.get("INDICES:VIX");
    const dxy = radarAssetsById.get("INDICES:DXY");
    const us10y = radarAssetsById.get("INDICES:US10Y");
    const sentiment = translateSentimentLabel(
      cryptoStats.momentumScore,
      preferences.locale
    );

    return [
      {
        id: "INDICES:VIX",
        label: "VIX",
        value: vix ? vix.price.toFixed(1) : "—",
        delta: vix?.change24h ?? null,
        invert: true,
      },
      {
        id: "INDICES:DXY",
        label: "DXY",
        value: dxy ? dxy.price.toFixed(1) : "—",
        delta: dxy?.change24h ?? null,
        invert: false,
      },
      {
        id: "INDICES:US10Y",
        label: isTr ? "ABD 10Y" : "US 10Y",
        value: us10y ? `${us10y.price.toFixed(2)}%` : "—",
        delta: us10y?.change24h ?? null,
        invert: true,
      },
      {
        id: "CRYPTO:BTC",
        label: isTr ? "Duyarlılık" : "Sentiment",
        value: `${cryptoStats.momentumScore}`,
        note: sentiment,
        delta: null,
        invert: false,
      },
    ];
  }, [radarAssetsById, cryptoStats.momentumScore, preferences.locale, isTr]);

  const regimeColor =
    macroRegime.regime === "risk_on"
      ? "text-[var(--color-up)]"
      : macroRegime.regime === "risk_off"
        ? "text-[var(--color-down)]"
        : "text-[var(--text-primary)]";

  return (
    <div className="mx-auto max-w-[1260px] px-4 py-6 sm:px-7">
      {/* 1. Grounded Unified Verdict & Market Pulse Container (Single Calm Surface, Zero Nested Boxes) */}
      <section className="zen-rail overflow-hidden rounded-2xl">
        <header className="px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-[var(--text-primary)] sm:text-[32px]">
                  {getVerdictHeadline(macroRegime.regime, preferences.locale)}
                </h1>
                <span className={`num text-base font-semibold ${regimeColor}`}>
                  {macroRegime.score}
                  <span className="text-[var(--text-muted)]">/100</span>
                </span>
              </div>

              <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                {macroRegime.thesis}
              </p>

              {/* Quiet inline breadth + cadence line */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-[var(--text-muted)]">
                <span className="num">
                  <span className="font-medium text-[var(--color-up)]">
                    {macroRegime.advancers}
                  </span>{" "}
                  {isTr ? "yükselen" : "advancing"}
                  {" · "}
                  <span className="font-medium text-[var(--color-down)]">
                    {macroRegime.decliners}
                  </span>{" "}
                  {isTr ? "düşen" : "declining"}
                </span>
                <span>·</span>
                <span>{macroRegime.rotationTitle}</span>
                <span>·</span>
                <span>
                  {radarPaused ? t.radarPausedHint : t.radarScanCadence}
                </span>
              </div>
            </div>

            {/* Right: Quiet Borderless Macro Telemetry + Minimal Controls */}
            <div className="flex flex-col items-start gap-4 lg:items-end">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRadarPaused(!radarPaused)}
                  title={radarPaused ? t.radarResume : t.radarPause}
                  aria-label={radarPaused ? t.radarResume : t.radarPause}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150 ${
                    radarPaused
                      ? "zen-pill-active text-[#f59e0b]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {radarPaused ? (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                  <span>{radarPaused ? t.radarResume : t.radarPause}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFrozenSignals(null);
                    refreshRadarNow();
                  }}
                  title={t.radarRefresh}
                  aria-label={t.radarRefresh}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>

                <div
                  role="radiogroup"
                  aria-label="Radar display currency"
                  className="ml-1 flex h-8 items-center gap-0.5 rounded-lg p-0.5"
                >
                  {(["USD", "TRY"] as const).map((cur) => {
                    const active = displayCurrency === cur;
                    return (
                      <button
                        key={cur}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setDisplayCurrency(cur)}
                        className={`num h-full rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 ${
                          active
                            ? "zen-pill-active"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {cur === "USD" ? "$ USD" : "₺ TRY"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Clean Borderless Macro Numbers */}
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                {macroItems.map((item) => {
                  const hasDelta = item.delta !== null;
                  const isGood = hasDelta
                    ? item.invert
                      ? item.delta! <= 0
                      : item.delta! >= 0
                    : true;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setDetailAssetId(item.id)}
                      className="group text-left transition-opacity duration-150 hover:opacity-80"
                    >
                      <div className="text-[12px] text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]">
                        {item.label}
                      </div>
                      <div className="num mt-0.5 flex items-baseline gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {item.value}
                        </span>
                        {hasDelta ? (
                          <span
                            className={`text-[12px] font-medium ${
                              isGood
                                ? "text-[var(--color-up)]"
                                : "text-[var(--color-down)]"
                            }`}
                          >
                            {formatSignedPercent(item.delta!)}
                          </span>
                        ) : (
                          item.note && (
                            <span className="text-[12px] text-[var(--text-secondary)]">
                              {item.note}
                            </span>
                          )
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        {/* Integrated Single-Line Cross-Market Pulse Strip */}
        <nav
          aria-label={t.radarMarketMatrix}
          style={{ borderColor: "var(--border-subtle)" }}
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t px-4 py-2.5 sm:px-5"
        >
        <button
          type="button"
          onClick={() => setSelectedMarket("ALL")}
          className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 ${
            selectedMarket === "ALL"
              ? "zen-pill-active"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
          }`}
        >
          <span>{t.marketTabs.ALL}</span>
          <span
            className={`num text-[12px] ${
              globalAvgChange === 0
                ? "text-[var(--text-muted)]"
                : globalAvgChange > 0
                  ? "text-[var(--color-up)]"
                  : "text-[var(--color-down)]"
            }`}
          >
            {globalAvgChange === 0
              ? "0.0%"
              : `${globalAvgChange > 0 ? "+" : ""}${globalAvgChange.toFixed(1)}%`}
          </span>
        </button>

        {heatMatrix.map((cell) => {
          const active = selectedMarket === cell.market;
          const up = cell.avgChange24h >= 0;
          const dotColor =
            cell.session.state === "open"
              ? "bg-[var(--color-up)]"
              : cell.session.state === "pre"
                ? "bg-[#f59e0b]"
                : "bg-[var(--text-muted)]/55";

          return (
            <button
              key={cell.market}
              type="button"
              onClick={() => setSelectedMarket(active ? "ALL" : cell.market)}
              className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 ${
                active
                  ? "zen-pill-active"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
              <span>{t.marketTabs[cell.market]}</span>
              <span
                className={`num text-[12px] ${
                  cell.avgChange24h === 0
                    ? "text-[var(--text-muted)]"
                    : up
                      ? "text-[var(--color-up)]"
                      : "text-[var(--color-down)]"
                }`}
              >
                {cell.avgChange24h === 0
                  ? "0.0%"
                  : `${up ? "+" : ""}${cell.avgChange24h.toFixed(1)}%`}
              </span>
              {cell.signalCount > 0 && (
                <span className="num text-[11px] text-[var(--text-muted)]">
                  · {cell.signalCount}
                </span>
              )}
            </button>
          );
        })}
        </nav>
      </section>

      {/* 2. Section Bar: Plain Heading + One Quiet Segmented Scope Control */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
          {signals.length > 0
            ? isTr
              ? "Öne çıkan hareketler"
              : "Standout signals"
            : isTr
              ? "Şu an izlenen hareketler"
              : "Notable movers right now"}
          {signals.length > 0 && (
            <span className="num ml-2 text-sm font-normal text-[var(--text-muted)]">
              {signals.length}
            </span>
          )}
        </h2>

        <div
          role="tablist"
          aria-label="Signal filter"
          className="flex items-center gap-0.5 rounded-lg p-0.5"
        >
          {(
            [
              ["all", t.radarFilterAll],
              ["bullish", t.radarDirBullish],
              ["bearish", t.radarDirBearish],
              [
                "mine",
                personalCount > 0
                  ? `${t.radarMyAssets} (${personalCount})`
                  : t.radarMyAssets,
              ],
            ] as const
          ).map(([key, label]) => {
            const active = scope === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScope(key)}
                className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ${
                  active
                    ? "zen-pill-active"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Top Focus Cards — Native Borderless Zen Surface (#333333 / #faf8f5) */}
      {focusSignals.length > 0 ? (
        <div
          onMouseEnter={() => {
            setHoverLocked(true);
            setFrozenSignals(computedSignals);
          }}
          onMouseLeave={() => {
            setHoverLocked(false);
            setFrozenSignals(null);
          }}
        >
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {focusSignals.map((signal) => (
              <ZenFocusSignalCard
                key={signal.assetId}
                signal={signal}
                asset={radarAssetsById.get(signal.assetId)}
                inWatchlist={watchlistSet.has(signal.assetId)}
                displayCurrency={displayCurrency}
                fxUsdTry={fxUsdTry}
                locale={preferences.locale}
                marketLabel={t.marketTabs[signal.market]}
                onInspect={() => setDetailAssetId(signal.assetId)}
                onToggleWatchlist={() => toggleWatchlistAsset(signal.assetId)}
              />
            ))}
          </div>

          {/* 4. Additional Signals — Grounded Quiet Container */}
          {restSignals.length > 0 && (
            <section className="mt-7">
              <h3 className="text-sm font-medium text-[var(--text-secondary)]">
                {isTr ? "Diğer sinyaller" : "More signals"}
              </h3>

              <div className="zen-rail mt-2.5 divide-y divide-[var(--border-subtle)] rounded-2xl px-4 py-1 sm:px-5">
                {restSignals.map((signal) => (
                  <ZenSignalRow
                    key={signal.assetId}
                    signal={signal}
                    asset={radarAssetsById.get(signal.assetId)}
                    inWatchlist={watchlistSet.has(signal.assetId)}
                    displayCurrency={displayCurrency}
                    fxUsdTry={fxUsdTry}
                    locale={preferences.locale}
                    marketLabel={t.marketTabs[signal.market]}
                    onInspect={() => setDetailAssetId(signal.assetId)}
                    onToggleWatchlist={() =>
                      toggleWatchlistAsset(signal.assetId)
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Calm Tape State — Minimalist & Purposeful */
        <div className="mt-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {t.radarCalmBody}
            {(selectedMarket !== "ALL" || scope !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMarket("ALL");
                  setScope("all");
                }}
                className="ml-2 font-medium text-[var(--text-primary)] underline underline-offset-4 hover:opacity-80"
              >
                {t.radarClearMarketFilter}
              </button>
            )}
          </p>

          {fallbackMovers.length > 0 && (
            <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {fallbackMovers.map((asset) => {
                const up = asset.change24h >= 0;
                return (
                  <article
                    key={asset.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailAssetId(asset.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailAssetId(asset.id);
                      }
                    }}
                    className="zen-card relative flex min-h-[164px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-5 text-left transition-colors duration-150"
                  >
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-45">
                      <SmoothSparkline
                        series={asset.sparkline}
                        positive={up}
                        width={280}
                        height={80}
                        className="h-full w-full"
                      />
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AssetLogo
                          assetId={asset.id}
                          symbol={asset.symbol}
                          name={asset.name}
                          market={asset.market}
                          size={32}
                        />
                        <div className="min-w-0">
                          <div className="num truncate text-[15px] font-semibold text-[var(--text-primary)]">
                            {asset.symbol}
                          </div>
                          <div className="truncate text-[13px] text-[var(--text-secondary)]">
                            {localizeAssetName(asset.name, preferences.locale)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[12px] text-[var(--text-muted)]">
                        {t.marketTabs[asset.market]}
                      </span>
                    </div>

                    <div className="relative z-10 mt-6 flex items-baseline justify-between gap-2">
                      <span className="num text-xl font-semibold text-[var(--text-primary)]">
                        {formatUnifiedAssetQuote(
                          asset,
                          displayCurrency,
                          fxUsdTry
                        )}
                      </span>
                      <span
                        className={`num text-sm font-medium ${
                          up
                            ? "text-[var(--color-up)]"
                            : "text-[var(--color-down)]"
                        }`}
                      >
                        {up ? "↗ " : "↘ "}
                        {formatSignedPercent(asset.change24h)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface ZenSignalItemProps {
  readonly signal: PulseAnomaly;
  readonly asset?: UnifiedAsset;
  readonly inWatchlist: boolean;
  readonly displayCurrency: "USD" | "TRY";
  readonly fxUsdTry: number;
  readonly locale: "en" | "tr";
  readonly marketLabel: string;
  readonly onInspect: () => void;
  readonly onToggleWatchlist: () => void;
}

const ZenFocusSignalCard = React.memo(function ZenFocusSignalCard({
  signal,
  asset,
  inWatchlist,
  displayCurrency,
  fxUsdTry,
  locale,
  marketLabel,
  onInspect,
  onToggleWatchlist,
}: ZenSignalItemProps) {
  const isBearish = signal.direction === "bearish";
  const up = (asset?.change24h ?? 0) >= 0;
  const q = signal.quant;
  const confCount = signal.confluences?.length ?? 1;
  const primaryLabel = humanSignalLabel(signal, locale);
  const localizedName = localizeAssetName(signal.assetName, locale);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onInspect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onInspect();
        }
      }}
      className="zen-card group relative flex min-h-[214px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-5 text-left transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-indigo)]"
    >
      {/* Subtle Signature Dashboard Sparkline Backdrop (clears bottom quant footer) */}
      {asset && (
        <div className="pointer-events-none absolute inset-x-0 bottom-10 h-16 opacity-35">
          <SmoothSparkline
            series={asset.sparkline}
            positive={!isBearish}
            width={320}
            height={64}
            className="h-full w-full"
          />
        </div>
      )}

      {/* Top Row: Asset Identity + Plain Typographic Signal Label */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AssetLogo
            assetId={signal.assetId}
            symbol={signal.symbol}
            name={signal.assetName}
            market={signal.market}
            size={34}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="num text-[15px] font-semibold leading-tight text-[var(--text-primary)]">
                {signal.symbol}
              </span>
              <span className="text-[12px] text-[var(--text-muted)]">
                {marketLabel}
              </span>
            </div>
            <p className="truncate text-[13px] leading-tight text-[var(--text-secondary)]">
              {localizedName}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`text-[13px] font-medium ${
              isBearish
                ? "text-[var(--color-down)]"
                : "text-[var(--color-up)]"
            }`}
          >
            {primaryLabel}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist();
            }}
            aria-label={`Toggle ${signal.symbol} watchlist`}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-opacity duration-150 ${
              inWatchlist
                ? "text-[#f59e0b] opacity-100"
                : "text-[var(--text-muted)] opacity-0 hover:text-[var(--text-primary)] group-hover:opacity-100"
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${inWatchlist ? "fill-current" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Middle: Clear 1-Sentence Reason Why It Matters */}
      <div className="relative z-10 mt-4">
        <p className="text-sm leading-snug text-[var(--text-secondary)]">
          {signal.summary}
        </p>
      </div>

      {/* Bottom: Price Hierarchy + Whisper-Quiet Quant Context */}
      <div className="relative z-10 mt-5">
        {asset && (
          <div className="flex items-baseline justify-between gap-2">
            <span className="num text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {formatUnifiedAssetQuote(asset, displayCurrency, fxUsdTry)}
            </span>
            <span
              className={`num text-sm font-medium ${
                up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"
              }`}
            >
              {up ? "↗ " : "↘ "}
              {formatSignedPercent(asset.change24h)}
            </span>
          </div>
        )}

        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="num mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t pt-2.5 text-[12px] text-[var(--text-muted)]"
        >
          <div className="flex flex-wrap items-center gap-x-2">
            {q && <span>{formatSigma(q.sigmaMove)}</span>}
            {q?.rsi14 !== null && q?.rsi14 !== undefined && (
              <>
                <span>·</span>
                <span className={q.overextended ? "text-[#f59e0b]" : ""}>
                  RSI {q.rsi14}
                </span>
              </>
            )}
            {q?.vwapDeltaPct !== null && q?.vwapDeltaPct !== undefined && (
              <>
                <span>·</span>
                <span>VWAP {formatSignedPercent(q.vwapDeltaPct)}</span>
              </>
            )}
          </div>

          <span>
            {confCount > 1
              ? locale === "tr"
                ? `${confCount} teyit`
                : `${confCount} signals`
              : formatTimeAgo(signal.detectedAt, locale)}
          </span>
        </div>
      </div>
    </article>
  );
});

const ZenSignalRow = React.memo(function ZenSignalRow({
  signal,
  asset,
  inWatchlist,
  displayCurrency,
  fxUsdTry,
  locale,
  marketLabel,
  onInspect,
  onToggleWatchlist,
}: ZenSignalItemProps) {
  const isBearish = signal.direction === "bearish";
  const up = (asset?.change24h ?? 0) >= 0;
  const q = signal.quant;
  const primaryLabel = humanSignalLabel(signal, locale);
  const localizedName = localizeAssetName(signal.assetName, locale);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onInspect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onInspect();
        }
      }}
      className="group -mx-2 flex cursor-pointer items-center justify-between gap-4 rounded-xl px-2 py-3.5 transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-indigo)]"
    >
      {/* Asset & Plain-Language Reason */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <AssetLogo
          assetId={signal.assetId}
          symbol={signal.symbol}
          name={signal.assetName}
          market={signal.market}
          size={30}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="num text-sm font-semibold text-[var(--text-primary)]">
              {signal.symbol}
            </span>
            <span className="truncate text-[13px] text-[var(--text-secondary)]">
              {localizedName}
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">
              {marketLabel}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)]">
            <span
              className={`font-medium ${
                isBearish
                  ? "text-[var(--color-down)]"
                  : "text-[var(--color-up)]"
              }`}
            >
              {primaryLabel}
            </span>
            <span className="mx-1.5 text-[var(--text-muted)]">·</span>
            <span>{signal.summary}</span>
          </p>
        </div>
      </div>

      {/* Whisper-Quiet Quant Context (Desktop) */}
      <div className="num hidden shrink-0 items-center gap-3 text-[12px] text-[var(--text-muted)] lg:flex">
        {q && <span className="w-12 text-right">{formatSigma(q.sigmaMove)}</span>}
        {q?.rsi14 !== null && q?.rsi14 !== undefined ? (
          <span
            className={`w-14 text-right ${q.overextended ? "text-[#f59e0b]" : ""}`}
          >
            RSI {q.rsi14}
          </span>
        ) : (
          <span className="w-14 text-right">—</span>
        )}
        {q?.vwapDeltaPct !== null && q?.vwapDeltaPct !== undefined ? (
          <span className="w-24 text-right">
            VWAP {formatSignedPercent(q.vwapDeltaPct)}
          </span>
        ) : (
          <span className="w-24 text-right">—</span>
        )}
      </div>

      {/* Mini Sparkline (Tablet+) */}
      {asset && (
        <div className="hidden h-7 w-16 shrink-0 sm:block">
          <SmoothSparkline
            series={asset.sparkline}
            positive={up}
            width={64}
            height={28}
            className="h-full w-full"
          />
        </div>
      )}

      {/* Right: Price + Delta + Subtle Star */}
      <div className="flex shrink-0 items-center gap-2.5">
        {asset && (
          <div className="num min-w-[84px] text-right">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {formatUnifiedAssetQuote(asset, displayCurrency, fxUsdTry)}
            </div>
            <div
              className={`text-[12px] font-medium ${
                up ? "text-[var(--color-up)]" : "text-[var(--color-down)]"
              }`}
            >
              {up ? "↗ " : "↘ "}
              {formatSignedPercent(asset.change24h)}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist();
          }}
          aria-label={`Toggle ${signal.symbol} watchlist`}
          className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-opacity duration-150 ${
            inWatchlist
              ? "text-[#f59e0b] opacity-100"
              : "text-[var(--text-muted)] opacity-0 hover:text-[var(--text-primary)] group-hover:opacity-100"
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${inWatchlist ? "fill-current" : ""}`} />
        </button>
      </div>
    </div>
  );
});
