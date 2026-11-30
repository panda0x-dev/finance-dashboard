export type MarketType =
  | "CRYPTO"
  | "NASDAQ"
  | "SP500"
  | "BIST"
  | "INDICES"
  | "FX"
  | "COMMODITY";

export type MarketFilter = "ALL" | MarketType;

export type ActiveNavTab = "dashboard" | "radar" | "portfolio";

export type ThemeMode = "dark" | "light";

export type LocaleCode = "en" | "tr";

export type UiScale = "100" | "110" | "115";

export type SortOption =
  | "custom"
  | "mcap_desc"
  | "change_desc"
  | "change_asc"
  | "volume_desc";

export type CurrencyCode = "USD" | "TRY";

export type QuoteFormatKind = "currency" | "points" | "percent" | "fx";

export type GridColumnCount = 3 | 4 | 5 | 6;

export interface WidgetVisibility {
  readonly pulse: boolean;
  readonly watchlist: boolean;
  readonly trending: boolean;
  readonly commodities: boolean;
  readonly news: boolean;
}

export interface KlineBar {
  readonly time: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}

export interface UnifiedAsset {
  readonly id: string;
  readonly symbol: string;
  readonly providerSymbol: string;
  readonly tvSymbol?: string;
  readonly name: string;
  readonly market: MarketType;
  readonly categories?: readonly MarketType[];
  readonly currency: CurrencyCode;
  readonly isIndex?: boolean;
  readonly quoteFormat?: QuoteFormatKind;
  readonly fxPrefix?: string;
  readonly price: number;
  readonly change24h: number;
  readonly volume24h: number;
  readonly marketCapUsd?: number;
  readonly high24h: number;
  readonly low24h: number;
  readonly sparkline: readonly number[];
  readonly klines?: readonly KlineBar[];
  readonly updatedAt: number;
}

export interface NewsItem {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly source: string;
  readonly ts: number;
}

export type AnomalyKind =
  | "RVOL_SPIKE"
  | "VOLATILITY_BREAKOUT"
  | "MARKET_DIVERGENCE"
  | "MOMENTUM_IGNITION"
  | "RANGE_EXTREME";

export type SignalSeverity = "elevated" | "high";

export type SignalTier = "A+" | "A" | "B";

export interface PulseConfluenceFactor {
  readonly kind: AnomalyKind;
  readonly shortTag: string;
  readonly label: string;
}

export interface PulseQuantMetrics {
  readonly sigmaMove: number;
  readonly rsi14: number | null;
  readonly vwapDeltaPct: number | null;
  readonly rvolMultiple: number | null;
  readonly rangePositionPct: number;
  readonly overextended: boolean;
}

export interface PulseAnomaly {
  readonly id: string;
  readonly assetId: string;
  readonly symbol: string;
  readonly assetName: string;
  readonly market: MarketType;
  readonly kind: AnomalyKind;
  readonly severity: SignalSeverity;
  readonly tier: SignalTier;
  readonly direction: "bullish" | "bearish" | "neutral";
  readonly headline: string;
  readonly summary: string;
  readonly metricLabel: string;
  readonly shortTag: string;
  readonly metricValue: number;
  readonly score: number;
  readonly confluences: readonly PulseConfluenceFactor[];
  readonly quant: PulseQuantMetrics;
  readonly sessionState?: "open" | "pre" | "closed";
  readonly detectedAt: number;
}

export type NotificationCategory =
  | "PRICE_ALERT"
  | "ANOMALY"
  | "PORTFOLIO"
  | "SESSION";

export type PriceAlertCondition = "above" | "below";

export interface PriceAlert {
  readonly id: string;
  readonly assetId: string;
  readonly symbol: string;
  readonly name: string;
  readonly market: MarketType;
  readonly condition: PriceAlertCondition;
  readonly targetPrice: number;
  readonly currency: CurrencyCode;
  readonly createdAt: number;
  readonly triggeredAt?: number;
  readonly triggeredPrice?: number;
}

export interface AutonomousNotification {
  readonly id: string;
  readonly category: NotificationCategory;
  readonly title: string;
  readonly body: string;
  readonly assetId?: string;
  readonly symbol?: string;
  readonly market?: MarketType;
  readonly metricBadge?: string;
  readonly direction?: "bullish" | "bearish" | "neutral";
  readonly timestamp: number;
}

export interface CryptoGlobalStats {
  readonly totalMarketCapUsd: number;
  readonly totalVolume24hUsd: number;
  readonly btcDominance: number;
  readonly ethDominance: number;
  readonly marketCapChange24h: number;
  readonly momentumScore: number;
  readonly momentumLabel: string;
  readonly updatedAt: number;
}

export interface MarketSnapshotResponse {
  readonly assets: readonly UnifiedAsset[];
  readonly fxUsdTry: number;
  readonly cryptoStats: CryptoGlobalStats;
  readonly anomalies: readonly PulseAnomaly[];
  readonly sessionEvents: readonly AutonomousNotification[];
  readonly generatedAt: number;
}

export interface PortfolioPosition {
  readonly id: string;
  readonly assetId: string;
  readonly symbol: string;
  readonly name: string;
  readonly market: MarketType;
  readonly quantity: number;
  readonly avgBuyPrice: number;
  readonly buyCurrency: CurrencyCode;
  readonly updatedAt: number;
}

export interface UserPreferencesState {
  readonly theme: ThemeMode;
  readonly locale: LocaleCode;
  readonly uiScale: UiScale;
  readonly showSparklines: boolean;
  readonly widgets: WidgetVisibility;
  readonly activeNavTab: ActiveNavTab;
  readonly activeMarketFilter: MarketFilter;
  readonly sortOption: SortOption;
  readonly gridColumns: GridColumnCount;
  readonly displayCurrency: CurrencyCode;
  readonly cardOrder: readonly string[];
  readonly hiddenCardIds: readonly string[];
  readonly watchlistIds: readonly string[];
  readonly commodityIds: readonly string[];
  readonly portfolio: readonly PortfolioPosition[];
  readonly priceAlerts: readonly PriceAlert[];
  readonly readNotificationIds: readonly string[];
  readonly dismissedNotificationIds: readonly string[];
  readonly updatedAt: number;
}

export interface PublicUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly initials: string;
  readonly createdAt: number;
}
