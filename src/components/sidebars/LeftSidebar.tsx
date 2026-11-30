"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Coins, Globe, Star, Plus, Search, X, Check } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import {
  formatAssetPrice,
  formatCompactUsd,
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import {
  localizeAssetName,
  translateSentimentLabel,
} from "@/lib/i18n/translations";
import { isNotableAssetSurge } from "@/lib/pulse-radar/engine";
import type { MarketFilter } from "@/types/market";

export function LeftSidebarContent() {
  const {
    t,
    allAssets,
    assetsById,
    anomalyByAssetId,
    cryptoStats,
    fxUsdTry,
    marketFilter,
    preferences,
    setDetailAssetId,
    toggleWatchlistAsset,
  } = useTerminal();

  const [filter, setFilter] = useState<MarketFilter>("ALL");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CatalogAssetSeed[]>([]);

  const displayCurrency = preferences.displayCurrency;
  const { pulse: showPulse, watchlist: showWatchlist } = preferences.widgets;

  useEffect(() => {
    setFilter(marketFilter);
  }, [marketFilter]);

  useEffect(() => {
    if (!searching) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/market/search?q=${encodeURIComponent(query)}&market=${filter}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { results?: CatalogAssetSeed[] };
        setSearchResults(json.results ?? []);
      } catch {
        // Ignore
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [searching, query, filter]);

  const watchedAssets = useMemo(() => {
    return preferences.watchlistIds
      .map((id) => assetsById.get(id))
      .filter((item): item is NonNullable<typeof item> => {
        if (!item) return false;
        if (filter === "ALL") return true;
        return (
          item.market === filter ||
          (item.categories?.includes(filter) ?? false)
        );
      });
  }, [preferences.watchlistIds, assetsById, filter]);

  const marketOverview = useMemo(() => {
    const dxy = assetsById.get("INDICES:DXY");
    const vix = assetsById.get("INDICES:VIX");
    const us10y = assetsById.get("INDICES:US10Y");
    const spx = assetsById.get("INDICES:SPX");
    const ndx = assetsById.get("INDICES:NDX");
    const xu100 = assetsById.get("INDICES:XU100");
    const xbank = assetsById.get("INDICES:XBANK");
    const eurtry = assetsById.get("FX:EURTRY");
    const eurusd = assetsById.get("FX:EURUSD");
    const usdjpy = assetsById.get("FX:USDJPY");
    const sentimentText = translateSentimentLabel(
      cryptoStats.momentumScore,
      preferences.locale
    );

    if (marketFilter === "NASDAQ" || marketFilter === "SP500") {
      const stocks = allAssets.filter(
        (a) =>
          a.market === marketFilter ||
          (a.categories?.includes(marketFilter) ?? false)
      );
      const advancers = stocks.filter((a) => a.change24h >= 0).length;
      const idx = marketFilter === "NASDAQ" ? ndx : spx;
      return {
        title:
          marketFilter === "NASDAQ" ? t.nasdaqMarket : t.sp500Market,
        badge: idx ? formatSignedPercent(idx.change24h) : "",
        badgePositive: (idx?.change24h ?? 0) >= 0,
        rows: [
          {
            label: "Nasdaq 100",
            value: ndx ? formatUnifiedAssetQuote(ndx, "USD", fxUsdTry) : "—",
          },
          {
            label: "S&P 500",
            value: spx ? formatUnifiedAssetQuote(spx, "USD", fxUsdTry) : "—",
          },
          {
            label: t.pulseVix,
            value: vix ? vix.price.toFixed(2) : "—",
            accent:
              vix && vix.price >= 22
                ? "text-[var(--color-down)]"
                : "text-[var(--color-up)]",
          },
          {
            label: t.pulseUs10y,
            value: us10y ? `${us10y.price.toFixed(2)}%` : "—",
          },
          {
            label: t.pulseBreadth,
            value: `${advancers}/${stocks.length}`,
          },
        ],
      };
    }

    if (marketFilter === "BIST") {
      const bistStocks = allAssets.filter((a) => a.market === "BIST");
      const advancers = bistStocks.filter((a) => a.change24h >= 0).length;
      return {
        title: t.bistMarket,
        badge: xu100 ? formatSignedPercent(xu100.change24h) : "",
        badgePositive: (xu100?.change24h ?? 0) >= 0,
        rows: [
          {
            label: "BIST 100",
            value: xu100
              ? formatUnifiedAssetQuote(xu100, "TRY", fxUsdTry)
              : "—",
          },
          {
            label: "XBANK",
            value: xbank
              ? formatUnifiedAssetQuote(xbank, "TRY", fxUsdTry)
              : "—",
          },
          {
            label: "USD / TRY",
            value: `₺${fxUsdTry.toFixed(2)}`,
          },
          {
            label: t.pulseBreadth,
            value: `${advancers}/${bistStocks.length}`,
          },
        ],
      };
    }

    if (marketFilter === "INDICES") {
      return {
        title: t.indicesMarket,
        badge: spx ? `SPX ${formatSignedPercent(spx.change24h)}` : "",
        badgePositive: (spx?.change24h ?? 0) >= 0,
        rows: [
          {
            label: "S&P 500",
            value: spx ? formatUnifiedAssetQuote(spx, "USD", fxUsdTry) : "—",
          },
          {
            label: "BIST 100",
            value: xu100
              ? formatUnifiedAssetQuote(xu100, "TRY", fxUsdTry)
              : "—",
          },
          {
            label: t.pulseVix,
            value: vix ? vix.price.toFixed(2) : "—",
          },
          {
            label: `DXY · ${t.pulseUs10y}`,
            value: `${dxy ? dxy.price.toFixed(1) : "—"} · ${us10y ? `${us10y.price.toFixed(2)}%` : "—"}`,
          },
        ],
      };
    }

    if (marketFilter === "FX") {
      return {
        title: t.fxMarket,
        badge: dxy ? `DXY ${formatSignedPercent(dxy.change24h)}` : "",
        badgePositive: (dxy?.change24h ?? 0) >= 0,
        rows: [
          {
            label: t.pulseDxy,
            value: dxy ? dxy.price.toFixed(2) : "—",
          },
          {
            label: "USD / TRY",
            value: `₺${fxUsdTry.toFixed(2)}`,
          },
          {
            label: "EUR / TRY",
            value: eurtry ? `₺${eurtry.price.toFixed(2)}` : "—",
          },
          {
            label: "EUR / USD",
            value: eurusd ? eurusd.price.toFixed(4) : "—",
          },
          {
            label: "USD / JPY",
            value: usdjpy ? `¥${usdjpy.price.toFixed(2)}` : "—",
          },
        ],
      };
    }

    if (marketFilter === "COMMODITY") {
      const gold = assetsById.get("COMMODITY:GC=F");
      const silver = assetsById.get("COMMODITY:SI=F");
      const brent = assetsById.get("COMMODITY:BZ=F");
      const copper = assetsById.get("COMMODITY:HG=F");
      const ratio =
        gold && silver && silver.price > 0
          ? `${(gold.price / silver.price).toFixed(1)}x`
          : "—";
      return {
        title: t.metalsMarket,
        badge: gold ? formatSignedPercent(gold.change24h) : "",
        badgePositive: (gold?.change24h ?? 0) >= 0,
        rows: [
          {
            label: t.pulseGold,
            value: gold ? formatAssetPrice(gold.price, "USD") : "—",
          },
          {
            label: t.pulseBrent,
            value: brent ? formatAssetPrice(brent.price, "USD") : "—",
          },
          {
            label: t.pulseCopper,
            value: copper ? formatAssetPrice(copper.price, "USD") : "—",
          },
          {
            label: t.pulseGoldSilver,
            value: ratio,
          },
        ],
      };
    }

    const sentimentColor =
      cryptoStats.momentumScore <= 35
        ? "text-[var(--color-down)]"
        : cryptoStats.momentumScore >= 62
          ? "text-[var(--color-up)]"
          : "text-[#f59e0b]";

    if (marketFilter === "CRYPTO") {
      return {
        title: t.cryptoMarket,
        badge: formatSignedPercent(cryptoStats.marketCapChange24h),
        badgePositive: cryptoStats.marketCapChange24h >= 0,
        rows: [
          {
            label: t.pulseTotalMcap,
            value: formatCompactUsd(cryptoStats.totalMarketCapUsd),
          },
          {
            label: t.pulseVol24h,
            value: formatCompactUsd(cryptoStats.totalVolume24hUsd),
          },
          {
            label: t.pulseBtcDom,
            value: `${cryptoStats.btcDominance.toFixed(2)}%`,
          },
          {
            label: t.pulseEthDom,
            value: `${cryptoStats.ethDominance.toFixed(2)}%`,
          },
          {
            label: t.pulseFearGreed,
            value: `${cryptoStats.momentumScore} (${sentimentText})`,
            accent: sentimentColor,
          },
        ],
      };
    }

    return {
      title: t.globalPulse,
      badge: dxy ? `DXY ${dxy.price.toFixed(1)}` : "",
      badgePositive: (dxy?.change24h ?? 0) <= 0,
      rows: [
        {
          label: t.pulseCryptoMcap,
          value: formatCompactUsd(cryptoStats.totalMarketCapUsd),
        },
        {
          label: t.pulseBtcDom,
          value: `${cryptoStats.btcDominance.toFixed(2)}%`,
        },
        {
          label: `VIX · ${t.pulseUs10y}`,
          value: `${vix ? vix.price.toFixed(1) : "—"} · ${us10y ? `${us10y.price.toFixed(2)}%` : "—"}`,
        },
        {
          label: "USD / TRY",
          value: `₺${fxUsdTry.toFixed(2)}`,
        },
        {
          label: t.pulseFearGreed,
          value: `${cryptoStats.momentumScore} (${sentimentText})`,
          accent: sentimentColor,
        },
      ],
    };
  }, [
    marketFilter,
    allAssets,
    assetsById,
    fxUsdTry,
    cryptoStats,
    preferences.locale,
    t,
  ]);

  if (!showPulse && !showWatchlist) return null;

  return (
    <div className="zen-rail space-y-4 rounded-2xl p-3.5">
      {showPulse && (
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {marketFilter === "CRYPTO" ? (
                <Coins className="h-3.5 w-3.5 text-[#f59e0b]" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
              )}
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {marketOverview.title}
              </h2>
            </div>
            {marketOverview.badge && (
              <span
                className={`num text-[11px] font-medium ${
                  marketOverview.badgePositive
                    ? "text-[var(--color-up)]"
                    : "text-[var(--color-down)]"
                }`}
              >
                {marketOverview.badge}
              </span>
            )}
          </div>

          <div className="zen-rail-inner mt-2.5 space-y-1.5 rounded-xl p-2.5 text-xs">
            {marketOverview.rows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2"
              >
                <span className="shrink-0 whitespace-nowrap text-[var(--text-secondary)]">
                  {row.label}
                </span>
                <span
                  className={`num truncate text-right font-semibold ${
                    "accent" in row && row.accent
                      ? row.accent
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showPulse && showWatchlist && (
        <div
          style={{ background: "var(--border-subtle)" }}
          className="h-px w-full"
        />
      )}

      {showWatchlist && (
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Star className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.watchlist}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearching((v) => !v);
                setQuery("");
              }}
              aria-label="Add watchlist symbol"
              className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
            >
              {searching ? (
                <X className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="no-scrollbar mt-2 flex items-center gap-0.5 overflow-x-auto">
            {(
              [
                "ALL",
                "CRYPTO",
                "NASDAQ",
                "SP500",
                "BIST",
                "INDICES",
                "FX",
                "COMMODITY",
              ] as const
            ).map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`h-6.5 shrink-0 rounded-md px-1.5 text-[11px] font-medium transition-colors duration-150 ${
                    active
                      ? "zen-pill-active"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.marketTabs[key]}
                </button>
              );
            })}
          </div>

          {searching && (
            <div className="zen-rail-inner mt-2 rounded-xl p-2">
              <div
                style={{
                  background: "var(--bg-input)",
                  borderColor: "var(--border-input)",
                }}
                className="flex items-center gap-1.5 rounded-lg border px-2 py-1"
              >
                <Search className="h-3 w-3 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  autoFocus
                  className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                />
              </div>
              <div className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto">
                {searchResults.map((seed) => {
                  const inList = preferences.watchlistIds.includes(seed.id);
                  return (
                    <button
                      key={seed.id}
                      type="button"
                      onClick={() => toggleWatchlistAsset(seed.id)}
                      className="flex w-full items-center justify-between rounded-md px-1.5 py-1 text-left text-xs hover:bg-[var(--bg-btn-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <AssetLogo
                          assetId={seed.id}
                          symbol={seed.symbol}
                          name={seed.name}
                          market={seed.market}
                          size={20}
                        />
                        <span className="num font-semibold text-[var(--text-primary)]">
                          {seed.symbol}
                        </span>
                        <span className="truncate text-[var(--text-secondary)]">
                          {localizeAssetName(seed.name, preferences.locale)}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          inList
                            ? "text-[var(--color-up)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {inList ? <Check className="h-3 w-3" /> : "+"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-2 max-h-[430px] space-y-0.5 overflow-y-auto pr-0.5">
            {watchedAssets.map((asset) => {
              const up = asset.change24h >= 0;
              const anomaly = anomalyByAssetId.get(asset.id);
              const showRocket = isNotableAssetSurge(asset);

              return (
                <div
                  key={asset.id}
                  onClick={() => setDetailAssetId(asset.id)}
                  className="group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AssetLogo
                      assetId={asset.id}
                      symbol={asset.symbol}
                      name={asset.name}
                      market={asset.market}
                      size={24}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="num truncate text-xs font-semibold text-[var(--text-primary)]">
                          {asset.symbol}
                        </span>
                        {anomaly && (
                          <span className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-up)]" />
                        )}
                      </div>
                    </div>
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

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWatchlistAsset(asset.id);
                      }}
                      aria-label={`Remove ${asset.symbol}`}
                      className="hidden rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--color-down)] group-hover:inline-flex"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function LeftSidebar() {
  return <LeftSidebarContent />;
}
