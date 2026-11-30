"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_COMMODITY_IDS,
  DEFAULT_GRID_CARD_IDS,
  DEFAULT_WATCHLIST_IDS,
} from "@/lib/catalog/default-assets";
import { TRANSLATIONS, type TranslationDict } from "@/lib/i18n/translations";
import { scanMarketAnomalies } from "@/lib/pulse-radar/engine";
import { buildExchangeSessionEvents } from "@/lib/pulse-radar/sessions";
import type {
  ActiveNavTab,
  AutonomousNotification,
  CryptoGlobalStats,
  CurrencyCode,
  GridColumnCount,
  LocaleCode,
  MarketFilter,
  MarketSnapshotResponse,
  PortfolioPosition,
  PublicUser,
  PulseAnomaly,
  SortOption,
  ThemeMode,
  UiScale,
  UnifiedAsset,
  UserPreferencesState,
  WidgetVisibility,
} from "@/types/market";

export type { ActiveNavTab, MarketFilter, SortOption };
export type StreamHealth = "live" | "connecting" | "polling";

interface BinanceMiniTickerMsg {
  s: string;
  c: string;
  o: string;
  h: string;
  l: string;
  q: string;
}

interface InitialTerminalData {
  readonly snapshot: MarketSnapshotResponse & {
    trendingPool?: readonly UnifiedAsset[];
  };
  readonly initialUser: PublicUser | null;
  readonly initialPreferences: UserPreferencesState | null;
}

interface TerminalContextValue {
  readonly t: TranslationDict;
  readonly activeTab: ActiveNavTab;
  readonly setActiveTab: (tab: ActiveNavTab) => void;
  readonly marketFilter: MarketFilter;
  readonly setMarketFilter: (filter: MarketFilter) => void;
  readonly sortOption: SortOption;
  readonly setSortOption: (sort: SortOption) => void;
  readonly streamHealth: StreamHealth;
  readonly assetsById: ReadonlyMap<string, UnifiedAsset>;
  readonly allAssets: readonly UnifiedAsset[];
  readonly fxUsdTry: number;
  readonly cryptoStats: CryptoGlobalStats;
  readonly anomalies: readonly PulseAnomaly[];
  readonly anomalyByAssetId: ReadonlyMap<string, PulseAnomaly>;
  readonly notifications: readonly AutonomousNotification[];
  readonly unreadCount: number;
  readonly user: PublicUser | null;
  readonly preferences: UserPreferencesState;
  readonly portfolioByAssetId: ReadonlyMap<string, PortfolioPosition>;
  readonly nowClock: Date;
  readonly lastSyncAt: number;
  readonly userDrawerOpen: boolean;
  readonly setUserDrawerOpen: (open: boolean) => void;
  readonly searchModalOpen: boolean;
  readonly setSearchModalOpen: (open: boolean) => void;
  readonly detailAssetId: string | null;
  readonly setDetailAssetId: (assetId: string | null) => void;
  readonly setTheme: (theme: ThemeMode) => void;
  readonly setLocale: (locale: LocaleCode) => void;
  readonly setUiScale: (scale: UiScale) => void;
  readonly setShowSparklines: (show: boolean) => void;
  readonly toggleWidgetVisibility: (key: keyof WidgetVisibility) => void;
  readonly resetBoardDefaults: () => void;
  readonly setGridColumns: (cols: GridColumnCount) => void;
  readonly setDisplayCurrency: (cur: CurrencyCode) => void;
  readonly setCardOrder: (nextOrder: readonly string[]) => void;
  readonly addCardToGrid: (assetId: string) => void;
  readonly removeCardFromGrid: (assetId: string) => void;
  readonly toggleWatchlistAsset: (assetId: string) => void;
  readonly toggleCommodityAsset: (assetId: string) => void;
  readonly upsertPortfolioPosition: (
    input: Omit<PortfolioPosition, "id" | "updatedAt"> & { id?: string }
  ) => void;
  readonly removePortfolioPosition: (positionId: string) => void;
  readonly markNotificationRead: (id: string) => void;
  readonly markAllNotificationsRead: () => void;
  readonly applyAuthenticatedSession: (
    user: PublicUser,
    prefs: UserPreferencesState
  ) => void;
  readonly signOut: () => Promise<void>;
}

