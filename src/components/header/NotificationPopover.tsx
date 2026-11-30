"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bell,
  BellRing,
  Briefcase,
  CheckCheck,
  Clock,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { AssetLogo } from "@/components/visual/AssetLogo";
import type { CatalogAssetSeed } from "@/lib/catalog/default-assets";
import {
  convertCurrency,
  formatAssetPrice,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import { formatTimeAgo, localizeAssetName } from "@/lib/i18n/translations";
import type { CurrencyCode, PriceAlertCondition } from "@/types/market";

type PopoverTab = "inbox" | "alerts";

export function NotificationPopover() {
  const {
    t,
    assetsById,
    fxUsdTry,
    notifications,
    unreadCount,
    preferences,
    setActiveTab,
    setDetailAssetId,
    addPriceAlert,
    removePriceAlert,
    rearmPriceAlert,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    clearAllNotifications,
  } = useTerminal();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PopoverTab>("inbox");
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CatalogAssetSeed[]>([]);
  const [selectedSeed, setSelectedSeed] = useState<CatalogAssetSeed | null>(
    null
  );
  const [condition, setCondition] = useState<PriceAlertCondition>("above");
  const [targetPriceStr, setTargetPriceStr] = useState("");
  const [alertCurrency, setAlertCurrency] = useState<CurrencyCode>("USD");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !creating || selectedSeed) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/market/search?q=${encodeURIComponent(query)}&market=ALL`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { results?: CatalogAssetSeed[] };
        setSearchResults((json.results ?? []).slice(0, 6));
      } catch {
        // Ignore
      }
    }, 140);
    return () => clearTimeout(timer);
  }, [open, creating, selectedSeed, query]);

  const readSet = useMemo(
    () => new Set(preferences.readNotificationIds),
    [preferences.readNotificationIds]
  );

  const alerts = preferences.priceAlerts ?? [];
  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => !a.triggeredAt).length,
    [alerts]
  );

  const handleSelectSeed = (seed: CatalogAssetSeed) => {
    setSelectedSeed(seed);
    const live = assetsById.get(seed.id);
    const defaultCur: CurrencyCode =
      seed.market === "BIST" ? "TRY" : preferences.displayCurrency;
    setAlertCurrency(defaultCur);
    if (live && live.price > 0) {
      const converted = convertCurrency(
        live.price,
        live.currency,
        defaultCur,
        fxUsdTry
      );
      // Suggest a realistic +2% default target above current price
      const suggested = converted * 1.02;
      setTargetPriceStr(
        suggested < 1 ? suggested.toPrecision(4) : suggested.toFixed(2)
      );
      setCondition("above");
    } else {
      setTargetPriceStr("");
    }
  };

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSeed) return;
    const target = Number(targetPriceStr);
    if (!Number.isFinite(target) || target <= 0) return;

    addPriceAlert({
      assetId: selectedSeed.id,
      symbol: selectedSeed.symbol,
      name: selectedSeed.name,
      market: selectedSeed.market,
      condition,
      targetPrice: target,
      currency: alertCurrency,
    });
    setSelectedSeed(null);
    setQuery("");
    setTargetPriceStr("");
    setCreating(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.signalStream}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
      >
        <Bell className="h-4 w-4" strokeWidth={1.8} />
        {unreadCount > 0 && (
          <span className="num absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-up)] px-1 text-[9.5px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.signalStream}
          style={{
            background: "var(--bg-modal)",
            borderColor: "var(--border-rail)",
          }}
          className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-2xl border shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-[368px]"
        >
          {/* Top Header + Clean 2-Tab Switcher (Inbox | Price Alerts) */}
          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="border-b px-4 pb-2.5 pt-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label={t.signalStream}
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "inbox"}
                  onClick={() => setTab("inbox")}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                    tab === "inbox"
                      ? "zen-pill-active"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{t.notifInboxTab}</span>
                  {unreadCount > 0 && (
                    <span className="num text-[11px] text-[var(--color-up)]">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "alerts"}
                  onClick={() => setTab("alerts")}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                    tab === "alerts"
                      ? "zen-pill-active"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{t.notifAlertsTab}</span>
                  {activeAlertsCount > 0 && (
                    <span className="num text-[11px] text-[var(--text-muted)]">
                      {activeAlertsCount}
                    </span>
                  )}
                </button>
              </div>

              {tab === "inbox" ? (
                <div className="flex items-center gap-0.5">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      title={t.markRead}
                      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span>{t.markRead}</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllNotifications}
                      title={t.clearAll}
                      className="inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                    >
                      {t.clearAll}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCreating((v) => !v);
                    setSelectedSeed(null);
                    setQuery("");
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-btn-hover)]"
                >
                  {creating ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>{t.notifNewAlert}</span>
                </button>
              )}
            </div>
          </div>

          {/* Body: Tab 1 — Personal Event Inbox */}
          {tab === "inbox" ? (
            <div className="max-h-[360px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="px-6 py-9 text-center">
                  <Bell className="mx-auto h-5 w-5 text-[var(--text-muted)]" />
                  <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)]">
                    {t.notifEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t.notifEmptyBody}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTab("alerts");
                      setCreating(true);
                    }}
                    className="zen-btn-subtle mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.notifNewAlert}</span>
                  </button>
                </div>
              ) : (
                notifications.map((item) => {
                  const isRead = readSet.has(item.id);
                  const accentColor =
                    item.direction === "bullish"
                      ? "text-[var(--color-up)]"
                      : item.direction === "bearish"
                        ? "text-[var(--color-down)]"
                        : "text-[var(--text-secondary)]";

                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        markNotificationRead(item.id);
                        if (item.assetId) {
                          setDetailAssetId(item.assetId);
                          setOpen(false);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          markNotificationRead(item.id);
                          if (item.assetId) {
                            setDetailAssetId(item.assetId);
                            setOpen(false);
                          }
                        }
                      }}
                      className={`group flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 text-left transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]/55 ${
                        isRead ? "opacity-60" : ""
                      }`}
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-rail-inner)]">
                        {item.category === "PRICE_ALERT" ? (
                          <BellRing className={`h-3 w-3 ${accentColor}`} />
                        ) : item.category === "ANOMALY" ? (
                          <Radio className={`h-3 w-3 ${accentColor}`} />
                        ) : item.category === "PORTFOLIO" ? (
                          <Briefcase className={`h-3 w-3 ${accentColor}`} />
                        ) : (
                          <Clock className="h-3 w-3 text-[var(--text-secondary)]" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                            {item.title}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {!isRead && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dismissNotification(item.id);
                              }}
                              aria-label="Dismiss notification"
                              className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] opacity-0 transition-opacity hover:text-[var(--text-primary)] group-hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                          {item.body}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          {item.metricBadge ? (
                            <span className={`num font-medium ${accentColor}`}>
                              {item.metricBadge}
                            </span>
                          ) : (
                            <span />
                          )}
                          <span className="num text-[var(--text-muted)]">
                            {formatTimeAgo(item.timestamp, preferences.locale)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* Body: Tab 2 — Personal Price Alerts Manager */
            <div className="max-h-[360px] overflow-y-auto">
              {creating && (
                <div
                  style={{ borderColor: "var(--border-subtle)" }}
                  className="border-b px-4 py-3"
                >
                  {!selectedSeed ? (
                    <div>
                      <div
                        style={{
                          background: "var(--bg-input)",
                          borderColor: "var(--border-input)",
                        }}
                        className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
                      >
                        <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <input
                          type="text"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder={t.searchPlaceholder}
                          autoFocus
                          className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                        />
                      </div>
                      <div className="mt-2 max-h-40 space-y-0.5 overflow-y-auto">
                        {searchResults.map((seed) => {
                          const live = assetsById.get(seed.id);
                          return (
                            <button
                              key={seed.id}
                              type="button"
                              onClick={() => handleSelectSeed(seed)}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-[var(--bg-btn-hover)]"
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
                                  {localizeAssetName(
                                    seed.name,
                                    preferences.locale
                                  )}
                                </span>
                              </div>
                              {live && (
                                <span className="num shrink-0 text-[11px] text-[var(--text-secondary)]">
                                  {formatUnifiedAssetQuote(
                                    live,
                                    preferences.displayCurrency,
                                    fxUsdTry
                                  )}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleCreateAlert} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AssetLogo
                            assetId={selectedSeed.id}
                            symbol={selectedSeed.symbol}
                            name={selectedSeed.name}
                            market={selectedSeed.market}
                            size={22}
                          />
                          <span className="num text-xs font-semibold text-[var(--text-primary)]">
                            {selectedSeed.symbol}
                          </span>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {localizeAssetName(
                              selectedSeed.name,
                              preferences.locale
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedSeed(null)}
                          className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg p-0.5">
                          {(
                            [
                              ["above", t.notifAlertAbove],
                              ["below", t.notifAlertBelow],
                            ] as const
                          ).map(([cond, label]) => (
                            <button
                              key={cond}
                              type="button"
                              onClick={() => setCondition(cond)}
                              className={`h-full rounded-md px-2 text-[11px] font-medium ${
                                condition === cond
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
                          value={targetPriceStr}
                          onChange={(e) => setTargetPriceStr(e.target.value)}
                          placeholder={t.notifAlertTargetPlaceholder}
                          style={{
                            background: "var(--bg-input)",
                            borderColor: "var(--border-input)",
                          }}
                          className="num h-8 min-w-0 flex-1 rounded-lg border px-2.5 text-xs text-[var(--text-primary)] focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setAlertCurrency((c) =>
                              c === "USD" ? "TRY" : "USD"
                            )
                          }
                          className="zen-btn-subtle num h-8 shrink-0 rounded-lg px-2 text-[11px] font-medium"
                        >
                          {alertCurrency === "USD" ? "$" : "₺"}
                        </button>
                      </div>

                      <button
                        type="submit"
                        className="h-8 w-full rounded-lg bg-[var(--accent-indigo)] text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      >
                        {t.notifSetAlert}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {alerts.length === 0 ? (
                <div className="px-6 py-8 text-center">
                  <BellRing className="mx-auto h-5 w-5 text-[var(--text-muted)]" />
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t.notifNoAlerts}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {alerts.map((alert) => {
                    const live = assetsById.get(alert.assetId);
                    const triggered = Boolean(alert.triggeredAt);
                    return (
                      <div
                        key={alert.id}
                        onClick={() => {
                          setDetailAssetId(alert.assetId);
                          setOpen(false);
                        }}
                        className="group flex cursor-pointer items-center justify-between gap-2.5 px-4 py-2.5 transition-colors hover:bg-[var(--bg-btn-hover)]/55"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AssetLogo
                            assetId={alert.assetId}
                            symbol={alert.symbol}
                            name={alert.name}
                            market={alert.market}
                            size={24}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="num text-xs font-semibold text-[var(--text-primary)]">
                                {alert.symbol}
                              </span>
                              <span
                                className={`num text-xs font-medium ${
                                  alert.condition === "above"
                                    ? "text-[var(--color-up)]"
                                    : "text-[var(--color-down)]"
                                }`}
                              >
                                {alert.condition === "above" ? "≥" : "≤"}{" "}
                                {formatAssetPrice(
                                  alert.targetPrice,
                                  alert.currency
                                )}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                              <span
                                className={
                                  triggered
                                    ? "text-[var(--color-up)]"
                                    : "text-[var(--text-secondary)]"
                                }
                              >
                                {triggered ? t.notifTriggered : t.notifActive}
                              </span>
                              {live && (
                                <span className="num">
                                  ·{" "}
                                  {formatAssetPrice(
                                    convertCurrency(
                                      live.price,
                                      live.currency,
                                      alert.currency,
                                      fxUsdTry
                                    ),
                                    alert.currency
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {triggered && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                rearmPriceAlert(alert.id);
                              }}
                              title={t.notifRearm}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removePriceAlert(alert.id);
                            }}
                            aria-label={`Remove ${alert.symbol} alert`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--color-down)]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quiet Footer Link to Full Market Radar */}
          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="border-t px-3 py-2"
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab("radar");
                setOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
            >
              <span>{t.radarOpenRadar}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
