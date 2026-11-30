"use client";

import React, { useMemo, useState } from "react";
import {
  Flame,
  TrendingUp,
  TrendingDown,
  Gem,
  Plus,
  Check,
} from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import { NewsWidget } from "@/components/sidebars/NewsWidget";
import { CATALOG_ASSETS } from "@/lib/catalog/default-assets";
import {
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import { localizeAssetName } from "@/lib/i18n/translations";
import { isNotableAssetSurge } from "@/lib/pulse-radar/engine";
import {
  rankTrendingAssets,
  type TrendingSortMode,
} from "@/lib/pulse-radar/trending";

export function RightSidebarContent() {
  const {
    t,
    allAssets,
    assetsById,
    anomalyByAssetId,
    fxUsdTry,
    marketFilter,
    preferences,
    setDetailAssetId,
    toggleCommodityAsset,
  } = useTerminal();

  const [mode, setMode] = useState<TrendingSortMode>("momentum");
  const [editingCommodities, setEditingCommodities] = useState(false);

  const displayCurrency = preferences.displayCurrency;
  const {
    trending: showTrending,
    commodities: showCommodities,
    news: showNews,
  } = preferences.widgets;

  const trendingAssets = useMemo(
    () =>
      rankTrendingAssets(
        allAssets,
        marketFilter,
        mode,
        anomalyByAssetId,
        5
      ),
    [allAssets, marketFilter, mode, anomalyByAssetId]
  );

  const commodityCatalog = useMemo(
    () => CATALOG_ASSETS.filter((c) => c.market === "COMMODITY"),
    []
  );

  const activeCommodities = useMemo(
    () =>
      preferences.commodityIds
        .map((id) => assetsById.get(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [preferences.commodityIds, assetsById]
  );

  if (!showTrending && !showCommodities && !showNews) return null;

  return (
    <div className="zen-rail space-y-4 rounded-2xl p-3.5">
      {/* 1. Trending */}
      {showTrending && (
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-[#f59e0b]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.trending}
              </h2>
            </div>

            <div
              role="radiogroup"
              aria-label="Trending sort mode"
              className="flex items-center gap-0.5 rounded-lg p-0.5"
            >
              <button
                type="button"
                onClick={() => setMode("momentum")}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors duration-150 ${
                  mode === "momentum"
                    ? "zen-pill-active text-[#f59e0b]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Flame className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setMode("gainers")}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors duration-150 ${
                  mode === "gainers"
                    ? "zen-pill-active text-[var(--color-up)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <TrendingUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setMode("pullbacks")}
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors duration-150 ${
                  mode === "pullbacks"
                    ? "zen-pill-active text-[var(--color-down)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <TrendingDown className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="mt-2 space-y-0.5">
            {trendingAssets.map((asset) => {
              const up = asset.change24h >= 0;
              const anomaly = anomalyByAssetId.get(asset.id);
              const showRocket = isNotableAssetSurge(asset);

              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setDetailAssetId(asset.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AssetLogo
                      assetId={asset.id}
                      symbol={asset.symbol}
                      name={asset.name}
                      market={asset.market}
                      size={24}
                    />
                    <span className="num truncate text-xs font-semibold text-[var(--text-primary)]">
                      {asset.symbol}
                    </span>
                    {anomaly && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-up)]" />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {showRocket && (
                      <span className="text-xs leading-none" aria-hidden="true">
                        🚀
                      </span>
                    )}
                    <div className="num text-right">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {formatUnifiedAssetQuote(
                          asset,
                          displayCurrency,
                          fxUsdTry
                        )}
                      </div>
                      <div
                        className={`text-[11px] font-medium ${
                          up
                            ? "text-[var(--color-up)]"
                            : "text-[var(--color-down)]"
                        }`}
                      >
                        {up ? "↗ " : "↘ "}
                        {formatSignedPercent(asset.change24h)}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showTrending && (showCommodities || showNews) && (
        <div
          style={{ background: "var(--border-subtle)" }}
          className="h-px w-full"
        />
      )}

      {/* 2. Compact 2-Column Metals & Commodities Grid */}
      {showCommodities && (
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Gem className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.metalsWidget}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setEditingCommodities((v) => !v)}
              aria-label="Customize commodities"
              className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {editingCommodities && (
            <div className="zen-rail-inner mt-2 flex flex-wrap gap-1 rounded-xl p-2">
              {commodityCatalog.map((item) => {
                const selected = preferences.commodityIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCommodityAsset(item.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      selected
                        ? "zen-pill-active"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {selected && (
                      <Check className="h-2.5 w-2.5 text-[var(--color-up)]" />
                    )}
                    {localizeAssetName(item.name, preferences.locale)}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-2 grid grid-cols-2 gap-2">
            {activeCommodities.slice(0, 4).map((commodity) => {
              const up = commodity.change24h >= 0;
              return (
                <button
                  key={commodity.id}
                  type="button"
                  onClick={() => setDetailAssetId(commodity.id)}
                  className="zen-rail-inner flex flex-col items-center justify-center rounded-xl px-2 py-2 text-center transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]"
                >
                  <AssetLogo
                    assetId={commodity.id}
                    symbol={commodity.symbol}
                    market="COMMODITY"
                    size={18}
                  />
                  <span className="mt-0.5 max-w-full truncate text-[11px] font-medium leading-tight text-[var(--text-secondary)]">
                    {localizeAssetName(commodity.name, preferences.locale)}
                  </span>
                  <span className="num mt-0.5 text-xs font-bold leading-tight text-[var(--text-primary)]">
                    {formatUnifiedAssetQuote(
                      commodity,
                      displayCurrency,
                      fxUsdTry
                    )}
                  </span>
                  <span
                    className={`num mt-0.5 text-[10.5px] font-medium leading-tight ${
                      up
                        ? "text-[var(--color-up)]"
                        : "text-[var(--color-down)]"
                    }`}
                  >
                    {up ? "↗ " : "↘ "}
                    {formatSignedPercent(commodity.change24h)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showCommodities && showNews && (
        <div
          style={{ background: "var(--border-subtle)" }}
          className="h-px w-full"
        />
      )}

      {/* 3. Bilingual Market News Carousel (EN / TR) */}
      {showNews && <NewsWidget />}
    </div>
  );
}

export function RightSidebar() {
  return <RightSidebarContent />;
}