const LOCAL_STORAGE_KEY = "finance-dashboard.preferences.v6";
const LEGACY_KEYS = [
  "finance-dashboard.preferences.v5",
  "panda0x.preferences.v4",
  "panda0x.preferences.v3",
  "zen.preferences.v2",
  "zen.preferences.v1",
];

const DEFAULT_WIDGETS: WidgetVisibility = {
  pulse: true,
  watchlist: true,
  trending: true,
  commodities: true,
  news: true,
};

const WS_ENDPOINTS = [
  process.env.NEXT_PUBLIC_BINANCE_WS_URL ||
    "wss://data-stream.binance.vision/ws/!miniTicker@arr",
  "wss://stream.binance.com:9443/ws/!miniTicker@arr",
];

function mergeWithCatalog(
  storedOrder: readonly string[] | undefined,
  hiddenIds: readonly string[] = []
): string[] {
  const hidden = new Set(hiddenIds);
  const catalogSet = new Set(DEFAULT_GRID_CARD_IDS);
  const base = Array.isArray(storedOrder) ? storedOrder : [];
  // Drop obsolete legacy IDs (e.g. old "US:AAPL" migrated to "NASDAQ:AAPL") unless custom
  const cleaned = base.filter(
    (id) => !hidden.has(id) && (catalogSet.has(id) || !id.startsWith("US:"))
  );
  const seen = new Set(cleaned);
  const out = [...cleaned];
  for (const id of DEFAULT_GRID_CARD_IDS) {
    if (!seen.has(id) && !hidden.has(id)) {
      out.push(id);
      seen.add(id);
    }
  }
  return out;
}

function buildInitialPreferences(
  serverPrefs: UserPreferencesState | null
): UserPreferencesState {
  if (serverPrefs) {
    return {
      ...serverPrefs,
      theme: serverPrefs.theme ?? "dark",
      locale: serverPrefs.locale ?? "en",
      uiScale: serverPrefs.uiScale ?? "100",
      showSparklines: serverPrefs.showSparklines ?? true,
      widgets: { ...DEFAULT_WIDGETS, ...(serverPrefs.widgets ?? {}) },
      activeNavTab: serverPrefs.activeNavTab ?? "dashboard",
      activeMarketFilter: serverPrefs.activeMarketFilter ?? "ALL",
      sortOption: serverPrefs.sortOption ?? "custom",
      hiddenCardIds: serverPrefs.hiddenCardIds ?? [],
      cardOrder: mergeWithCatalog(
        serverPrefs.cardOrder,
        serverPrefs.hiddenCardIds ?? []
      ),
    };
  }
  return {
    theme: "dark",
    locale: "en",
    uiScale: "100",
    showSparklines: true,
    widgets: { ...DEFAULT_WIDGETS },
    activeNavTab: "dashboard",
    activeMarketFilter: "ALL",
    sortOption: "custom",
    gridColumns: 5,
    displayCurrency: "USD",
    cardOrder: [...DEFAULT_GRID_CARD_IDS],
    hiddenCardIds: [],
    watchlistIds: [...DEFAULT_WATCHLIST_IDS],
    commodityIds: [...DEFAULT_COMMODITY_IDS],
    portfolio: [],
    readNotificationIds: [],
    updatedAt: Date.now(),
  };
}

const TerminalContext = createContext<TerminalContextValue | null>(null);

