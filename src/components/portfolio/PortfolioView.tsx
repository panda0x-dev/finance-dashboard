"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, Pencil, Trash2, Search, X, Sparkles } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import {
  convertCurrency,
  formatAssetPrice,
  formatMoney,
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import { localizeAssetName } from "@/lib/i18n/translations";
import type {
  CurrencyCode,
  MarketType,
  PortfolioPosition,
  UnifiedAsset,
} from "@/types/market";

const MARKET_COLORS: Record<
  MarketType,
  { bar: string; dot: string; label: string }
> = {
  CRYPTO: { bar: "bg-[#22c55e]", dot: "bg-[#22c55e]", label: "Crypto" },
  NASDAQ: { bar: "bg-[#6366f1]", dot: "bg-[#6366f1]", label: "Nasdaq" },
  SP500: { bar: "bg-[#3b82f6]", dot: "bg-[#3b82f6]", label: "S&P 500" },
  BIST: { bar: "bg-[#f59e0b]", dot: "bg-[#f59e0b]", label: "BIST" },
  INDICES: { bar: "bg-[#14b8a6]", dot: "bg-[#14b8a6]", label: "Indices" },
  FX: { bar: "bg-[#38bdf8]", dot: "bg-[#38bdf8]", label: "FX" },
  COMMODITY: { bar: "bg-[#a855f7]", dot: "bg-[#a855f7]", label: "Metals" },
};

const ALL_MARKETS: readonly MarketType[] = [
  "CRYPTO",
  "NASDAQ",
  "SP500",
  "BIST",
  "INDICES",
  "FX",
  "COMMODITY",
];

interface EnrichedPosition {
  readonly position: PortfolioPosition;
  readonly liveAsset?: UnifiedAsset;
  readonly livePriceDisplay: number;
  readonly avgCostDisplay: number;
  readonly marketValueDisplay: number;
  readonly costBasisDisplay: number;
  readonly totalPnlDisplay: number;
  readonly totalPnlPct: number;
  readonly dailyPnlDisplay: number;
  readonly change24h: number;
}

