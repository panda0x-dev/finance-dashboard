import type { LocaleCode, MarketFilter } from "@/types/market";

export interface TranslationDict {
  readonly brandName: string;
  readonly navDashboard: string;
  readonly navRadar: string;
  readonly navPortfolio: string;
  readonly signIn: string;
  readonly account: string;
  readonly signOut: string;
  readonly createAccount: string;
  readonly cloudSyncTitle: string;
  readonly cloudSyncSubtitle: string;
  readonly displayNamePlaceholder: string;
  readonly passwordPlaceholder: string;
  readonly marketTabs: Record<MarketFilter, string>;
  readonly addAsset: string;
  readonly sortMcap: string;
  readonly sortCustom: string;
  readonly sortGainers: string;
  readonly sortLosers: string;
  readonly sortVolume: string;
  readonly columnsLabel: string;
  readonly globalPulse: string;
  readonly cryptoMarket: string;
  readonly nasdaqMarket: string;
  readonly sp500Market: string;
  readonly bistMarket: string;
  readonly indicesMarket: string;
  readonly fxMarket: string;
  readonly metalsMarket: string;
  readonly pulseCryptoMcap: string;
  readonly pulseTotalMcap: string;
  readonly pulseVol24h: string;
  readonly pulseBtcDom: string;
  readonly pulseEthDom: string;
  readonly pulseFearGreed: string;
  readonly pulseBreadth: string;
  readonly pulseAdvancing: string;
  readonly pulseUs10y: string;
  readonly pulseVix: string;
  readonly pulseGold: string;
  readonly pulseBrent: string;
  readonly pulseCopper: string;
  readonly pulseGoldSilver: string;
  readonly pulseDxy: string;
  readonly sentimentExtremeFear: string;
  readonly sentimentFear: string;
  readonly sentimentNeutral: string;
  readonly sentimentGreed: string;
  readonly sentimentExtremeGreed: string;
  readonly watchlist: string;
  readonly watchlistEmpty: string;
  readonly trending: string;
  readonly metalsWidget: string;
  readonly newsWidget: string;
  readonly newsUnavailable: string;
  readonly widgetsButton: string;
  readonly marketClosed: string;
  readonly marketOpen: string;
  readonly preMarket: string;
  readonly opensIn: string;
  readonly closesIn: string;
  readonly signalStream: string;
  readonly signalSubtitle: string;
  readonly markRead: string;
  readonly clearAll: string;
  readonly noSignals: string;
  readonly notifInboxTab: string;
  readonly notifAlertsTab: string;
  readonly notifEmptyTitle: string;
  readonly notifEmptyBody: string;
  readonly notifNewAlert: string;
  readonly notifAlertAbove: string;
  readonly notifAlertBelow: string;
  readonly notifSetAlert: string;
  readonly notifAlertTargetPlaceholder: string;
  readonly notifNoAlerts: string;
  readonly notifTriggered: string;
  readonly notifActive: string;
  readonly notifRearm: string;
  readonly detailSetAlert: string;
  readonly filterAll: string;
  readonly filterMovers: string;
  readonly filterPortfolio: string;
  readonly filterSessions: string;
  readonly settingsAppearance: string;
  readonly settingsTheme: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly settingsLanguage: string;
  readonly settingsScale: string;
  readonly settingsSparklines: string;
  readonly settingsCurrency: string;
  readonly settingsWidgets: string;
  readonly resetLayout: string;
  readonly searchPlaceholder: string;
  readonly dragHint: string;
  readonly sortLockedHint: string;
  readonly assetsCountLabel: string;
  readonly liveViaWs: string;
  readonly syncedViaSwr: string;
  readonly portfolioTitle: string;
  readonly portfolioSubtitle: string;
  readonly addPosition: string;
  readonly editPosition: string;
  readonly totalValue: string;
  readonly costBasis: string;
  readonly dailyPnl: string;
  readonly unrealizedPnl: string;
  readonly allocation: string;
  readonly noPositionsTitle: string;
  readonly noPositionsBody: string;
  readonly loadSamplePortfolio: string;
  readonly colAsset: string;
  readonly colMarket: string;
  readonly colQty: string;
  readonly colAvgCost: string;
  readonly colLivePrice: string;
  readonly colValue: string;
  readonly colTotalPnl: string;
  readonly colWeight: string;
  readonly colActions: string;
  readonly detailMktCap: string;
  readonly detailLow24h: string;
  readonly detailHigh24h: string;
  readonly detailVolume24h: string;
  readonly detailPinWatchlist: string;
  readonly detailPinnedWatchlist: string;
  readonly detailAddToPortfolio: string;
  readonly radarTitle: string;
  readonly radarSubtitle: string;
  readonly radarMacroRegime: string;
  readonly radarMarketMatrix: string;
  readonly radarLiveFeed: string;
  readonly radarOpenRadar: string;
  readonly radarActiveSignals: string;
  readonly radarNoActiveSignals: string;
  readonly radarFilterAll: string;
  readonly radarFilterVolume: string;
  readonly radarFilterBreakout: string;
  readonly radarFilterIgnition: string;
  readonly radarFilterDivergence: string;
  readonly radarFilterRange: string;
  readonly radarDirAll: string;
  readonly radarDirBullish: string;
  readonly radarDirBearish: string;
  readonly radarMyAssets: string;
  readonly radarLiveOnly: string;
  readonly radarConfluenceOnly: string;
  readonly radarConfluenceTag: string;
  readonly radarViewCards: string;
  readonly radarViewTable: string;
  readonly radarSortScore: string;
  readonly radarSortSigma: string;
  readonly radarSortChange: string;
  readonly radarSortNewest: string;
  readonly radarSigmaLabel: string;
  readonly radarRsiLabel: string;
  readonly radarVwapLabel: string;
  readonly radarStretched: string;
  readonly radarConviction: string;
  readonly radarIntradayRange: string;
  readonly radarLastSession: string;
  readonly radarLiveSession: string;
  readonly radarCalmTitle: string;
  readonly radarCalmBody: string;
  readonly radarNotableMovers: string;
  readonly radarInWatchlist: string;
  readonly radarInPortfolio: string;
  readonly radarClearMarketFilter: string;
  readonly radarPause: string;
  readonly radarResume: string;
  readonly radarRefresh: string;
  readonly radarPausedHint: string;
  readonly radarScanCadence: string;
}