export function TerminalProvider({
  initialData,
  children,
}: {
  readonly initialData: InitialTerminalData;
  readonly children: React.ReactNode;
}) {
  const [streamHealth, setStreamHealth] = useState<StreamHealth>("connecting");
  const [userDrawerOpen, setUserDrawerOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [detailAssetId, setDetailAssetId] = useState<string | null>(null);
  const [nowClock, setNowClock] = useState<Date>(() => new Date());

  const [assetRecord, setAssetRecord] = useState<Record<string, UnifiedAsset>>(
    () => {
      const map: Record<string, UnifiedAsset> = {};
      for (const a of initialData.snapshot.assets) {
        map[a.id] = a;
      }
      if (initialData.snapshot.trendingPool) {
        for (const a of initialData.snapshot.trendingPool) {
          map[a.id] = a;
        }
      }
      return map;
    }
  );

  const [fxUsdTry, setFxUsdTry] = useState<number>(
    initialData.snapshot.fxUsdTry
  );
  const [cryptoStats, setCryptoStats] = useState<CryptoGlobalStats>(
    initialData.snapshot.cryptoStats
  );
  const [serverAnomalies, setServerAnomalies] = useState<
    readonly PulseAnomaly[]
  >(initialData.snapshot.anomalies);
  const [sessionEvents, setSessionEvents] = useState<
    readonly AutonomousNotification[]
  >(initialData.snapshot.sessionEvents);
  const [lastSyncAt, setLastSyncAt] = useState<number>(
    initialData.snapshot.generatedAt
  );

  const [user, setUser] = useState<PublicUser | null>(initialData.initialUser);
  const [preferences, setPreferences] = useState<UserPreferencesState>(() =>
    buildInitialPreferences(initialData.initialPreferences)
  );

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync HTML theme class, data-scale attribute & lang whenever preferences update
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", preferences.theme === "dark");
    root.classList.toggle("light", preferences.theme === "light");
    root.setAttribute("data-scale", preferences.uiScale);
    root.lang = preferences.locale;
  }, [preferences.theme, preferences.uiScale, preferences.locale]);

  // Global Cmd+K / Ctrl+K shortcut to open instant multi-market search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 60s market session clock tick
  useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Hydrate persisted user preferences on mount
  useEffect(() => {
    if (initialData.initialUser) return;
    try {
      let raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      let isLegacy = false;
      if (!raw) {
        for (const key of LEGACY_KEYS) {
          const candidate = window.localStorage.getItem(key);
          if (candidate) {
            raw = candidate;
            isLegacy = true;
            break;
          }
        }
      }
      if (!raw) return;

      const parsed = JSON.parse(raw) as Partial<UserPreferencesState>;
      const hidden = Array.isArray(parsed.hiddenCardIds)
        ? parsed.hiddenCardIds
        : [];

      setPreferences((prev) => {
        const validMarket =
          parsed.activeMarketFilter === "ALL" ||
          parsed.activeMarketFilter === "CRYPTO" ||
          parsed.activeMarketFilter === "NASDAQ" ||
          parsed.activeMarketFilter === "SP500" ||
          parsed.activeMarketFilter === "BIST" ||
          parsed.activeMarketFilter === "INDICES" ||
          parsed.activeMarketFilter === "FX" ||
          parsed.activeMarketFilter === "COMMODITY"
            ? parsed.activeMarketFilter
            : prev.activeMarketFilter;

        const validNav =
          parsed.activeNavTab === "dashboard" ||
          parsed.activeNavTab === "portfolio"
            ? parsed.activeNavTab
            : prev.activeNavTab;

        const validSort =
          parsed.sortOption === "mcap_desc" ||
          parsed.sortOption === "custom" ||
          parsed.sortOption === "change_desc" ||
          parsed.sortOption === "change_asc" ||
          parsed.sortOption === "volume_desc"
            ? parsed.sortOption
            : prev.sortOption;

        const hydrated: UserPreferencesState = {
          theme:
            parsed.theme === "light" || parsed.theme === "dark"
              ? parsed.theme
              : prev.theme,
          locale:
            parsed.locale === "tr" || parsed.locale === "en"
              ? parsed.locale
              : prev.locale,
          uiScale: isLegacy
            ? "100"
            : parsed.uiScale === "100" ||
                parsed.uiScale === "110" ||
                parsed.uiScale === "115"
              ? parsed.uiScale
              : prev.uiScale,
          showSparklines:
            typeof parsed.showSparklines === "boolean"
              ? parsed.showSparklines
              : prev.showSparklines,
          widgets: {
            ...DEFAULT_WIDGETS,
            ...(parsed.widgets ?? {}),
          },
          activeNavTab: validNav,
          activeMarketFilter: validMarket,
          sortOption: validSort,
          gridColumns:
            parsed.gridColumns === 3 ||
            parsed.gridColumns === 4 ||
            parsed.gridColumns === 5 ||
            parsed.gridColumns === 6
              ? parsed.gridColumns
              : prev.gridColumns,
          displayCurrency:
            parsed.displayCurrency === "TRY" || parsed.displayCurrency === "USD"
              ? parsed.displayCurrency
              : prev.displayCurrency,
          cardOrder: isLegacy
            ? [...DEFAULT_GRID_CARD_IDS]
            : mergeWithCatalog(parsed.cardOrder, hidden),
          hiddenCardIds: hidden,
          watchlistIds: isLegacy
            ? [...DEFAULT_WATCHLIST_IDS]
            : Array.isArray(parsed.watchlistIds) &&
                parsed.watchlistIds.length > 0
              ? parsed.watchlistIds
              : prev.watchlistIds,
          commodityIds:
            Array.isArray(parsed.commodityIds) && parsed.commodityIds.length > 0
              ? parsed.commodityIds
              : prev.commodityIds,
          portfolio: Array.isArray(parsed.portfolio)
            ? parsed.portfolio
            : prev.portfolio,
          readNotificationIds: Array.isArray(parsed.readNotificationIds)
            ? parsed.readNotificationIds
            : prev.readNotificationIds,
          updatedAt: Date.now(),
        };

        window.localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify(hydrated)
        );
        return hydrated;
      });
    } catch {
      // Ignore malformed storage
    }
  }, [initialData.initialUser]);

  const commitPreferences = useCallback(
    (updater: (prev: UserPreferencesState) => UserPreferencesState) => {
      setPreferences((prev) => {
        const next = { ...updater(prev), updatedAt: Date.now() };
        try {
          window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }

        if (user) {
          if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
          syncTimerRef.current = setTimeout(() => {
            void fetch("/api/user/state", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(next),
            }).catch(() => {});
          }, 300);
        }

        return next;
      });
    },
    [user]
  );

  const customTrackedIds = useMemo(() => {
    const ids = new Set<string>([
      ...preferences.cardOrder,
      ...preferences.watchlistIds,
      ...preferences.commodityIds,
      ...preferences.portfolio.map((p) => p.assetId),
    ]);
    return Array.from(ids);
  }, [
    preferences.cardOrder,
    preferences.watchlistIds,
    preferences.commodityIds,
    preferences.portfolio,
  ]);

  const refreshSnapshot = useCallback(async (ids: readonly string[]) => {
    try {
      const qs = encodeURIComponent(ids.join(","));
      const res = await fetch(`/api/market/snapshot?ids=${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as MarketSnapshotResponse & {
        trendingPool?: readonly UnifiedAsset[];
      };

      setAssetRecord((prev) => {
        const next = { ...prev };
        for (const item of data.assets) {
          next[item.id] = item;
        }
        if (data.trendingPool) {
          for (const item of data.trendingPool) {
            next[item.id] = item;
          }
        }
        return next;
      });
      setFxUsdTry(data.fxUsdTry);
      setCryptoStats(data.cryptoStats);
      setServerAnomalies(data.anomalies);
      setSessionEvents(data.sessionEvents);
      setLastSyncAt(data.generatedAt);
    } catch {
      // Retain in-memory telemetry
    }
  }, []);

  useEffect(() => {
    const missing = customTrackedIds.filter((id) => !assetRecord[id]);
    if (missing.length > 0) {
      void refreshSnapshot(customTrackedIds);
    }
  }, [customTrackedIds, assetRecord, refreshSnapshot]);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshSnapshot(customTrackedIds);
    }, 30_000);
    return () => clearInterval(interval);
  }, [customTrackedIds, refreshSnapshot]);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let flushTimer: ReturnType<typeof setInterval> | null = null;
    let unmounted = false;
    let endpointIndex = 0;

    const pendingTicks = new Map<string, BinanceMiniTickerMsg>();

    const flushPending = () => {
      if (pendingTicks.size === 0) return;
      const snapshotTicks = new Map(pendingTicks);
      pendingTicks.clear();

      setAssetRecord((prev) => {
        let mutated = false;
        const next = { ...prev };
        const now = Date.now();

        for (const [providerSym, tick] of snapshotTicks) {
          if (!providerSym.endsWith("USDT")) continue;
          const sym = providerSym.slice(0, -4);
          const id = `CRYPTO:${sym}`;
          const current = next[id];
          if (!current) continue;

          const close = Number(tick.c);
          const open24 = Number(tick.o);
          if (!Number.isFinite(close) || close <= 0) continue;

          const pct =
            open24 > 0 ? ((close - open24) / open24) * 100 : current.change24h;

          if (
            close === current.price &&
            Math.abs(pct - current.change24h) < 0.005
          ) {
            continue;
          }

          const updatedSparkline =
            current.sparkline.length >= 2
              ? [...current.sparkline.slice(0, -1), close]
              : [open24 || close, close];

          next[id] = {
            ...current,
            price: close,
            change24h: pct,
            high24h: Number(tick.h) || current.high24h,
            low24h: Number(tick.l) || current.low24h,
            volume24h: Number(tick.q) || current.volume24h,
            marketCapUsd:
              current.marketCapUsd && current.price > 0
                ? (current.marketCapUsd / current.price) * close
                : current.marketCapUsd,
            sparkline: updatedSparkline,
            updatedAt: now,
          };
          mutated = true;
        }

        if (mutated) {
          setLastSyncAt(now);
        }
        return mutated ? next : prev;
      });
    };

    const connect = () => {
      if (unmounted) return;
      const url = WS_ENDPOINTS[endpointIndex % WS_ENDPOINTS.length]!;
      setStreamHealth("connecting");

      try {
        ws = new WebSocket(url);

        ws.onopen = () => {
          if (unmounted) return;
          setStreamHealth("live");
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data as string) as unknown;
            if (Array.isArray(parsed)) {
              for (const row of parsed as BinanceMiniTickerMsg[]) {
                if (row && typeof row.s === "string") {
                  pendingTicks.set(row.s, row);
                }
              }
            }
          } catch {
            // Ignore malformed frame
          }
        };

        ws.onerror = () => {
          ws?.close();
        };

        ws.onclose = () => {
          if (unmounted) return;
          setStreamHealth("polling");
          endpointIndex += 1;
          reconnectTimer = setTimeout(connect, 3500);
        };
      } catch {
        setStreamHealth("polling");
        endpointIndex += 1;
        reconnectTimer = setTimeout(connect, 5000);
      }
    };

    connect();
    flushTimer = setInterval(flushPending, 320);

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (flushTimer) clearInterval(flushTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, []);

  const allAssets = useMemo(() => Object.values(assetRecord), [assetRecord]);

  const assetsById = useMemo(() => {
    const m = new Map<string, UnifiedAsset>();
    for (const a of allAssets) m.set(a.id, a);
    return m;
  }, [allAssets]);

  const anomalies = useMemo(() => {
    const liveDetected = scanMarketAnomalies(
      allAssets,
      lastSyncAt,
      preferences.locale
    );
    const merged = new Map<string, PulseAnomaly>();
    for (const item of [
      ...liveDetected,
      ...(preferences.locale === "en" ? serverAnomalies : []),
    ]) {
      if (!merged.has(item.assetId)) {
        merged.set(item.assetId, item);
      }
    }
    return Array.from(merged.values()).slice(0, 8);
  }, [allAssets, serverAnomalies, lastSyncAt, preferences.locale]);

  const anomalyByAssetId = useMemo(() => {
    const map = new Map<string, PulseAnomaly>();
    for (const anomaly of anomalies) {
      if (!map.has(anomaly.assetId)) {
        map.set(anomaly.assetId, anomaly);
      }
    }
    return map;
  }, [anomalies]);

  const portfolioByAssetId = useMemo(() => {
    const map = new Map<string, PortfolioPosition>();
    for (const pos of preferences.portfolio) {
      map.set(pos.assetId, pos);
    }
    return map;
  }, [preferences.portfolio]);

  const notifications = useMemo<readonly AutonomousNotification[]>(() => {
    const list: AutonomousNotification[] = [];

    for (const a of anomalies) {
      list.push({
        id: a.id,
        category: "ANOMALY",
        title: a.headline,
        body: a.summary,
        assetId: a.assetId,
        symbol: a.symbol,
        market: a.market,
        metricBadge: a.metricLabel,
        direction: a.direction,
        timestamp: a.detectedAt,
      });
    }

    const isTr = preferences.locale === "tr";
    const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
    for (const pos of preferences.portfolio) {
      const live = assetsById.get(pos.assetId);
      if (!live) continue;
      const threshold =
        live.market === "CRYPTO"
          ? 4.5
          : live.market === "COMMODITY" || live.market === "FX"
            ? 1.8
            : 3.0;

      if (Math.abs(live.change24h) >= threshold) {
        const up = live.change24h >= 0;
        const pctStr = `${up ? "+" : ""}${live.change24h.toFixed(1)}%`;
        list.push({
          id: `portfolio:move:${pos.assetId}:${hourBucket}`,
          category: "PORTFOLIO",
          title: isTr
            ? `${live.symbol} pozisyonunuz ${pctStr} ${up ? "yükselişte" : "düşüşte"}`
            : `${live.symbol} holding ${up ? "up" : "down"} ${pctStr}`,
          body: isTr
            ? `${pos.quantity} adet ${live.symbol} pozisyonunuzda dikkat çekici günlük hareket.`
            : `Significant daily movement on your ${pos.quantity} ${live.symbol} position.`,
          assetId: live.id,
          symbol: live.symbol,
          market: live.market,
          metricBadge: pctStr,
          direction: up ? "bullish" : "bearish",
          timestamp: live.updatedAt,
        });
      }
    }

    const localizedSessions = buildExchangeSessionEvents(
      nowClock,
      preferences.locale
    );
    for (const s of localizedSessions.length > 0
      ? localizedSessions
      : sessionEvents) {
      list.push(s);
    }

    return list;
  }, [
    anomalies,
    preferences.portfolio,
    preferences.locale,
    assetsById,
    nowClock,
    sessionEvents,
  ]);

  const readSet = useMemo(
    () => new Set(preferences.readNotificationIds),
    [preferences.readNotificationIds]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)).length,
    [notifications, readSet]
  );

  // Setters persisted immediately to localStorage + DB
  const setTheme = useCallback(
    (theme: ThemeMode) => {
      commitPreferences((prev) => ({ ...prev, theme }));
    },
    [commitPreferences]
  );

  const setLocale = useCallback(
    (locale: LocaleCode) => {
      commitPreferences((prev) => ({ ...prev, locale }));
    },
    [commitPreferences]
  );

  const setUiScale = useCallback(
    (uiScale: UiScale) => {
      commitPreferences((prev) => ({ ...prev, uiScale }));
    },
    [commitPreferences]
  );

  const setShowSparklines = useCallback(
    (showSparklines: boolean) => {
      commitPreferences((prev) => ({ ...prev, showSparklines }));
    },
    [commitPreferences]
  );

  const toggleWidgetVisibility = useCallback(
    (key: keyof WidgetVisibility) => {
      commitPreferences((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          [key]: !prev.widgets[key],
        },
      }));
    },
    [commitPreferences]
  );

  const resetBoardDefaults = useCallback(() => {
    commitPreferences((prev) => ({
      ...prev,
      cardOrder: [...DEFAULT_GRID_CARD_IDS],
      hiddenCardIds: [],
      watchlistIds: [...DEFAULT_WATCHLIST_IDS],
      commodityIds: [...DEFAULT_COMMODITY_IDS],
      gridColumns: 5,
      sortOption: "custom",
    }));
  }, [commitPreferences]);

  const setActiveTab = useCallback(
    (tab: ActiveNavTab) => {
      commitPreferences((prev) => ({ ...prev, activeNavTab: tab }));
    },
    [commitPreferences]
  );

  const setMarketFilter = useCallback(
    (filter: MarketFilter) => {
      commitPreferences((prev) => ({ ...prev, activeMarketFilter: filter }));
    },
    [commitPreferences]
  );

  const setSortOption = useCallback(
    (sort: SortOption) => {
      commitPreferences((prev) => ({ ...prev, sortOption: sort }));
    },
    [commitPreferences]
  );

  const setGridColumns = useCallback(
    (cols: GridColumnCount) => {
      commitPreferences((prev) => ({ ...prev, gridColumns: cols }));
    },
    [commitPreferences]
  );

  const setDisplayCurrency = useCallback(
    (cur: CurrencyCode) => {
      commitPreferences((prev) => ({ ...prev, displayCurrency: cur }));
    },
    [commitPreferences]
  );

  const setCardOrder = useCallback(
    (nextOrder: readonly string[]) => {
      commitPreferences((prev) => ({ ...prev, cardOrder: [...nextOrder] }));
    },
    [commitPreferences]
  );

  const addCardToGrid = useCallback(
    (assetId: string) => {
      commitPreferences((prev) => {
        const nextHidden = prev.hiddenCardIds.filter((id) => id !== assetId);
        if (prev.cardOrder.includes(assetId)) {
          return { ...prev, hiddenCardIds: nextHidden };
        }
        return {
          ...prev,
          hiddenCardIds: nextHidden,
          cardOrder: [assetId, ...prev.cardOrder],
        };
      });
    },
    [commitPreferences]
  );

  const removeCardFromGrid = useCallback(
    (assetId: string) => {
      commitPreferences((prev) => ({
        ...prev,
        cardOrder: prev.cardOrder.filter((id) => id !== assetId),
        hiddenCardIds: prev.hiddenCardIds.includes(assetId)
          ? prev.hiddenCardIds
          : [...prev.hiddenCardIds, assetId],
      }));
    },
    [commitPreferences]
  );

  const toggleWatchlistAsset = useCallback(
    (assetId: string) => {
      commitPreferences((prev) => {
        const exists = prev.watchlistIds.includes(assetId);
        return {
          ...prev,
          watchlistIds: exists
            ? prev.watchlistIds.filter((id) => id !== assetId)
            : [assetId, ...prev.watchlistIds],
        };
      });
    },
    [commitPreferences]
  );

  const toggleCommodityAsset = useCallback(
    (assetId: string) => {
      commitPreferences((prev) => {
        const exists = prev.commodityIds.includes(assetId);
        if (exists && prev.commodityIds.length <= 2) return prev;
        return {
          ...prev,
          commodityIds: exists
            ? prev.commodityIds.filter((id) => id !== assetId)
            : [...prev.commodityIds, assetId],
        };
      });
    },
    [commitPreferences]
  );

  const upsertPortfolioPosition = useCallback(
    (input: Omit<PortfolioPosition, "id" | "updatedAt"> & { id?: string }) => {
      commitPreferences((prev) => {
        const now = Date.now();
        const existingIdx = prev.portfolio.findIndex(
          (p) => p.id === input.id || p.assetId === input.assetId
        );
        const nextList = [...prev.portfolio];

        if (existingIdx >= 0) {
          const existing = nextList[existingIdx]!;
          nextList[existingIdx] = {
            ...existing,
            quantity: input.quantity,
            avgBuyPrice: input.avgBuyPrice,
            buyCurrency: input.buyCurrency,
            updatedAt: now,
          };
        } else {
          nextList.unshift({
            id:
              input.id ||
              `pos_${now}_${Math.random().toString(36).slice(2, 7)}`,
            assetId: input.assetId,
            symbol: input.symbol,
            name: input.name,
            market: input.market,
            quantity: input.quantity,
            avgBuyPrice: input.avgBuyPrice,
            buyCurrency: input.buyCurrency,
            updatedAt: now,
          });
        }

        return { ...prev, portfolio: nextList };
      });
    },
    [commitPreferences]
  );

  const removePortfolioPosition = useCallback(
    (positionId: string) => {
      commitPreferences((prev) => ({
        ...prev,
        portfolio: prev.portfolio.filter((p) => p.id !== positionId),
      }));
    },
    [commitPreferences]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      commitPreferences((prev) => {
        if (prev.readNotificationIds.includes(id)) return prev;
        return {
          ...prev,
          readNotificationIds: [...prev.readNotificationIds, id],
        };
      });
    },
    [commitPreferences]
  );

  const markAllNotificationsRead = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    commitPreferences((prev) => {
      const merged = Array.from(
        new Set([...prev.readNotificationIds, ...allIds])
      );
      return { ...prev, readNotificationIds: merged };
    });
  }, [notifications, commitPreferences]);

  const applyAuthenticatedSession = useCallback(
    (authedUser: PublicUser, prefs: UserPreferencesState) => {
      setUser(authedUser);
      const hydrated = buildInitialPreferences(prefs);
      setPreferences(hydrated);
      try {
        window.localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify(hydrated)
        );
      } catch {
        // Ignore
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  const t = TRANSLATIONS[preferences.locale];

  const value = useMemo<TerminalContextValue>(
    () => ({
      t,
      activeTab: preferences.activeNavTab,
      setActiveTab,
      marketFilter: preferences.activeMarketFilter,
      setMarketFilter,
      sortOption: preferences.sortOption,
      setSortOption,
      streamHealth,
      assetsById,
      allAssets,
      fxUsdTry,
      cryptoStats,
      anomalies,
      anomalyByAssetId,
      notifications,
      unreadCount,
      user,
      preferences,
      portfolioByAssetId,
      nowClock,
      lastSyncAt,
      userDrawerOpen,
      setUserDrawerOpen,
      searchModalOpen,
      setSearchModalOpen,
      detailAssetId,
      setDetailAssetId,
      setTheme,
      setLocale,
      setUiScale,
      setShowSparklines,
      toggleWidgetVisibility,
      resetBoardDefaults,
      setGridColumns,
      setDisplayCurrency,
      setCardOrder,
      addCardToGrid,
      removeCardFromGrid,
      toggleWatchlistAsset,
      toggleCommodityAsset,
      upsertPortfolioPosition,
      removePortfolioPosition,
      markNotificationRead,
      markAllNotificationsRead,
      applyAuthenticatedSession,
      signOut,
    }),
    [
      t,
      preferences,
      setActiveTab,
      setMarketFilter,
      setSortOption,
      streamHealth,
      assetsById,
      allAssets,
      fxUsdTry,
      cryptoStats,
      anomalies,
      anomalyByAssetId,
      notifications,
      unreadCount,
      user,
      portfolioByAssetId,
      nowClock,
      lastSyncAt,
      userDrawerOpen,
      searchModalOpen,
      detailAssetId,
      setTheme,
      setLocale,
      setUiScale,
      setShowSparklines,
      toggleWidgetVisibility,
      resetBoardDefaults,
      setGridColumns,
      setDisplayCurrency,
      setCardOrder,
      addCardToGrid,
      removeCardFromGrid,
      toggleWatchlistAsset,
      toggleCommodityAsset,
      upsertPortfolioPosition,
      removePortfolioPosition,
      markNotificationRead,
      markAllNotificationsRead,
      applyAuthenticatedSession,
      signOut,
    ]
  );

  return (
    <TerminalContext.Provider value={value}>
      {children}
    </TerminalContext.Provider>
  );
}

export function useTerminal(): TerminalContextValue {
  const ctx = useContext(TerminalContext);
  if (!ctx) {
    throw new Error("useTerminal must be used inside <TerminalProvider>");
  }
  return ctx;
}