export function PortfolioView() {
  const {
    t,
    assetsById,
    anomalyByAssetId,
    fxUsdTry,
    preferences,
    setDisplayCurrency,
    setDetailAssetId,
    upsertPortfolioPosition,
    removePortfolioPosition,
  } = useTerminal();

  const displayCurrency = preferences.displayCurrency;

  const [mounted, setMounted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [selectedSeed, setSelectedSeed] =
    useState<CatalogAssetSeed | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CatalogAssetSeed[]>([]);
  const [quantityStr, setQuantityStr] = useState("1");
  const [avgPriceStr, setAvgPriceStr] = useState("");
  const [buyCurrency, setBuyCurrency] = useState<CurrencyCode>("USD");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen || editingId) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/market/search?q=${encodeURIComponent(searchQuery)}&market=ALL`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { results?: CatalogAssetSeed[] };
        setSearchResults(json.results ?? []);
      } catch {
        // Ignore
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [modalOpen, editingId, searchQuery]);

  const enriched = useMemo<EnrichedPosition[]>(() => {
    return preferences.portfolio.map((pos) => {
      const live = assetsById.get(pos.assetId);
      const nativePrice = live?.price ?? pos.avgBuyPrice;
      const nativeCurrency = live?.currency ?? pos.buyCurrency;
      const change24h = live?.change24h ?? 0;

      const livePriceDisplay = convertCurrency(
        nativePrice,
        nativeCurrency,
        displayCurrency,
        fxUsdTry
      );
      const avgCostDisplay = convertCurrency(
        pos.avgBuyPrice,
        pos.buyCurrency,
        displayCurrency,
        fxUsdTry
      );

      const marketValueDisplay = pos.quantity * livePriceDisplay;
      const costBasisDisplay = pos.quantity * avgCostDisplay;
      const totalPnlDisplay = marketValueDisplay - costBasisDisplay;
      const totalPnlPct =
        costBasisDisplay > 0 ? (totalPnlDisplay / costBasisDisplay) * 100 : 0;

      const prevValueDisplay =
        1 + change24h / 100 > 0
          ? marketValueDisplay / (1 + change24h / 100)
          : marketValueDisplay;
      const dailyPnlDisplay = marketValueDisplay - prevValueDisplay;

      return {
        position: pos,
        liveAsset: live,
        livePriceDisplay,
        avgCostDisplay,
        marketValueDisplay,
        costBasisDisplay,
        totalPnlDisplay,
        totalPnlPct,
        dailyPnlDisplay,
        change24h,
      };
    });
  }, [preferences.portfolio, assetsById, displayCurrency, fxUsdTry]);

  const totals = useMemo(() => {
    let totalValue = 0;
    let totalCost = 0;
    let dailyPnl = 0;
    const byMarket: Record<MarketType, number> = {
      CRYPTO: 0,
      NASDAQ: 0,
      SP500: 0,
      BIST: 0,
      INDICES: 0,
      FX: 0,
      COMMODITY: 0,
    };

    for (const row of enriched) {
      totalValue += row.marketValueDisplay;
      totalCost += row.costBasisDisplay;
      dailyPnl += row.dailyPnlDisplay;
      const mkt = row.position.market in byMarket ? row.position.market : "NASDAQ";
      byMarket[mkt] += row.marketValueDisplay;
    }

    const totalPnl = totalValue - totalCost;
    const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
    const prevTotal = totalValue - dailyPnl;
    const dailyPnlPct = prevTotal > 0 ? (dailyPnl / prevTotal) * 100 : 0;

    return {
      totalValue,
      totalCost,
      totalPnl,
      totalPnlPct,
      dailyPnl,
      dailyPnlPct,
      byMarket,
    };
  }, [enriched]);

  const openAddModal = () => {
    setEditingId(undefined);
    setSelectedSeed(null);
    setSearchQuery("");
    setQuantityStr("1");
    setAvgPriceStr("");
    setBuyCurrency("USD");
    setModalOpen(true);
  };

  const openEditModal = (pos: PortfolioPosition) => {
    setEditingId(pos.id);
    setSelectedSeed({
      id: pos.assetId,
      symbol: pos.symbol,
      providerSymbol: pos.symbol,
      tvSymbol: pos.symbol,
      name: pos.name,
      market: pos.market,
      currency: pos.buyCurrency,
    });
    setQuantityStr(String(pos.quantity));
    setAvgPriceStr(String(pos.avgBuyPrice));
    setBuyCurrency(pos.buyCurrency);
    setModalOpen(true);
  };

  const handleSelectSeed = (seed: CatalogAssetSeed) => {
    setSelectedSeed(seed);
    const live = assetsById.get(seed.id);
    const defaultCur: CurrencyCode =
      live?.currency ?? (seed.market === "BIST" ? "TRY" : seed.currency);
    setBuyCurrency(defaultCur);
    if (live) {
      setAvgPriceStr(live.price.toFixed(live.price < 1 ? 4 : 2));
    } else {
      setAvgPriceStr("");
    }
  };

  const handleSavePosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSeed) return;
    const qty = Number(quantityStr);
    const avg = Number(avgPriceStr);
    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      !Number.isFinite(avg) ||
      avg <= 0
    ) {
      return;
    }

    upsertPortfolioPosition({
      id: editingId,
      assetId: selectedSeed.id,
      symbol: selectedSeed.symbol,
      name: selectedSeed.name,
      market: selectedSeed.market,
      quantity: qty,
      avgBuyPrice: avg,
      buyCurrency,
    });
    setModalOpen(false);
  };

  const loadSamplePortfolio = () => {
    const samples: Array<{
      id: string;
      symbol: string;
      name: string;
      market: MarketType;
      qty: number;
      discount: number;
      currency: CurrencyCode;
    }> = [
      {
        id: "CRYPTO:BTC",
        symbol: "BTC",
        name: "Bitcoin",
        market: "CRYPTO",
        qty: 0.35,
        discount: 0.91,
        currency: "USD",
      },
      {
        id: "NASDAQ:NVDA",
        symbol: "NVDA",
        name: "NVIDIA",
        market: "NASDAQ",
        qty: 45,
        discount: 0.88,
        currency: "USD",
      },
      {
        id: "BIST:THYAO",
        symbol: "THYAO",
        name: "Turkish Airlines",
        market: "BIST",
        qty: 400,
        discount: 0.93,
        currency: "TRY",
      },
      {
        id: "COMMODITY:GC=F",
        symbol: "XAU",
        name: "Gold",
        market: "COMMODITY",
        qty: 2,
        discount: 0.95,
        currency: "USD",
      },
    ];

    for (const s of samples) {
      const live = assetsById.get(s.id);
      const basePrice = live ? live.price * s.discount : 100;
      upsertPortfolioPosition({
        assetId: s.id,
        symbol: s.symbol,
        name: s.name,
        market: s.market,
        quantity: s.qty,
        avgBuyPrice: Number(basePrice.toFixed(2)),
        buyCurrency: s.currency,
      });
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-3.5 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t.portfolioTitle}
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {t.portfolioSubtitle} (USD/TRY {fxUsdTry.toFixed(2)})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="radiogroup"
            aria-label="Portfolio valuation currency"
            className="flex h-8 items-center gap-0.5 rounded-lg p-0.5"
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
                  className={`num h-full rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "zen-pill-active shadow-xs"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cur === "USD" ? "$ USD" : "₺ TRY"}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent-indigo)] px-3 text-xs font-semibold text-white transition-opacity duration-150 hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.addPosition}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="zen-rail rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {t.totalValue}
          </span>
          <div className="num mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {formatMoney(totals.totalValue, displayCurrency)}
          </div>
          <span className="num mt-1 inline-block text-xs text-[var(--text-secondary)]">
            {t.costBasis} {formatMoney(totals.totalCost, displayCurrency)}
          </span>
        </div>

        <div className="zen-rail rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {t.dailyPnl}
          </span>
          <div
            className={`num mt-1.5 text-2xl font-bold tracking-tight ${
              totals.dailyPnl >= 0
                ? "text-[var(--color-up)]"
                : "text-[var(--color-down)]"
            }`}
          >
            {formatMoney(totals.dailyPnl, displayCurrency, true)}
          </div>
          <span
            className={`num mt-1 inline-block text-xs font-medium ${
              totals.dailyPnl >= 0
                ? "text-[var(--color-up)]"
                : "text-[var(--color-down)]"
            }`}
          >
            {totals.dailyPnl >= 0 ? "↗ " : "↘ "}
            {formatSignedPercent(totals.dailyPnlPct)}
          </span>
        </div>

        <div className="zen-rail rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {t.unrealizedPnl}
          </span>
          <div
            className={`num mt-1.5 text-2xl font-bold tracking-tight ${
              totals.totalPnl >= 0
                ? "text-[var(--color-up)]"
                : "text-[var(--color-down)]"
            }`}
          >
            {formatMoney(totals.totalPnl, displayCurrency, true)}
          </div>
          <span
            className={`num mt-1 inline-block text-xs font-medium ${
              totals.totalPnl >= 0
                ? "text-[var(--color-up)]"
                : "text-[var(--color-down)]"
            }`}
          >
            {totals.totalPnl >= 0 ? "↗ " : "↘ "}
            {formatSignedPercent(totals.totalPnlPct)}
          </span>
        </div>
      </div>

      {/* Allocation Bar */}
      {totals.totalValue > 0 && (
        <div className="zen-rail mt-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.allocation}
            </h2>
            <div className="flex flex-wrap items-center gap-3.5 text-xs">
              {ALL_MARKETS.map((mkt) => {
                const val = totals.byMarket[mkt];
                if (val <= 0) return null;
                const pct = (val / totals.totalValue) * 100;
                const meta = MARKET_COLORS[mkt];
                return (
                  <div key={mkt} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                    <span className="text-[var(--text-secondary)]">
                      {t.marketTabs[mkt] ?? meta.label}
                    </span>
                    <span className="num font-semibold text-[var(--text-primary)]">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[var(--text-muted)]/20">
            {ALL_MARKETS.map((mkt) => {
              const val = totals.byMarket[mkt];
              if (val <= 0) return null;
              const pct = (val / totals.totalValue) * 100;
              return (
                <div
                  key={mkt}
                  style={{ width: `${pct}%` }}
                  className={`${MARKET_COLORS[mkt].bar} transition-[width] duration-300 ease-out`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Holdings Table */}
      <div className="zen-rail mt-4 overflow-hidden rounded-2xl">
        {enriched.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t.noPositionsTitle}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)]">
              {t.noPositionsBody}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[var(--accent-indigo)] px-4 text-xs font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.addPosition}
              </button>
              <button
                type="button"
                onClick={loadSamplePortfolio}
                className="zen-btn-subtle inline-flex h-8.5 items-center gap-1.5 rounded-lg px-4 text-xs font-medium"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--color-up)]" />
                {t.loadSamplePortfolio}
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr
                  style={{ borderColor: "var(--border-subtle)" }}
                  className="border-b font-medium text-[var(--text-secondary)]"
                >
                  <th className="px-4 py-3">{t.colAsset}</th>
                  <th className="px-3 py-3">{t.colMarket}</th>
                  <th className="px-3 py-3 text-right">{t.colQty}</th>
                  <th className="px-3 py-3 text-right">{t.colAvgCost}</th>
                  <th className="px-3 py-3 text-right">{t.colLivePrice}</th>
                  <th className="px-3 py-3 text-right">{t.colValue}</th>
                  <th className="px-3 py-3 text-right">24h</th>
                  <th className="px-3 py-3 text-right">{t.colTotalPnl}</th>
                  <th className="px-3 py-3 text-right">{t.colWeight}</th>
                  <th className="px-4 py-3 text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {enriched.map((row) => {
                  const pos = row.position;
                  const anomaly = anomalyByAssetId.get(pos.assetId);
                  const weightPct =
                    totals.totalValue > 0
                      ? (row.marketValueDisplay / totals.totalValue) * 100
                      : 0;

                  return (
                    <tr
                      key={pos.id}
                      onClick={() => setDetailAssetId(pos.assetId)}
                      className="cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]/45"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <AssetLogo
                            assetId={pos.assetId}
                            symbol={pos.symbol}
                            name={pos.name}
                            market={pos.market}
                            size={28}
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="num font-semibold text-[var(--text-primary)]">
                                {pos.symbol}
                              </span>
                              {anomaly && (
                                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {localizeAssetName(pos.name, preferences.locale)}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-[var(--text-secondary)]">
                        {t.marketTabs[pos.market] ?? pos.market}
                      </td>

                      <td className="num px-3 py-3 text-right font-medium text-[var(--text-primary)]">
                        {pos.quantity.toLocaleString("en-US", {
                          maximumFractionDigits: 6,
                        })}
                      </td>

                      <td className="num px-3 py-3 text-right text-[var(--text-secondary)]">
                        {formatAssetPrice(pos.avgBuyPrice, pos.buyCurrency)}
                      </td>

                      <td className="num px-3 py-3 text-right font-medium text-[var(--text-primary)]">
                        {row.liveAsset
                          ? formatUnifiedAssetQuote(row.liveAsset)
                          : formatAssetPrice(pos.avgBuyPrice, pos.buyCurrency)}
                      </td>

                      <td className="num px-3 py-3 text-right font-semibold text-[var(--text-primary)]">
                        {formatMoney(row.marketValueDisplay, displayCurrency)}
                      </td>

                      <td
                        className={`num px-3 py-3 text-right font-medium ${
                          row.change24h >= 0
                            ? "text-[var(--color-up)]"
                            : "text-[var(--color-down)]"
                        }`}
                      >
                        {formatSignedPercent(row.change24h)}
                      </td>

                      <td className="num px-3 py-3 text-right">
                        <div
                          className={`font-semibold ${
                            row.totalPnlDisplay >= 0
                              ? "text-[var(--color-up)]"
                              : "text-[var(--color-down)]"
                          }`}
                        >
                          {formatMoney(
                            row.totalPnlDisplay,
                            displayCurrency,
                            true
                          )}
                        </div>
                        <div
                          className={`text-[11px] ${
                            row.totalPnlPct >= 0
                              ? "text-[var(--color-up)]"
                              : "text-[var(--color-down)]"
                          }`}
                        >
                          {formatSignedPercent(row.totalPnlPct)}
                        </div>
                      </td>

                      <td className="num px-3 py-3 text-right text-[var(--text-secondary)]">
                        {weightPct.toFixed(1)}%
                      </td>

                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="px-4 py-3 text-right"
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(pos)}
                            aria-label={`Edit ${pos.symbol}`}
                            className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePortfolioPosition(pos.id)}
                            aria-label={`Remove ${pos.symbol}`}
                            className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--color-down)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Position Modal */}
      {mounted &&
        modalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.addPosition}
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
            className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs"
          >
            <div
              style={{
                background: "var(--bg-modal)",
                borderColor: "var(--border-rail)",
              }}
              className="my-auto w-full max-w-md rounded-2xl border p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {editingId ? t.editPosition : t.addPosition}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!selectedSeed ? (
                <div className="mt-3.5">
                  <div
                    style={{
                      background: "var(--bg-input)",
                      borderColor: "var(--border-input)",
                    }}
                    className="flex h-9 items-center gap-2 rounded-xl border px-3"
                  >
                    <Search className="h-4 w-4 text-[var(--text-secondary)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      autoFocus
                      className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                    />
                  </div>

                  <div className="mt-2.5 max-h-60 divide-y divide-[var(--border-subtle)] overflow-y-auto">
                    {searchResults.map((seed) => (
                      <button
                        key={seed.id}
                        type="button"
                        onClick={() => handleSelectSeed(seed)}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs hover:bg-[var(--bg-btn-hover)]"
                      >
                        <div className="flex items-center gap-2.5">
                          <AssetLogo
                            assetId={seed.id}
                            symbol={seed.symbol}
                            name={seed.name}
                            market={seed.market}
                            size={24}
                          />
                          <div>
                            <div className="num font-semibold text-[var(--text-primary)]">
                              {seed.symbol}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {seed.name}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {seed.market}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSavePosition} className="mt-3.5 space-y-3">
                  <div className="zen-rail-inner flex items-center justify-between rounded-xl p-3">
                    <div className="flex items-center gap-2.5">
                      <AssetLogo
                        assetId={selectedSeed.id}
                        symbol={selectedSeed.symbol}
                        name={selectedSeed.name}
                        market={selectedSeed.market}
                        size={26}
                      />
                      <div>
                        <div className="num text-xs font-semibold text-[var(--text-primary)]">
                          {selectedSeed.symbol}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {selectedSeed.name} · {selectedSeed.market}
                        </div>
                      </div>
                    </div>

                    {!editingId && (
                      <button
                        type="button"
                        onClick={() => setSelectedSeed(null)}
                        className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                      {t.colQty}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.00000001"
                      required
                      value={quantityStr}
                      onChange={(e) => setQuantityStr(e.target.value)}
                      style={{
                        background: "var(--bg-input)",
                        borderColor: "var(--border-input)",
                      }}
                      className="num mt-1 h-9 w-full rounded-lg border px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        {t.colAvgCost}
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0.00000001"
                        required
                        value={avgPriceStr}
                        onChange={(e) => setAvgPriceStr(e.target.value)}
                        style={{
                          background: "var(--bg-input)",
                          borderColor: "var(--border-input)",
                        }}
                        className="num mt-1 h-9 w-full rounded-lg border px-3 text-xs text-[var(--text-primary)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        FX
                      </label>
                      <select
                        value={buyCurrency}
                        onChange={(e) =>
                          setBuyCurrency(e.target.value as CurrencyCode)
                        }
                        style={{
                          background: "var(--bg-input)",
                          borderColor: "var(--border-input)",
                        }}
                        className="mt-1 h-9 w-full rounded-lg border px-2 text-xs text-[var(--text-primary)] focus:outline-none"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="TRY">TRY (₺)</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="mt-2 h-9 w-full rounded-lg bg-[var(--accent-indigo)] text-xs font-semibold text-white hover:opacity-90"
                  >
                    {editingId ? t.editPosition : t.addPosition}
                  </button>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
