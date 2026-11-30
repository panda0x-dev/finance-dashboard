"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Search, X, Check } from "lucide-react";
import { useTerminal, type MarketFilter } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import { localizeAssetName } from "@/lib/i18n/translations";

export function AssetSearchModal() {
  const {
    t,
    searchModalOpen,
    setSearchModalOpen,
    preferences,
    addCardToGrid,
  } = useTerminal();

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [market, setMarket] = useState<MarketFilter>("ALL");
  const [results, setResults] = useState<CatalogAssetSeed[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!searchModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchModalOpen(false);
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [searchModalOpen, setSearchModalOpen]);

  useEffect(() => {
    if (!searchModalOpen) return;
    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/market/search?q=${encodeURIComponent(query)}&market=${market}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { results?: CatalogAssetSeed[] };
        if (!cancelled) {
          setResults(data.results ?? []);
        }
      } catch {
        // Ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchModalOpen, query, market]);

  if (!mounted || !searchModalOpen) return null;

  const tabs: readonly MarketFilter[] = [
    "ALL",
    "CRYPTO",
    "NASDAQ",
    "SP500",
    "BIST",
    "INDICES",
    "FX",
    "COMMODITY",
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.addAsset}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchModalOpen(false);
      }}
      className="fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs"
    >
      <div
        style={{
          background: "var(--bg-modal)",
          borderColor: "var(--border-rail)",
        }}
        className="my-auto w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl"
      >
        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="flex items-center justify-between border-b px-4 py-3"
        >
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t.addAsset}
          </h2>
          <button
            type="button"
            onClick={() => setSearchModalOpen(false)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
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
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              autoFocus
              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
            />
          </div>

          <div className="no-scrollbar mt-2.5 flex gap-1 overflow-x-auto">
            {tabs.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMarket(key)}
                className={`h-7 shrink-0 rounded-md px-2 text-[11px] font-medium transition-colors duration-150 ${
                  market === key
                    ? "zen-pill-active"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.marketTabs[key]}
              </button>
            ))}
          </div>

          <div className="mt-2.5 max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto">
            {loading && results.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                ...
              </p>
            ) : (
              results.map((seed) => {
                const added = preferences.cardOrder.includes(seed.id);
                return (
                  <button
                    key={seed.id}
                    type="button"
                    onClick={() => addCardToGrid(seed.id)}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AssetLogo
                        assetId={seed.id}
                        symbol={seed.symbol}
                        name={seed.name}
                        market={seed.market}
                        size={28}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="num text-xs font-semibold text-[var(--text-primary)]">
                            {seed.symbol}
                          </span>
                          <span className="text-[10.5px] text-[var(--text-secondary)]">
                            {t.marketTabs[seed.market] ?? seed.market}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                          {localizeAssetName(seed.name, preferences.locale)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        added
                          ? "text-[var(--color-up)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {added ? <Check className="h-3.5 w-3.5" /> : `+ ${t.addAsset}`}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