export const TRANSLATIONS: Record<LocaleCode, TranslationDict> = {
  en: {
    brandName: "finance dashboard",
    navDashboard: "Dashboard",
    navRadar: "Radar",
    navPortfolio: "Portfolio",
    signIn: "Sign in",
    account: "Settings",
    signOut: "Sign out",
    createAccount: "Create account",
    cloudSyncTitle: "Account & Cloud Sync",
    cloudSyncSubtitle: "Sync layout, watchlist & portfolio across devices",
    displayNamePlaceholder: "Display name",
    passwordPlaceholder: "Password (min 6)",
    marketTabs: {
      ALL: "All",
      CRYPTO: "Crypto",
      NASDAQ: "Nasdaq",
      SP500: "S&P 500",
      BIST: "BIST",
      INDICES: "Indices",
      FX: "FX",
      COMMODITY: "Metals",
    },
    addAsset: "Add",
    sortMcap: "Market Cap",
    sortCustom: "Custom Order",
    sortGainers: "Top Gainers",
    sortLosers: "Top Losers",
    sortVolume: "Highest Volume",
    columnsLabel: "Columns",
    globalPulse: "Global Pulse",
    cryptoMarket: "Crypto Market",
    nasdaqMarket: "Nasdaq 100",
    sp500Market: "S&P 500",
    bistMarket: "Borsa Istanbul",
    indicesMarket: "World Indices",
    fxMarket: "FX & Yields",
    metalsMarket: "Metals & Energy",
    pulseCryptoMcap: "Crypto MCap",
    pulseTotalMcap: "Total MCap",
    pulseVol24h: "24h Volume",
    pulseBtcDom: "BTC Dominance",
    pulseEthDom: "ETH Dominance",
    pulseFearGreed: "Fear / Greed",
    pulseBreadth: "Breadth",
    pulseAdvancing: "Up",
    pulseUs10y: "US 10Y",
    pulseVix: "VIX Volatility",
    pulseGold: "Gold (XAU)",
    pulseBrent: "Brent Crude",
    pulseCopper: "Copper",
    pulseGoldSilver: "Gold / Silver",
    pulseDxy: "DXY Index",
    sentimentExtremeFear: "Extreme Fear",
    sentimentFear: "Fear",
    sentimentNeutral: "Neutral",
    sentimentGreed: "Greed",
    sentimentExtremeGreed: "Extreme Greed",
    watchlist: "Watchlist",
    watchlistEmpty: "No assets in this filter. Click + to add symbols.",
    trending: "Trending",
    metalsWidget: "Metals & Commodities",
    newsWidget: "Market News",
    newsUnavailable: "Headlines are temporarily unavailable.",
    widgetsButton: "Widgets",
    marketClosed: "Closed",
    marketOpen: "Open",
    preMarket: "Pre-Market",
    opensIn: "Opens in",
    closesIn: "Closes in",
    signalStream: "Alerts & Inbox",
    signalSubtitle: "Personal price alerts, watchlist & session events",
    markRead: "Mark read",
    clearAll: "Clear",
    noSignals: "You're all caught up.",
    notifInboxTab: "Inbox",
    notifAlertsTab: "Price Alerts",
    notifEmptyTitle: "All quiet",
    notifEmptyBody: "Triggered price alerts, critical watchlist/portfolio moves, and imminent session transitions appear here.",
    notifNewAlert: "New alert",
    notifAlertAbove: "Above ≥",
    notifAlertBelow: "Below ≤",
    notifSetAlert: "Set alert",
    notifAlertTargetPlaceholder: "Target price",
    notifNoAlerts: "No price alerts set yet. Add one for any asset to get notified the instant it crosses your level.",
    notifTriggered: "Triggered",
    notifActive: "Active",
    notifRearm: "Re-arm",
    detailSetAlert: "Alert",
    filterAll: "All",
    filterMovers: "Movers",
    filterPortfolio: "Portfolio",
    filterSessions: "Sessions",
    settingsAppearance: "Appearance & Display",
    settingsTheme: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    settingsLanguage: "Language",
    settingsScale: "Interface Scale",
    settingsSparklines: "Card Mini-Charts",
    settingsCurrency: "Default Currency",
    settingsWidgets: "Sidebar Widgets",
    resetLayout: "Reset Default Board",
    searchPlaceholder: "Search BTC, NVDA, AAPL, ASELS, SPX, USD/TRY...",
    dragHint: "Drag cards in Custom Order · Click any card for TradingView chart",
    sortLockedHint: "Switch sort to Custom Order to drag & rearrange",
    assetsCountLabel: "assets",
    liveViaWs: "live via WebSocket",
    syncedViaSwr: "synced via SWR",
    portfolioTitle: "Unified Portfolio",
    portfolioSubtitle: "Real-time cross-market holdings across Crypto, Equities, FX & Metals",
    addPosition: "Add Position",
    editPosition: "Edit Position",
    totalValue: "Total Portfolio Value",
    costBasis: "Cost basis",
    dailyPnl: "24h Profit / Loss",
    unrealizedPnl: "Total Unrealized P&L",
    allocation: "Asset Class Allocation",
    noPositionsTitle: "No active positions yet",
    noPositionsBody: "Track Crypto, Nasdaq, S&P 500, BIST, FX, and Metals in one cross-currency ledger.",
    loadSamplePortfolio: "Load Sample Multi-Market Portfolio",
    colAsset: "Asset",
    colMarket: "Market",
    colQty: "Qty",
    colAvgCost: "Avg Cost",
    colLivePrice: "Live Price",
    colValue: "Value",
    colTotalPnl: "Total P&L",
    colWeight: "Weight",
    colActions: "Actions",
    detailMktCap: "Market Cap",
    detailLow24h: "24h Low",
    detailHigh24h: "24h High",
    detailVolume24h: "24h Volume",
    detailPinWatchlist: "Watchlist",
    detailPinnedWatchlist: "Watching",
    detailAddToPortfolio: "Add to Portfolio",
    radarTitle: "Pulse Radar",
    radarSubtitle: "Cross-market regime, session heat & live anomaly scanner",
    radarMacroRegime: "Macro Regime & Flow",
    radarMarketMatrix: "Cross-Market Heat Matrix",
    radarLiveFeed: "Live Signal Feed",
    radarOpenRadar: "Open Pulse Radar",
    radarActiveSignals: "active signals",
    radarNoActiveSignals: "Calm tape",
    radarFilterAll: "All",
    radarFilterVolume: "Volume",
    radarFilterBreakout: "Breakout",
    radarFilterIgnition: "Ignition",
    radarFilterDivergence: "Divergence",
    radarFilterRange: "Day Extreme",
    radarDirAll: "Both",
    radarDirBullish: "Bullish",
    radarDirBearish: "Bearish",
    radarMyAssets: "My Assets",
    radarLiveOnly: "Live Sessions",
    radarConfluenceOnly: "Confluence",
    radarConfluenceTag: "factors",
    radarViewCards: "Cards",
    radarViewTable: "Screener",
    radarSortScore: "Score",
    radarSortSigma: "σ-Move",
    radarSortChange: "24h %",
    radarSortNewest: "Newest",
    radarSigmaLabel: "σ-Move",
    radarRsiLabel: "RSI(14)",
    radarVwapLabel: "VWAP",
    radarStretched: "Stretched",
    radarConviction: "Score",
    radarIntradayRange: "24h Range",
    radarLastSession: "Last Session",
    radarLiveSession: "Live",
    radarCalmTitle: "No matching high-conviction anomalies right now",
    radarCalmBody: "Markets are moving within normal ranges for this filter. Top volatility-adjusted movers are highlighted below.",
    radarNotableMovers: "Notable Movers Right Now",
    radarInWatchlist: "Watchlist",
    radarInPortfolio: "Portfolio",
    radarClearMarketFilter: "All markets",
    radarPause: "Pause",
    radarResume: "Resume",
    radarRefresh: "Refresh",
    radarPausedHint: "Paused",
    radarScanCadence: "Updates every 15s",
  },
  tr: {
    brandName: "finance dashboard",
    navDashboard: "Panel",
    navRadar: "Radar",
    navPortfolio: "Portföy",
    signIn: "Giriş",
    account: "Ayarlar",
    signOut: "Çıkış yap",
    createAccount: "Hesap oluştur",
    cloudSyncTitle: "Hesap ve Bulut Senkronizasyonu",
    cloudSyncSubtitle: "Cihazlar arası dizilim, izleme listesi ve portföy eşitleme",
    displayNamePlaceholder: "Ad Soyad",
    passwordPlaceholder: "Şifre (en az 6 karakter)",
    marketTabs: {
      ALL: "Tümü",
      CRYPTO: "Kripto",
      NASDAQ: "Nasdaq",
      SP500: "S&P 500",
      BIST: "BIST",
      INDICES: "Endeks",
      FX: "Döviz",
      COMMODITY: "Emtia",
    },
    addAsset: "Ekle",
    sortMcap: "Piyasa Değeri",
    sortCustom: "Özel Sıralama",
    sortGainers: "En Çok Yükselen",
    sortLosers: "En Çok Düşen",
    sortVolume: "En Yüksek Hacim",
    columnsLabel: "Sütun",
    globalPulse: "Küresel Nabız",
    cryptoMarket: "Kripto Piyasası",
    nasdaqMarket: "Nasdaq 100",
    sp500Market: "S&P 500",
    bistMarket: "Borsa İstanbul",
    indicesMarket: "Dünya Endeksleri",
    fxMarket: "Döviz & Tahvil",
    metalsMarket: "Emtia & Enerji",
    pulseCryptoMcap: "Kripto Değeri",
    pulseTotalMcap: "Toplam Değer",
    pulseVol24h: "24s Hacim",
    pulseBtcDom: "BTC Hakimiyeti",
    pulseEthDom: "ETH Hakimiyeti",
    pulseFearGreed: "Korku / Açgözlülük",
    pulseBreadth: "Yükselen",
    pulseAdvancing: "Pozitif",
    pulseUs10y: "ABD 10Y Faiz",
    pulseVix: "VIX Volatilite",
    pulseGold: "Altın (XAU)",
    pulseBrent: "Brent Petrol",
    pulseCopper: "Bakır",
    pulseGoldSilver: "Altın / Gümüş",
    pulseDxy: "Dolar Endeksi",
    sentimentExtremeFear: "Aşırı Korku",
    sentimentFear: "Korku",
    sentimentNeutral: "Nötr",
    sentimentGreed: "Açgözlülük",
    sentimentExtremeGreed: "Aşırı Açgözlülük",
    watchlist: "İzleme Listesi",
    watchlistEmpty: "Bu filtrede varlık yok. Eklemek için + butonuna tıklayın.",
    trending: "Trendler",
    metalsWidget: "Emtia & Metaller",
    newsWidget: "Haberler",
    newsUnavailable: "Haber akışı şu an alınamıyor.",
    widgetsButton: "Widget'lar",
    marketClosed: "Kapalı",
    marketOpen: "Açık",
    preMarket: "Seans Öncesi",
    opensIn: "Açılışa",
    closesIn: "Kapanışa",
    signalStream: "Bildirimler & Alarmlar",
    signalSubtitle: "Fiyat alarmları, izleme listesi ve seans olayları",
    markRead: "Okundu",
    clearAll: "Temizle",
    noSignals: "Yeni bildirimin yok.",
    notifInboxTab: "Gelen Kutusu",
    notifAlertsTab: "Fiyat Alarmları",
    notifEmptyTitle: "Her şey sakin",
    notifEmptyBody: "Tetiklenen fiyat alarmların, portföy/izleme listendeki önemli hareketler ve yaklaşan seans açılışları burada görünür.",
    notifNewAlert: "Yeni alarm",
    notifAlertAbove: "Üzerine ≥",
    notifAlertBelow: "Altına ≤",
    notifSetAlert: "Alarm kur",
    notifAlertTargetPlaceholder: "Hedef fiyat",
    notifNoAlerts: "Henüz fiyat alarmın yok. Herhangi bir varlık için hedef fiyat ekleyerek anlık uyarı alabilirsin.",
    notifTriggered: "Tetiklendi",
    notifActive: "Aktif",
    notifRearm: "Yeniden kur",
    detailSetAlert: "Alarm",
    filterAll: "Tümü",
    filterMovers: "Hareketler",
    filterPortfolio: "Portföy",
    filterSessions: "Seanslar",
    settingsAppearance: "Görünüm ve Ölçek",
    settingsTheme: "Tema",
    themeLight: "Açık",
    themeDark: "Koyu",
    settingsLanguage: "Dil",
    settingsScale: "Arayüz Ölçeği",
    settingsSparklines: "Kart Mini Grafikleri",
    settingsCurrency: "Varsayılan Para Birimi",
    settingsWidgets: "Yan Panel Widget'ları",
    resetLayout: "Varsayılan Dizilime Dön",
    searchPlaceholder: "BTC, NVDA, AAPL, ASELS, XU100, USD/TRY ara...",
    dragHint: "Özel Sıralama'da sürükle · TradingView grafiği için karta tıkla",
    sortLockedHint: "Kartları sürüklemek için Özel Sıralama seçin",
    assetsCountLabel: "varlık",
    liveViaWs: "WebSocket ile canlı",
    syncedViaSwr: "SWR önbellek aktif",
    portfolioTitle: "Birleşik Portföy",
    portfolioSubtitle: "Kripto, ABD Borsaları, BIST, Döviz ve Emtia varlıklarınız tek tabloda",
    addPosition: "Pozisyon Ekle",
    editPosition: "Pozisyonu Düzenle",
    totalValue: "Toplam Portföy Değeri",
    costBasis: "Maliyet",
    dailyPnl: "24s Kâr / Zarar",
    unrealizedPnl: "Toplam Kâr / Zarar",
    allocation: "Varlık Sınıfı Dağılımı",
    noPositionsTitle: "Henüz açık pozisyon yok",
    noPositionsBody: "Kripto, Nasdaq, S&P 500, BIST, Döviz ve Emtia yatırımlarınızı otomatik kur dönüşümüyle takip edin.",
    loadSamplePortfolio: "Örnek Çoklu Piyasa Portföyü Yükle",
    colAsset: "Varlık",
    colMarket: "Piyasa",
    colQty: "Adet",
    colAvgCost: "Ort. Maliyet",
    colLivePrice: "Canlı Fiyat",
    colValue: "Değer",
    colTotalPnl: "Toplam K/Z",
    colWeight: "Ağırlık",
    colActions: "İşlem",
    detailMktCap: "Piyasa Değeri",
    detailLow24h: "24s En Düşük",
    detailHigh24h: "24s En Yüksek",
    detailVolume24h: "24s Hacim",
    detailPinWatchlist: "İzle",
    detailPinnedWatchlist: "İzleniyor",
    detailAddToPortfolio: "Portföye Ekle",
    radarTitle: "Pulse Radar",
    radarSubtitle: "Piyasa rejimi, seans ısı haritası ve canlı anomali tarayıcısı",
    radarMacroRegime: "Makro Rejim & Akış",
    radarMarketMatrix: "Piyasa Isı Matrisi",
    radarLiveFeed: "Canlı Sinyal Akışı",
    radarOpenRadar: "Pulse Radar'ı Aç",
    radarActiveSignals: "aktif sinyal",
    radarNoActiveSignals: "Sakin piyasa",
    radarFilterAll: "Tümü",
    radarFilterVolume: "Hacim",
    radarFilterBreakout: "Kırılım",
    radarFilterIgnition: "İvme",
    radarFilterDivergence: "Ayrışma",
    radarFilterRange: "Gün Ucu",
    radarDirAll: "Tümü",
    radarDirBullish: "Yükseliş",
    radarDirBearish: "Düşüş",
    radarMyAssets: "Varlıklarım",
    radarLiveOnly: "Açık Seans",
    radarConfluenceOnly: "Çoklu Teyit",
    radarConfluenceTag: "teyit",
    radarViewCards: "Kart",
    radarViewTable: "Tarayıcı",
    radarSortScore: "Skor",
    radarSortSigma: "σ-Hareket",
    radarSortChange: "24s %",
    radarSortNewest: "En Yeni",
    radarSigmaLabel: "σ-Hareket",
    radarRsiLabel: "RSI(14)",
    radarVwapLabel: "VWAP",
    radarStretched: "Aşırı",
    radarConviction: "Skor",
    radarIntradayRange: "24s Bant",
    radarLastSession: "Son Seans",
    radarLiveSession: "Canlı",
    radarCalmTitle: "Bu filtrede yüksek güçlü anomali yok",
    radarCalmBody: "Piyasalar seçili filtrede olağan bant içinde seyrediyor. Şu an öne çıkan hareketli varlıklar aşağıda listeleniyor.",
    radarNotableMovers: "Şu An Öne Çıkan Hareketler",
    radarInWatchlist: "İzleme",
    radarInPortfolio: "Portföy",
    radarClearMarketFilter: "Tüm piyasalar",
    radarPause: "Duraklat",
    radarResume: "Sürdür",
    radarRefresh: "Yenile",
    radarPausedHint: "Duraklatıldı",
    radarScanCadence: "15sn'de bir güncellenir",
  },
};

