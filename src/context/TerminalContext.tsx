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
import {
  convertCurrency,
  formatAssetPrice,
  formatAssetValue,
  isNativeOnlyQuoteAsset,
} from "@/lib/format/currency";
import { TRANSLATIONS, type TranslationDict } from "@/lib/i18n/translations";
import { scanMarketAnomalies } from "@/lib/pulse-radar/engine";
import {
  computeMarketRegime,
  type MacroRegimeSnapshot,
  type MarketRegimeKind,
} from "@/lib/pulse-radar/regime";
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
  PriceAlert,
  PriceAlertCondition,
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

export interface AlertToast {
  readonly id: string;
  readonly assetId: string;
  readonly symbol: string;
  readonly title: string;
  readonly body: string;
  readonly direction: "bullish" | "bearish";
}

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
  readonly radarMarketFilter: MarketFilter;
  readonly setRadarMarketFilter: (filter: MarketFilter) => void;
  readonly openRadarForMarket: (filter: MarketFilter) => void;
  readonly sortOption: SortOption;
  readonly setSortOption: (sort: SortOption) => void;
  readonly streamHealth: StreamHealth;
  readonly assetsById: ReadonlyMap<string, UnifiedAsset>;
  readonly allAssets: readonly UnifiedAsset[];
  readonly radarAssets: readonly UnifiedAsset[];
  readonly radarUpdatedAt: number;
  readonly radarPaused: boolean;
  readonly setRadarPaused: (paused: boolean) => void;
  readonly refreshRadarNow: () => void;
  readonly fxUsdTry: number;
  readonly cryptoStats: CryptoGlobalStats;
  readonly macroRegime: MacroRegimeSnapshot;
  readonly anomalies: readonly PulseAnomaly[];
  readonly liveSignalCount: number;
  readonly anomalyByAssetId: ReadonlyMap<string, PulseAnomaly>;
  readonly notifications: readonly AutonomousNotification[];
  readonly unreadCount: number;
  readonly user: PublicUser | null;
  readonly preferences: UserPreferencesState;
  readonly portfolioByAssetId: ReadonlyMap<string, PortfolioPosition>;
  readonly activeAlertsByAssetId: ReadonlyMap<string, readonly PriceAlert[]>;
  readonly activeToasts: readonly AlertToast[];
  readonly dismissToast: (id: string) => void;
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
  readonly addPriceAlert: (input: {
    assetId: string;
    symbol: string;
    name: string;
    market: UnifiedAsset["market"];
    condition: PriceAlertCondition;
    targetPrice: number;
    currency: CurrencyCode;
  }) => void;
  readonly removePriceAlert: (alertId: string) => void;
  readonly rearmPriceAlert: (alertId: string) => void;
  readonly markNotificationRead: (id: string) => void;
  readonly markAllNotificationsRead: () => void;
  readonly dismissNotification: (id: string) => void;
  readonly clearAllNotifications: () => void;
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
      priceAlerts: Array.isArray(serverPrefs.priceAlerts)
        ? serverPrefs.priceAlerts
        : [],
      dismissedNotificationIds: Array.isArray(
        serverPrefs.dismissedNotificationIds
      )
        ? serverPrefs.dismissedNotificationIds
        : [],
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
    priceAlerts: [],
    readNotificationIds: [],
    dismissedNotificationIds: [],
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
  const [radarAssets, setRadarAssets] = useState<readonly UnifiedAsset[]>(() =>
    Object.values(assetRecord)
  );
  const [radarUpdatedAt, setRadarUpdatedAt] = useState<number>(
    initialData.snapshot.generatedAt
  );
  const [radarPaused, setRadarPaused] = useState<boolean>(false);
  const [radarMarketFilter, setRadarMarketFilter] =
    useState<MarketFilter>("ALL");
  const [activeToasts, setActiveToasts] = useState<readonly AlertToast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setActiveToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const assetRecordRef = useRef<Record<string, UnifiedAsset>>(assetRecord);
  assetRecordRef.current = assetRecord;
  const radarPausedRef = useRef<boolean>(radarPaused);
  radarPausedRef.current = radarPaused;

  const refreshRadarNow = useCallback(() => {
    setRadarAssets(Object.values(assetRecordRef.current));
    setRadarUpdatedAt(Date.now());
  }, []);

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
          parsed.activeNavTab === "radar" ||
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
          priceAlerts: Array.isArray(parsed.priceAlerts)
            ? parsed.priceAlerts
            : prev.priceAlerts,
          readNotificationIds: Array.isArray(parsed.readNotificationIds)
            ? parsed.readNotificationIds
            : prev.readNotificationIds,
          dismissedNotificationIds: Array.isArray(
            parsed.dismissedNotificationIds
          )
            ? parsed.dismissedNotificationIds
            : prev.dismissedNotificationIds,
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
      ...preferences.priceAlerts.map((a) => a.assetId),
    ]);
    return Array.from(ids);
  }, [
    preferences.cardOrder,
    preferences.watchlistIds,
    preferences.commodityIds,
    preferences.portfolio,
    preferences.priceAlerts,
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
        assetRecordRef.current = next;
        if (!radarPausedRef.current) {
          setRadarAssets(Object.values(next));
          setRadarUpdatedAt(data.generatedAt);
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

  // Calm 15s Radar scan cadence decoupled from 320ms WebSocket price ticks
  useEffect(() => {
    if (radarPaused) return;
    const timer = setInterval(() => {
      setRadarAssets(Object.values(assetRecordRef.current));
      setRadarUpdatedAt(Date.now());
    }, 15_000);
    return () => clearInterval(timer);
  }, [radarPaused]);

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

  const signalFirstSeenRef = useRef<Map<string, number>>(new Map());
  const stickySignalsRef = useRef<
    Map<string, { anomaly: PulseAnomaly; lastConfirmedAt: number }>
  >(new Map());
  const stickyLocaleRef = useRef<LocaleCode>(preferences.locale);
  const prevRegimeRef = useRef<MarketRegimeKind | undefined>(undefined);

  const anomalies = useMemo(() => {
    const STICKY_TTL_MS = 3 * 60 * 1000;
    const scanNow = radarUpdatedAt || Date.now();

    if (stickyLocaleRef.current !== preferences.locale) {
      stickySignalsRef.current.clear();
      stickyLocaleRef.current = preferences.locale;
    }

    const liveDetected = scanMarketAnomalies(
      radarAssets,
      scanNow,
      preferences.locale
    );

    const freshByAsset = new Map<string, PulseAnomaly>();
    for (const item of [
      ...liveDetected,
      ...(preferences.locale === "en" ? serverAnomalies : []),
    ]) {
      if (!freshByAsset.has(item.assetId)) {
        const firstSeen = signalFirstSeenRef.current.get(item.id);
        const stableDetectedAt = firstSeen ?? item.detectedAt;
        if (firstSeen === undefined) {
          signalFirstSeenRef.current.set(item.id, stableDetectedAt);
        }
        const stabilized: PulseAnomaly = {
          ...item,
          detectedAt: stableDetectedAt,
        };
        freshByAsset.set(item.assetId, stabilized);
        stickySignalsRef.current.set(item.assetId, {
          anomaly: stabilized,
          lastConfirmedAt: scanNow,
        });
      }
    }

    // Retain recently-confirmed signals for 3 minutes to prevent boundary flicker
    for (const [assetId, entry] of stickySignalsRef.current.entries()) {
      if (freshByAsset.has(assetId)) continue;
      if (scanNow - entry.lastConfirmedAt <= STICKY_TTL_MS) {
        freshByAsset.set(assetId, entry.anomaly);
      } else {
        stickySignalsRef.current.delete(assetId);
      }
    }

    const combined = Array.from(freshByAsset.values());
    combined.sort((a, b) => {
      const aLive = a.sessionState !== "closed" ? 1 : 0;
      const bLive = b.sessionState !== "closed" ? 1 : 0;
      if (aLive !== bLive) return bLive - aLive;
      if (a.severity !== b.severity) {
        return a.severity === "high" ? -1 : 1;
      }
      // 4-point score deadband prevents cards from swapping places on minor noise
      if (Math.abs(b.score - a.score) >= 4) {
        return b.score - a.score;
      }
      return a.assetId.localeCompare(b.assetId);
    });

    return combined.slice(0, 16);
  }, [radarAssets, serverAnomalies, radarUpdatedAt, preferences.locale]);

  const liveSignalCount = useMemo(
    () => anomalies.filter((a) => a.sessionState !== "closed").length,
    [anomalies]
  );

  const macroRegime = useMemo(() => {
    const next = computeMarketRegime(
      radarAssets,
      cryptoStats,
      preferences.locale,
      prevRegimeRef.current
    );
    prevRegimeRef.current = next.regime;
    return next;
  }, [radarAssets, cryptoStats, preferences.locale]);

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

  const activeAlertsByAssetId = useMemo(() => {
    const map = new Map<string, PriceAlert[]>();
    for (const alert of preferences.priceAlerts) {
      if (alert.triggeredAt) continue;
      const bucket = map.get(alert.assetId) ?? [];
      bucket.push(alert);
      map.set(alert.assetId, bucket);
    }
    return map;
  }, [preferences.priceAlerts]);

  // Real-time Price Alert trigger monitor (fires against live WebSocket + SWR prices)
  useEffect(() => {
    const pending = preferences.priceAlerts.filter((a) => !a.triggeredAt);
    if (pending.length === 0) return;

    const triggeredIds = new Map<string, number>();
    const newToasts: AlertToast[] = [];
    const isTr = preferences.locale === "tr";

    for (const alert of pending) {
      const live = assetsById.get(alert.assetId);
      if (!live || live.price <= 0) continue;

      const useNativeUnit =
        isNativeOnlyQuoteAsset(live) || alert.currency === live.currency;
      const comparablePrice = useNativeUnit
        ? live.price
        : convertCurrency(live.price, live.currency, alert.currency, fxUsdTry);
      const hit =
        alert.condition === "above"
          ? comparablePrice >= alert.targetPrice
          : comparablePrice <= alert.targetPrice;

      if (hit) {
        triggeredIds.set(alert.id, comparablePrice);
        const targetText = useNativeUnit
          ? formatAssetValue(alert.targetPrice, live)
          : formatAssetPrice(alert.targetPrice, alert.currency);
        const liveText = useNativeUnit
          ? formatAssetValue(comparablePrice, live)
          : formatAssetPrice(comparablePrice, alert.currency);
        newToasts.push({
          id: `toast:${alert.id}:${Date.now()}`,
          assetId: alert.assetId,
          symbol: alert.symbol,
          direction: alert.condition === "above" ? "bullish" : "bearish",
          title: isTr
            ? `${alert.symbol} fiyat alarmı tetiklendi`
            : `${alert.symbol} price alert triggered`,
          body: isTr
            ? `${targetText} ${alert.condition === "above" ? "üzerine çıktı" : "altına indi"} (şu an ${liveText}).`
            : `Crossed ${alert.condition === "above" ? "above" : "below"} ${targetText} (now ${liveText}).`,
        });
      }
    }

    if (triggeredIds.size === 0) return;
    const now = Date.now();

    commitPreferences((prev) => ({
      ...prev,
      priceAlerts: prev.priceAlerts.map((a) => {
        const hitPrice = triggeredIds.get(a.id);
        return hitPrice !== undefined
          ? { ...a, triggeredAt: now, triggeredPrice: hitPrice }
          : a;
      }),
    }));

    if (newToasts.length > 0) {
      setActiveToasts((prev) => [...newToasts, ...prev].slice(0, 3));
      for (const toast of newToasts) {
        setTimeout(() => {
          setActiveToasts((prev) => prev.filter((item) => item.id !== toast.id));
        }, 6500);
      }
    }
  }, [
    assetsById,
    fxUsdTry,
    preferences.priceAlerts,
    preferences.locale,
    commitPreferences,
  ]);

  const dismissedSet = useMemo(
    () => new Set(preferences.dismissedNotificationIds ?? []),
    [preferences.dismissedNotificationIds]
  );

  // Personal event-driven Notification Inbox (never duplicates the global Radar table!)
  const notifications = useMemo<readonly AutonomousNotification[]>(() => {
    const list: AutonomousNotification[] = [];
    const isTr = preferences.locale === "tr";
    const personalAssetIds = new Set<string>([
      ...preferences.watchlistIds,
      ...preferences.portfolio.map((p) => p.assetId),
    ]);

    // 1. Triggered User Price Alerts (highest priority real notifications)
    for (const alert of preferences.priceAlerts) {
      if (!alert.triggeredAt) continue;
      const live = assetsById.get(alert.assetId);
      const useNativeUnit =
        Boolean(live) &&
        (isNativeOnlyQuoteAsset(live!) || alert.currency === live!.currency);
      const targetStr =
        useNativeUnit && live
          ? formatAssetValue(alert.targetPrice, live)
          : formatAssetPrice(alert.targetPrice, alert.currency);
      const hitStr =
        useNativeUnit && live
          ? formatAssetValue(alert.triggeredPrice ?? alert.targetPrice, live)
          : formatAssetPrice(
              alert.triggeredPrice ?? alert.targetPrice,
              alert.currency
            );
      list.push({
        id: `price-alert:${alert.id}:${alert.triggeredAt}`,
        category: "PRICE_ALERT",
        title: isTr
          ? `${alert.symbol} ${targetStr} ${alert.condition === "above" ? "üzerine çıktı" : "altına indi"}`
          : `${alert.symbol} crossed ${alert.condition === "above" ? "above" : "below"} ${targetStr}`,
        body: isTr
          ? `Fiyat alarmınız ${hitStr} seviyesinde tetiklendi.`
          : `Your target price alert triggered at ${hitStr}.`,
        assetId: alert.assetId,
        symbol: alert.symbol,
        market: alert.market,
        metricBadge: alert.condition === "above" ? `≥ ${targetStr}` : `≤ ${targetStr}`,
        direction: alert.condition === "above" ? "bullish" : "bearish",
        timestamp: alert.triggeredAt,
      });
    }

    // 2. Significant Portfolio Position Moves
    const hourBucket = Math.floor(nowClock.getTime() / (60 * 60 * 1000));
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

    // 3. Personal Watchlist / Portfolio High-Conviction Radar Signals ONLY
    const seenAssets = new Set<string>(
      list.map((n) => n.assetId).filter((x): x is string => Boolean(x))
    );
    for (const a of anomalies) {
      if (!personalAssetIds.has(a.assetId)) continue;
      if (seenAssets.has(a.assetId)) continue;
      if (a.sessionState === "closed") continue;
      if (a.score < 68) continue;
      seenAssets.add(a.assetId);
      list.push({
        id: a.id,
        category: "ANOMALY",
        title: a.headline,
        body: a.summary,
        assetId: a.assetId,
        symbol: a.symbol,
        market: a.market,
        metricBadge: a.shortTag || a.metricLabel,
        direction: a.direction,
        timestamp: a.detectedAt,
      });
    }

    // 4. Genuine Time-Bound Exchange Session Transitions Only (<=30m open/close)
    const localizedSessions = buildExchangeSessionEvents(
      nowClock,
      preferences.locale
    );
    for (const s of localizedSessions) {
      list.push(s);
    }

    return list
      .filter((item) => !dismissedSet.has(item.id))
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [
    anomalies,
    preferences.priceAlerts,
    preferences.portfolio,
    preferences.watchlistIds,
    preferences.locale,
    assetsById,
    nowClock,
    dismissedSet,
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

  const addPriceAlert = useCallback(
    (input: {
      assetId: string;
      symbol: string;
      name: string;
      market: UnifiedAsset["market"];
      condition: PriceAlertCondition;
      targetPrice: number;
      currency: CurrencyCode;
    }) => {
      if (!Number.isFinite(input.targetPrice) || input.targetPrice <= 0) return;
      const now = Date.now();
      const nextAlert: PriceAlert = {
        id: `alert_${now}_${Math.random().toString(36).slice(2, 7)}`,
        assetId: input.assetId,
        symbol: input.symbol,
        name: input.name,
        market: input.market,
        condition: input.condition,
        targetPrice: input.targetPrice,
        currency: input.currency,
        createdAt: now,
      };
      commitPreferences((prev) => ({
        ...prev,
        priceAlerts: [nextAlert, ...(prev.priceAlerts ?? [])].slice(0, 60),
      }));
    },
    [commitPreferences]
  );

  const removePriceAlert = useCallback(
    (alertId: string) => {
      commitPreferences((prev) => ({
        ...prev,
        priceAlerts: (prev.priceAlerts ?? []).filter((a) => a.id !== alertId),
      }));
    },
    [commitPreferences]
  );

  const rearmPriceAlert = useCallback(
    (alertId: string) => {
      commitPreferences((prev) => ({
        ...prev,
        priceAlerts: (prev.priceAlerts ?? []).map((a) =>
          a.id === alertId
            ? {
                ...a,
                triggeredAt: undefined,
                triggeredPrice: undefined,
              }
            : a
        ),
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

  const dismissNotification = useCallback(
    (id: string) => {
      commitPreferences((prev) => {
        const nextDismissed = prev.dismissedNotificationIds?.includes(id)
          ? prev.dismissedNotificationIds
          : [...(prev.dismissedNotificationIds ?? []), id].slice(-400);
        const nextRead = prev.readNotificationIds.includes(id)
          ? prev.readNotificationIds
          : [...prev.readNotificationIds, id];
        return {
          ...prev,
          readNotificationIds: nextRead,
          dismissedNotificationIds: nextDismissed,
        };
      });
    },
    [commitPreferences]
  );

  const clearAllNotifications = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    if (allIds.length === 0) return;
    commitPreferences((prev) => ({
      ...prev,
      readNotificationIds: Array.from(
        new Set([...prev.readNotificationIds, ...allIds])
      ).slice(-300),
      dismissedNotificationIds: Array.from(
        new Set([...(prev.dismissedNotificationIds ?? []), ...allIds])
      ).slice(-400),
    }));
  }, [notifications, commitPreferences]);

  const openRadarForMarket = useCallback(
    (filter: MarketFilter) => {
      setRadarMarketFilter(filter);
      commitPreferences((prev) => ({ ...prev, activeNavTab: "radar" }));
    },
    [commitPreferences]
  );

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
      radarMarketFilter,
      setRadarMarketFilter,
      openRadarForMarket,
      sortOption: preferences.sortOption,
      setSortOption,
      streamHealth,
      assetsById,
      allAssets,
      radarAssets,
      radarUpdatedAt,
      radarPaused,
      setRadarPaused,
      refreshRadarNow,
      fxUsdTry,
      cryptoStats,
      macroRegime,
      anomalies,
      liveSignalCount,
      anomalyByAssetId,
      notifications,
      unreadCount,
      user,
      preferences,
      portfolioByAssetId,
      activeAlertsByAssetId,
      activeToasts,
      dismissToast,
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
      addPriceAlert,
      removePriceAlert,
      rearmPriceAlert,
      markNotificationRead,
      markAllNotificationsRead,
      dismissNotification,
      clearAllNotifications,
      applyAuthenticatedSession,
      signOut,
    }),
    [
      t,
      preferences,
      setActiveTab,
      setMarketFilter,
      radarMarketFilter,
      openRadarForMarket,
      setSortOption,
      streamHealth,
      assetsById,
      allAssets,
      radarAssets,
      radarUpdatedAt,
      radarPaused,
      setRadarPaused,
      refreshRadarNow,
      fxUsdTry,
      cryptoStats,
      macroRegime,
      anomalies,
      liveSignalCount,
      anomalyByAssetId,
      notifications,
      unreadCount,
      user,
      portfolioByAssetId,
      activeAlertsByAssetId,
      activeToasts,
      dismissToast,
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
      addPriceAlert,
      removePriceAlert,
      rearmPriceAlert,
      markNotificationRead,
      markAllNotificationsRead,
      dismissNotification,
      clearAllNotifications,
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
