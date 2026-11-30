"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeftRight,
  ArrowUpDown,
  Building2,
  Check,
  Coins,
  Cpu,
  Gem,
  Landmark,
  LayoutGrid,
  Plus,
} from "lucide-react";
import {
  useTerminal,
  type MarketFilter,
  type SortOption,
} from "@/context/TerminalContext";
import { getTabSessionDot } from "@/lib/pulse-radar/sessions";
import type { GridColumnCount } from "@/types/market";

const COLUMN_OPTIONS: readonly GridColumnCount[] = [3, 4, 5, 6];

const TAB_ICONS: Record<MarketFilter, React.ReactNode> = {
  ALL: <LayoutGrid className="h-3.5 w-3.5 opacity-80" />,
  CRYPTO: <Coins className="h-3.5 w-3.5 opacity-80" />,
  NASDAQ: <Cpu className="h-3.5 w-3.5 opacity-80" />,
  SP500: <Landmark className="h-3.5 w-3.5 opacity-80" />,
  BIST: <Building2 className="h-3.5 w-3.5 opacity-80" />,
  INDICES: <Activity className="h-3.5 w-3.5 opacity-80" />,
  FX: <ArrowLeftRight className="h-3.5 w-3.5 opacity-80" />,
  COMMODITY: <Gem className="h-3.5 w-3.5 opacity-80" />,
};

const TAB_KEYS: readonly MarketFilter[] = [
  "ALL",
  "CRYPTO",
  "NASDAQ",
  "SP500",
  "BIST",
  "INDICES",
  "FX",
  "COMMODITY",
];

export function BoardToolbar() {
  const {
    t,
    marketFilter,
    setMarketFilter,
    sortOption,
    setSortOption,
    preferences,
    nowClock,
    setDisplayCurrency,
    setGridColumns,
    setSearchModalOpen,
  } = useTerminal();

  const [sortOpen, setSortOpen] = useState(false);
  const [colsOpen, setColsOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement | null>(null);
  const colsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sortOpen && !colsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [sortOpen, colsOpen]);

  const sortOptions: readonly { key: SortOption; label: string }[] = [
    { key: "custom", label: t.sortCustom },
    { key: "mcap_desc", label: t.sortMcap },
    { key: "change_desc", label: t.sortGainers },
    { key: "change_asc", label: t.sortLosers },
    { key: "volume_desc", label: t.sortVolume },
  ];

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Standardized Short Market Tabs with Minimal Monochrome Icons + Open/Closed Dot */}
        <div
          role="tablist"
          aria-label="Filter by market"
          className="no-scrollbar -mx-1 flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto px-1"
        >
          {TAB_KEYS.map((key) => {
            const active = marketFilter === key;
            const sessionDot = getTabSessionDot(key, nowClock);
            const dotColor =
              sessionDot === "open"
                ? "bg-[#22c55e]"
                : sessionDot === "pre"
                  ? "bg-[#f59e0b]"
                  : "bg-[#ef4444]";
            const dotTitle =
              sessionDot === "open"
                ? t.marketOpen
                : sessionDot === "pre"
                  ? t.preMarket
                  : sessionDot === "closed"
                    ? t.marketClosed
                    : undefined;

            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMarketFilter(key)}
                className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "zen-pill-active shadow-xs"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                {TAB_ICONS[key]}
                <span>{t.marketTabs[key]}</span>
                {sessionDot && (
                  <span
                    title={dotTitle}
                    aria-label={dotTitle}
                    className={`ml-0.5 h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Currency + Sort Icon + Compact Grid Popover + Add */}
        <div className="flex shrink-0 items-center justify-between gap-1.5 sm:justify-end">

        <div className="flex items-center gap-1">
          {/* Currency Switch ($ / ₺) */}
          <div
            role="radiogroup"
            aria-label="Display currency"
            className="flex h-8 items-center gap-0.5 rounded-lg p-0.5"
          >
            {(["USD", "TRY"] as const).map((cur) => {
              const selected = preferences.displayCurrency === cur;
              return (
                <button
                  key={cur}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDisplayCurrency(cur)}
                  className={`num inline-flex h-full w-7 items-center justify-center rounded-md text-xs font-semibold transition-colors duration-150 ${
                    selected
                      ? "zen-pill-active shadow-xs"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cur === "USD" ? "$" : "₺"}
                </button>
              );
            })}
          </div>

          {/* Icon-Only Sort Popover */}
          <div ref={sortRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setSortOpen((v) => !v);
                setColsOpen(false);
              }}
              title={sortOptions.find((o) => o.key === sortOption)?.label}
              aria-label="Sort cards"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 ${
                sortOption !== "custom"
                  ? "zen-pill-active text-[var(--color-up)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>

            {sortOpen && (
              <div
                style={{
                  background: "var(--bg-modal)",
                  borderColor: "var(--border-rail)",
                }}
                className="absolute left-0 top-9 z-50 w-44 rounded-xl border p-1 shadow-2xl sm:left-auto sm:right-0"
              >
                {sortOptions.map((opt) => {
                  const selected = sortOption === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setSortOption(opt.key);
                        setSortOpen(false);
                      }}
                      className={`flex h-7.5 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? "zen-pill-active"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-[var(--color-up)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact Single-Button Grid Column Popover (Saves horizontal bar space!) */}
          <div ref={colsRef} className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setColsOpen((v) => !v);
                setSortOpen(false);
              }}
              aria-label={t.columnsLabel}
              title={`${t.columnsLabel}: ${preferences.gridColumns}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="num font-semibold text-[var(--text-primary)]">
                {preferences.gridColumns}
              </span>
            </button>

            {colsOpen && (
              <div
                style={{
                  background: "var(--bg-modal)",
                  borderColor: "var(--border-rail)",
                }}
                className="absolute right-0 top-9 z-50 w-36 rounded-xl border p-1 shadow-2xl"
              >
                {COLUMN_OPTIONS.map((cols) => {
                  const selected = preferences.gridColumns === cols;
                  return (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => {
                        setGridColumns(cols);
                        setColsOpen(false);
                      }}
                      className={`flex h-7.5 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? "zen-pill-active"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="num">
                        {cols} {t.columnsLabel}
                      </span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 text-[var(--color-up)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Add / Command Search Button (⌘K) */}
        <button
          type="button"
          onClick={() => setSearchModalOpen(true)}
          className="zen-btn-subtle inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors duration-150"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t.addAsset}</span>
          <kbd className="num hidden rounded bg-[var(--bg-page)]/60 px-1 py-0.5 text-[10px] text-[var(--text-secondary)] 2xl:inline">
            ⌘K
          </kbd>
        </button>
      </div>
      </div>
    </div>
  );
}