export function translateSentimentLabel(
  score: number,
  locale: LocaleCode
): string {
  const dict = TRANSLATIONS[locale];
  if (score <= 22) return dict.sentimentExtremeFear;
  if (score <= 42) return dict.sentimentFear;
  if (score <= 58) return dict.sentimentNeutral;
  if (score <= 76) return dict.sentimentGreed;
  return dict.sentimentExtremeGreed;
}

const TR_ASSET_NAMES: Readonly<Record<string, string>> = {
  Gold: "Altın",
  Silver: "Gümüş",
  Platinum: "Platin",
  Palladium: "Paladyum",
  "Brent Crude": "Brent Petrol",
  "WTI Crude Oil": "Ham Petrol (WTI)",
  "Natural Gas": "Doğalgaz",
  Copper: "Bakır",
  Wheat: "Buğday",
  Corn: "Mısır",
  Coffee: "Kahve",
  Cocoa: "Kakao",
  "Turkish Airlines": "Türk Hava Yolları",
  "BIM Stores": "BİM Mağazalar",
  Tupras: "Tüpraş",
  Akbank: "Akbank",
  "Yapi Kredi": "Yapı Kredi",
  Isbank: "İş Bankası (C)",
  "Koc Holding": "Koç Holding",
  Aselsan: "Aselsan",
  "Garanti BBVA": "Garanti BBVA",
  "Sabanci Holding": "Sabancı Holding",
  Turkcell: "Turkcell",
  Sisecam: "Şişecam",
  Erdemir: "Erdemir",
  "Ford Otosan": "Ford Otosan",
  Pegasus: "Pegasus",
  "Enka Construction": "Enka İnşaat",
  VakifBank: "VakıfBank",
  Halkbank: "Halkbank",
  "Coca-Cola Icecek": "Coca-Cola İçecek",
  "BIST Banking": "BIST Bankacılık",
  "BIST Industrials": "BIST Sınai",
  "BIST Holding": "BIST Holding",
  "US Dollar Index": "ABD Dolar Endeksi",
  "US 10Y Yield": "ABD 10Y Tahvil Faizi",
  "CBOE Volatility": "VIX Korku Endeksi",
  "US Dollar / Lira": "Dolar / TL",
  "Euro / Lira": "Euro / TL",
  "British Pound / Lira": "Sterlin / TL",
  "Swiss Franc / Lira": "İsviçre Frangı / TL",
  "Euro / US Dollar": "Euro / Dolar",
  "Pound / US Dollar": "Sterlin / Dolar",
  "US Dollar / Yen": "Dolar / Japon Yeni",
  "US Dollar / Franc": "Dolar / İsviçre Frangı",
  "Australian Dollar": "Avustralya Doları",
  "US / Canadian Dollar": "ABD / Kanada Doları",
  "US Dollar / Yuan": "Dolar / Çin Yuanı",
  "Euro / British Pound": "Euro / Sterlin",
};

export function localizeAssetName(name: string, locale: LocaleCode): string {
  if (locale === "tr") {
    return TR_ASSET_NAMES[name] ?? name;
  }
  return name;
}

export function formatTimeAgo(ts: number, locale: LocaleCode): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (locale === "tr") {
    if (s < 60) return "az önce";
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}dk`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}sa`;
    return `${Math.floor(h / 24)}g`;
  }
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
