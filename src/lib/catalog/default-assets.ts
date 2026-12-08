import { resolveFxPrefix } from "@/lib/format/currency";
import type {
  CurrencyCode,
  MarketType,
  QuoteFormatKind,
} from "@/types/market";

export interface CatalogAssetSeed {
  readonly id: string;
  readonly symbol: string;
  readonly providerSymbol: string;
  readonly tvSymbol: string;
  readonly name: string;
  readonly market: MarketType;
  /** Additional market tabs this asset belongs to (e.g. AAPL is #1 in both NASDAQ and SP500). */
  readonly categories?: readonly MarketType[];
  readonly currency: CurrencyCode;
  readonly circulatingSupply?: number; // For real-time Crypto Market Cap = price * supply
  readonly isIndex?: boolean;
  readonly quoteFormat?: QuoteFormatKind;
  readonly fxPrefix?: string;
  readonly featuredInOverview?: boolean;
}

export const CATALOG_ASSETS: readonly CatalogAssetSeed[] = [
  // ============================================================================
  // 1. CRYPTO — Top 20 Non-Pegged Coins Ordered Strictly by Live Market Cap
  // ============================================================================
  { id: "CRYPTO:BTC", symbol: "BTC", providerSymbol: "BTCUSDT", tvSymbol: "BINANCE:BTCUSDT", name: "Bitcoin", market: "CRYPTO", currency: "USD", circulatingSupply: 19_950_000, featuredInOverview: true },
  { id: "CRYPTO:ETH", symbol: "ETH", providerSymbol: "ETHUSDT", tvSymbol: "BINANCE:ETHUSDT", name: "Ethereum", market: "CRYPTO", currency: "USD", circulatingSupply: 120_600_000, featuredInOverview: true },
  { id: "CRYPTO:BNB", symbol: "BNB", providerSymbol: "BNBUSDT", tvSymbol: "BINANCE:BNBUSDT", name: "BNB", market: "CRYPTO", currency: "USD", circulatingSupply: 142_500_000, featuredInOverview: true },
  { id: "CRYPTO:XRP", symbol: "XRP", providerSymbol: "XRPUSDT", tvSymbol: "BINANCE:XRPUSDT", name: "XRP", market: "CRYPTO", currency: "USD", circulatingSupply: 58_100_000_000, featuredInOverview: true },
  { id: "CRYPTO:SOL", symbol: "SOL", providerSymbol: "SOLUSDT", tvSymbol: "BINANCE:SOLUSDT", name: "Solana", market: "CRYPTO", currency: "USD", circulatingSupply: 495_000_000, featuredInOverview: true },
  { id: "CRYPTO:TRX", symbol: "TRX", providerSymbol: "TRXUSDT", tvSymbol: "BINANCE:TRXUSDT", name: "TRON", market: "CRYPTO", currency: "USD", circulatingSupply: 86_100_000_000 },
  { id: "CRYPTO:ZEC", symbol: "ZEC", providerSymbol: "ZECUSDT", tvSymbol: "BINANCE:ZECUSDT", name: "Zcash", market: "CRYPTO", currency: "USD", circulatingSupply: 16_300_000 },
  { id: "CRYPTO:DOGE", symbol: "DOGE", providerSymbol: "DOGEUSDT", tvSymbol: "BINANCE:DOGEUSDT", name: "Dogecoin", market: "CRYPTO", currency: "USD", circulatingSupply: 148_500_000_000 },
  { id: "CRYPTO:LINK", symbol: "LINK", providerSymbol: "LINKUSDT", tvSymbol: "BINANCE:LINKUSDT", name: "Chainlink", market: "CRYPTO", currency: "USD", circulatingSupply: 657_000_000 },
  { id: "CRYPTO:ADA", symbol: "ADA", providerSymbol: "ADAUSDT", tvSymbol: "BINANCE:ADAUSDT", name: "Cardano", market: "CRYPTO", currency: "USD", circulatingSupply: 35_900_000_000 },
  { id: "CRYPTO:XLM", symbol: "XLM", providerSymbol: "XLMUSDT", tvSymbol: "BINANCE:XLMUSDT", name: "Stellar", market: "CRYPTO", currency: "USD", circulatingSupply: 30_700_000_000 },
  { id: "CRYPTO:BCH", symbol: "BCH", providerSymbol: "BCHUSDT", tvSymbol: "BINANCE:BCHUSDT", name: "Bitcoin Cash", market: "CRYPTO", currency: "USD", circulatingSupply: 19_850_000 },
  { id: "CRYPTO:NEAR", symbol: "NEAR", providerSymbol: "NEARUSDT", tvSymbol: "BINANCE:NEARUSDT", name: "NEAR Protocol", market: "CRYPTO", currency: "USD", circulatingSupply: 1_190_000_000 },
  { id: "CRYPTO:LTC", symbol: "LTC", providerSymbol: "LTCUSDT", tvSymbol: "BINANCE:LTCUSDT", name: "Litecoin", market: "CRYPTO", currency: "USD", circulatingSupply: 75_600_000 },
  { id: "CRYPTO:AVAX", symbol: "AVAX", providerSymbol: "AVAXUSDT", tvSymbol: "BINANCE:AVAXUSDT", name: "Avalanche", market: "CRYPTO", currency: "USD", circulatingSupply: 414_000_000 },
  { id: "CRYPTO:SUI", symbol: "SUI", providerSymbol: "SUIUSDT", tvSymbol: "BINANCE:SUIUSDT", name: "Sui", market: "CRYPTO", currency: "USD", circulatingSupply: 3_170_000_000 },
  { id: "CRYPTO:TON", symbol: "TON", providerSymbol: "TONUSDT", tvSymbol: "BINANCE:TONUSDT", name: "Toncoin", market: "CRYPTO", currency: "USD", circulatingSupply: 2_480_000_000 },
  { id: "CRYPTO:HBAR", symbol: "HBAR", providerSymbol: "HBARUSDT", tvSymbol: "BINANCE:HBARUSDT", name: "Hedera", market: "CRYPTO", currency: "USD", circulatingSupply: 42_200_000_000 },
  { id: "CRYPTO:UNI", symbol: "UNI", providerSymbol: "UNIUSDT", tvSymbol: "BINANCE:UNIUSDT", name: "Uniswap", market: "CRYPTO", currency: "USD", circulatingSupply: 600_500_000 },
  { id: "CRYPTO:DOT", symbol: "DOT", providerSymbol: "DOTUSDT", tvSymbol: "BINANCE:DOTUSDT", name: "Polkadot", market: "CRYPTO", currency: "USD", circulatingSupply: 1_550_000_000 },

  // ============================================================================
  // 2. NASDAQ & S&P 500 — Ordered Strictly by Live Market Capitalization
  // Dual-index mega-caps carry categories: ["NASDAQ", "SP500"] so BOTH tabs
  // display their true #1..#15 Market Cap rankings accurately!
  // ============================================================================
  { id: "NASDAQ:AAPL", symbol: "AAPL", providerSymbol: "AAPL", tvSymbol: "NASDAQ:AAPL", name: "Apple", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD", featuredInOverview: true },
  { id: "NASDAQ:MSFT", symbol: "MSFT", providerSymbol: "MSFT", tvSymbol: "NASDAQ:MSFT", name: "Microsoft", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD", featuredInOverview: true },
  { id: "NASDAQ:NVDA", symbol: "NVDA", providerSymbol: "NVDA", tvSymbol: "NASDAQ:NVDA", name: "NVIDIA", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD", featuredInOverview: true },
  { id: "NASDAQ:GOOGL", symbol: "GOOGL", providerSymbol: "GOOGL", tvSymbol: "NASDAQ:GOOGL", name: "Alphabet", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD" },
  { id: "NASDAQ:AMZN", symbol: "AMZN", providerSymbol: "AMZN", tvSymbol: "NASDAQ:AMZN", name: "Amazon", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD" },
  { id: "NASDAQ:META", symbol: "META", providerSymbol: "META", tvSymbol: "NASDAQ:META", name: "Meta Platforms", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD", featuredInOverview: true },
  { id: "NASDAQ:TSLA", symbol: "TSLA", providerSymbol: "TSLA", tvSymbol: "NASDAQ:TSLA", name: "Tesla", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD", featuredInOverview: true },
  { id: "NASDAQ:AVGO", symbol: "AVGO", providerSymbol: "AVGO", tvSymbol: "NASDAQ:AVGO", name: "Broadcom", market: "NASDAQ", categories: ["NASDAQ", "SP500"], currency: "USD" },
  // Remaining S&P 500 Top 15 by Market Cap (#9..#15)
  { id: "SP500:LLY", symbol: "LLY", providerSymbol: "LLY", tvSymbol: "NYSE:LLY", name: "Eli Lilly", market: "SP500", categories: ["SP500"], currency: "USD" },
  { id: "SP500:BRK-B", symbol: "BRK.B", providerSymbol: "BRK-B", tvSymbol: "NYSE:BRK.B", name: "Berkshire Hathaway", market: "SP500", categories: ["SP500"], currency: "USD", featuredInOverview: true },
  { id: "SP500:WMT", symbol: "WMT", providerSymbol: "WMT", tvSymbol: "NYSE:WMT", name: "Walmart", market: "SP500", categories: ["SP500"], currency: "USD" },
  { id: "SP500:JPM", symbol: "JPM", providerSymbol: "JPM", tvSymbol: "NYSE:JPM", name: "JPMorgan Chase", market: "SP500", categories: ["SP500"], currency: "USD", featuredInOverview: true },
  { id: "SP500:V", symbol: "V", providerSymbol: "V", tvSymbol: "NYSE:V", name: "Visa", market: "SP500", categories: ["SP500"], currency: "USD" },
  { id: "SP500:XOM", symbol: "XOM", providerSymbol: "XOM", tvSymbol: "NYSE:XOM", name: "Exxon Mobil", market: "SP500", categories: ["SP500"], currency: "USD" },
  { id: "SP500:MA", symbol: "MA", providerSymbol: "MA", tvSymbol: "NYSE:MA", name: "Mastercard", market: "SP500", categories: ["SP500"], currency: "USD" },
  // Remaining Nasdaq-100 Top 15 by Market Cap (#9..#15)
  { id: "NASDAQ:COST", symbol: "COST", providerSymbol: "COST", tvSymbol: "NASDAQ:COST", name: "Costco", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:NFLX", symbol: "NFLX", providerSymbol: "NFLX", tvSymbol: "NASDAQ:NFLX", name: "Netflix", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:PLTR", symbol: "PLTR", providerSymbol: "PLTR", tvSymbol: "NASDAQ:PLTR", name: "Palantir", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:AMD", symbol: "AMD", providerSymbol: "AMD", tvSymbol: "NASDAQ:AMD", name: "AMD", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:QCOM", symbol: "QCOM", providerSymbol: "QCOM", tvSymbol: "NASDAQ:QCOM", name: "Qualcomm", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:INTU", symbol: "INTU", providerSymbol: "INTU", tvSymbol: "NASDAQ:INTU", name: "Intuit", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },
  { id: "NASDAQ:ADBE", symbol: "ADBE", providerSymbol: "ADBE", tvSymbol: "NASDAQ:ADBE", name: "Adobe", market: "NASDAQ", categories: ["NASDAQ"], currency: "USD" },

  // ============================================================================
  // 3. BORSA ISTANBUL — Top 15 Liquid BIST 100 Leaders by Live Market Cap
  // ============================================================================
  { id: "BIST:ASELS", symbol: "ASELS", providerSymbol: "ASELS.IS", tvSymbol: "BIST:ASELS", name: "Aselsan", market: "BIST", currency: "TRY", featuredInOverview: true },
  { id: "BIST:TUPRS", symbol: "TUPRS", providerSymbol: "TUPRS.IS", tvSymbol: "BIST:TUPRS", name: "Tupras", market: "BIST", currency: "TRY", featuredInOverview: true },
  { id: "BIST:GARAN", symbol: "GARAN", providerSymbol: "GARAN.IS", tvSymbol: "BIST:GARAN", name: "Garanti BBVA", market: "BIST", currency: "TRY" },
  { id: "BIST:KCHOL", symbol: "KCHOL", providerSymbol: "KCHOL.IS", tvSymbol: "BIST:KCHOL", name: "Koc Holding", market: "BIST", currency: "TRY", featuredInOverview: true },
  { id: "BIST:ENKAI", symbol: "ENKAI", providerSymbol: "ENKAI.IS", tvSymbol: "BIST:ENKAI", name: "Enka Construction", market: "BIST", currency: "TRY" },
  { id: "BIST:BIMAS", symbol: "BIMAS", providerSymbol: "BIMAS.IS", tvSymbol: "BIST:BIMAS", name: "BIM Stores", market: "BIST", currency: "TRY" },
  { id: "BIST:THYAO", symbol: "THYAO", providerSymbol: "THYAO.IS", tvSymbol: "BIST:THYAO", name: "Turkish Airlines", market: "BIST", currency: "TRY", featuredInOverview: true },
  { id: "BIST:ISCTR", symbol: "ISCTR", providerSymbol: "ISCTR.IS", tvSymbol: "BIST:ISCTR", name: "Isbank", market: "BIST", currency: "TRY" },
  { id: "BIST:AKBNK", symbol: "AKBNK", providerSymbol: "AKBNK.IS", tvSymbol: "BIST:AKBNK", name: "Akbank", market: "BIST", currency: "TRY" },
  { id: "BIST:VAKBN", symbol: "VAKBN", providerSymbol: "VAKBN.IS", tvSymbol: "BIST:VAKBN", name: "VakifBank", market: "BIST", currency: "TRY" },
  { id: "BIST:YKBNK", symbol: "YKBNK", providerSymbol: "YKBNK.IS", tvSymbol: "BIST:YKBNK", name: "Yapi Kredi", market: "BIST", currency: "TRY" },
  { id: "BIST:FROTO", symbol: "FROTO", providerSymbol: "FROTO.IS", tvSymbol: "BIST:FROTO", name: "Ford Otosan", market: "BIST", currency: "TRY" },
  { id: "BIST:CCOLA", symbol: "CCOLA", providerSymbol: "CCOLA.IS", tvSymbol: "BIST:CCOLA", name: "Coca-Cola Icecek", market: "BIST", currency: "TRY" },
  { id: "BIST:TCELL", symbol: "TCELL", providerSymbol: "TCELL.IS", tvSymbol: "BIST:TCELL", name: "Turkcell", market: "BIST", currency: "TRY" },
  { id: "BIST:SAHOL", symbol: "SAHOL", providerSymbol: "SAHOL.IS", tvSymbol: "BIST:SAHOL", name: "Sabanci Holding", market: "BIST", currency: "TRY" },

  // ============================================================================
  // 4. INDICES — Dedicated World, US, BIST & Macro Benchmark Points (15)
  // Key market benchmarks also carry their equity tab in `categories` so each
  // stock tab leads with its primary index card(s) (e.g. BIST -> XU100, XBANK).
  // ============================================================================
  { id: "INDICES:SPX", symbol: "SPX", providerSymbol: "^GSPC", tvSymbol: "FOREXCOM:SPXUSD", name: "S&P 500", market: "INDICES", categories: ["INDICES", "SP500"], currency: "USD", isIndex: true, quoteFormat: "points", featuredInOverview: true },
  { id: "INDICES:NDX", symbol: "NDX", providerSymbol: "^NDX", tvSymbol: "FOREXCOM:NSXUSD", name: "Nasdaq 100", market: "INDICES", categories: ["INDICES", "NASDAQ"], currency: "USD", isIndex: true, quoteFormat: "points", featuredInOverview: true },
  { id: "INDICES:DJI", symbol: "DJI", providerSymbol: "^DJI", tvSymbol: "FOREXCOM:DJI", name: "Dow Jones 30", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:RUT", symbol: "RUT", providerSymbol: "^RUT", tvSymbol: "TVC:RUT", name: "Russell 2000", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:VIX", symbol: "VIX", providerSymbol: "^VIX", tvSymbol: "TVC:VIX", name: "CBOE Volatility", market: "INDICES", categories: ["INDICES", "SP500"], currency: "USD", isIndex: true, quoteFormat: "points", featuredInOverview: true },
  { id: "INDICES:XU100", symbol: "XU100", providerSymbol: "XU100.IS", tvSymbol: "BIST:XU100", name: "BIST 100", market: "INDICES", categories: ["INDICES", "BIST"], currency: "TRY", isIndex: true, quoteFormat: "points", featuredInOverview: true },
  { id: "INDICES:XU030", symbol: "XU030", providerSymbol: "XU030.IS", tvSymbol: "BIST:XU030", name: "BIST 30", market: "INDICES", currency: "TRY", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:XBANK", symbol: "XBANK", providerSymbol: "XBANK.IS", tvSymbol: "BIST:XBANK", name: "BIST Banking", market: "INDICES", categories: ["INDICES", "BIST"], currency: "TRY", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:XUSIN", symbol: "XUSIN", providerSymbol: "XUSIN.IS", tvSymbol: "BIST:XUSIN", name: "BIST Industrials", market: "INDICES", currency: "TRY", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:XHOLD", symbol: "XHOLD", providerSymbol: "XHOLD.IS", tvSymbol: "BIST:XHOLD", name: "BIST Holding", market: "INDICES", currency: "TRY", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:DAX", symbol: "DAX", providerSymbol: "^GDAXI", tvSymbol: "XETR:DAX", name: "Germany DAX", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:FTSE", symbol: "FTSE", providerSymbol: "^FTSE", tvSymbol: "TVC:UKX", name: "UK FTSE 100", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:N225", symbol: "NI225", providerSymbol: "^N225", tvSymbol: "TVC:NI225", name: "Nikkei 225", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points" },
  { id: "INDICES:DXY", symbol: "DXY", providerSymbol: "DX-Y.NYB", tvSymbol: "TVC:DXY", name: "US Dollar Index", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "points", featuredInOverview: true },
  { id: "INDICES:US10Y", symbol: "US10Y", providerSymbol: "^TNX", tvSymbol: "TVC:US10Y", name: "US 10Y Yield", market: "INDICES", currency: "USD", isIndex: true, quoteFormat: "percent" },

  // ============================================================================
  // 5. FX — Major Global & Local Currency Pairs (12)
  // ============================================================================
  { id: "FX:USDTRY", symbol: "USD/TRY", providerSymbol: "USDTRY=X", tvSymbol: "FX_IDC:USDTRY", name: "US Dollar / Lira", market: "FX", currency: "TRY", quoteFormat: "fx", fxPrefix: "₺", featuredInOverview: true },
  { id: "FX:EURTRY", symbol: "EUR/TRY", providerSymbol: "EURTRY=X", tvSymbol: "FX_IDC:EURTRY", name: "Euro / Lira", market: "FX", currency: "TRY", quoteFormat: "fx", fxPrefix: "₺" },
  { id: "FX:GBPTRY", symbol: "GBP/TRY", providerSymbol: "GBPTRY=X", tvSymbol: "FX_IDC:GBPTRY", name: "British Pound / Lira", market: "FX", currency: "TRY", quoteFormat: "fx", fxPrefix: "₺" },
  { id: "FX:CHFTRY", symbol: "CHF/TRY", providerSymbol: "CHFTRY=X", tvSymbol: "FX_IDC:CHFTRY", name: "Swiss Franc / Lira", market: "FX", currency: "TRY", quoteFormat: "fx", fxPrefix: "₺" },
  { id: "FX:EURUSD", symbol: "EUR/USD", providerSymbol: "EURUSD=X", tvSymbol: "FX:EURUSD", name: "Euro / US Dollar", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "$" },
  { id: "FX:GBPUSD", symbol: "GBP/USD", providerSymbol: "GBPUSD=X", tvSymbol: "FX:GBPUSD", name: "Pound / US Dollar", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "$" },
  { id: "FX:USDJPY", symbol: "USD/JPY", providerSymbol: "JPY=X", tvSymbol: "FX:USDJPY", name: "US Dollar / Yen", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "¥" },
  { id: "FX:USDCHF", symbol: "USD/CHF", providerSymbol: "CHF=X", tvSymbol: "FX:USDCHF", name: "US Dollar / Franc", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "Fr " },
  { id: "FX:AUDUSD", symbol: "AUD/USD", providerSymbol: "AUDUSD=X", tvSymbol: "FX:AUDUSD", name: "Australian Dollar", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "$" },
  { id: "FX:USDCAD", symbol: "USD/CAD", providerSymbol: "CAD=X", tvSymbol: "FX:USDCAD", name: "US / Canadian Dollar", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "C$" },
  { id: "FX:USDCNY", symbol: "USD/CNY", providerSymbol: "CNY=X", tvSymbol: "FX_IDC:USDCNY", name: "US Dollar / Yuan", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "¥" },
  { id: "FX:EURGBP", symbol: "EUR/GBP", providerSymbol: "EURGBP=X", tvSymbol: "FX:EURGBP", name: "Euro / British Pound", market: "FX", currency: "USD", quoteFormat: "fx", fxPrefix: "£" },

  // ============================================================================
  // 6. METALS & COMMODITIES — Precious Metals, Energy, Industrial & Softs (12)
  // ============================================================================
  { id: "COMMODITY:GC=F", symbol: "XAU", providerSymbol: "GC=F", tvSymbol: "OANDA:XAUUSD", name: "Gold", market: "COMMODITY", currency: "USD", featuredInOverview: true },
  { id: "COMMODITY:SI=F", symbol: "XAG", providerSymbol: "SI=F", tvSymbol: "OANDA:XAGUSD", name: "Silver", market: "COMMODITY", currency: "USD", featuredInOverview: true },
  { id: "COMMODITY:PL=F", symbol: "XPT", providerSymbol: "PL=F", tvSymbol: "OANDA:XPTUSD", name: "Platinum", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:PA=F", symbol: "XPD", providerSymbol: "PA=F", tvSymbol: "OANDA:XPDUSD", name: "Palladium", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:BZ=F", symbol: "BRENT", providerSymbol: "BZ=F", tvSymbol: "TVC:UKOIL", name: "Brent Crude", market: "COMMODITY", currency: "USD", featuredInOverview: true },
  { id: "COMMODITY:CL=F", symbol: "WTI", providerSymbol: "CL=F", tvSymbol: "TVC:USOIL", name: "WTI Crude Oil", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:NG=F", symbol: "NATGAS", providerSymbol: "NG=F", tvSymbol: "NYMEX:NG1!", name: "Natural Gas", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:HG=F", symbol: "COPPER", providerSymbol: "HG=F", tvSymbol: "COMEX:HG1!", name: "Copper", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:ZW=F", symbol: "WHEAT", providerSymbol: "ZW=F", tvSymbol: "CBOT:ZW1!", name: "Wheat", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:ZC=F", symbol: "CORN", providerSymbol: "ZC=F", tvSymbol: "CBOT:ZC1!", name: "Corn", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:KC=F", symbol: "COFFEE", providerSymbol: "KC=F", tvSymbol: "ICEUS:KC1!", name: "Coffee", market: "COMMODITY", currency: "USD" },
  { id: "COMMODITY:CC=F", symbol: "COCOA", providerSymbol: "CC=F", tvSymbol: "ICEUS:CC1!", name: "Cocoa", market: "COMMODITY", currency: "USD" },
];

export const CATALOG_BY_ID: ReadonlyMap<string, CatalogAssetSeed> = new Map(
  CATALOG_ASSETS.map((item) => [item.id, item])
);

export const DEFAULT_GRID_CARD_IDS: readonly string[] = CATALOG_ASSETS.map(
  (a) => a.id
);

export const OVERVIEW_FEATURED_IDS: ReadonlySet<string> = new Set(
  CATALOG_ASSETS.filter((a) => a.featuredInOverview).map((a) => a.id)
);

export const DEFAULT_WATCHLIST_IDS: readonly string[] = [
  "INDICES:SPX",
  "INDICES:NDX",
  "INDICES:XU100",
  "INDICES:DXY",
  "FX:USDTRY",
  "FX:EURTRY",
  "FX:EURUSD",
  "CRYPTO:BTC",
  "CRYPTO:ETH",
  "CRYPTO:SOL",
  "NASDAQ:AAPL",
  "NASDAQ:MSFT",
  "NASDAQ:NVDA",
  "NASDAQ:TSLA",
  "SP500:BRK-B",
  "SP500:JPM",
  "BIST:ASELS",
  "BIST:TUPRS",
  "BIST:GARAN",
  "BIST:THYAO",
  "COMMODITY:GC=F",
  "COMMODITY:SI=F",
  "COMMODITY:BZ=F",
  "COMMODITY:HG=F",
];

export const DEFAULT_COMMODITY_IDS: readonly string[] = [
  "COMMODITY:GC=F",
  "COMMODITY:SI=F",
  "COMMODITY:BZ=F",
  "COMMODITY:HG=F",
  "COMMODITY:PL=F",
  "COMMODITY:NG=F",
];

export function resolveTradingViewSymbol(asset: {
  id: string;
  symbol: string;
  providerSymbol: string;
  tvSymbol?: string;
  market: MarketType;
}): string {
  if (asset.tvSymbol) return asset.tvSymbol;
  const seed = CATALOG_BY_ID.get(asset.id);
  if (seed?.tvSymbol) return seed.tvSymbol;

  if (asset.market === "CRYPTO") {
    return `BINANCE:${asset.symbol.replace(/USDT$/, "")}USDT`;
  }
  if (asset.market === "BIST") {
    return `BIST:${asset.symbol.replace(/\.IS$/, "")}`;
  }
  if (asset.market === "SP500") {
    return `NYSE:${asset.symbol.replace(/-/g, ".")}`;
  }
  if (asset.market === "FX") {
    return `FX_IDC:${asset.symbol.replace(/\//g, "")}`;
  }
  return `NASDAQ:${asset.symbol}`;
}

export function resolveAssetSeed(assetId: string): CatalogAssetSeed {
  const known = CATALOG_BY_ID.get(assetId);
  if (known) return known;

  const [rawMarket, rawTicker = ""] = assetId.split(":");
  const ticker = rawTicker.trim().toUpperCase();

  if (rawMarket === "CRYPTO") {
    const cleanSymbol = ticker.replace(/USDT$/, "");
    return {
      id: `CRYPTO:${cleanSymbol}`,
      symbol: cleanSymbol,
      providerSymbol: `${cleanSymbol}USDT`,
      tvSymbol: `BINANCE:${cleanSymbol}USDT`,
      name: cleanSymbol,
      market: "CRYPTO",
      currency: "USD",
    };
  }

  if (rawMarket === "BIST") {
    const cleanSymbol = ticker.replace(/\.IS$/, "");
    return {
      id: `BIST:${cleanSymbol}`,
      symbol: cleanSymbol,
      providerSymbol: `${cleanSymbol}.IS`,
      tvSymbol: `BIST:${cleanSymbol}`,
      name: `${cleanSymbol} BIST`,
      market: "BIST",
      currency: "TRY",
    };
  }

  if (rawMarket === "COMMODITY") {
    return {
      id: `COMMODITY:${ticker}`,
      symbol: ticker.replace(/=F$/, ""),
      providerSymbol: ticker,
      tvSymbol: ticker,
      name: ticker,
      market: "COMMODITY",
      currency: "USD",
    };
  }

  if (rawMarket === "FX") {
    const cleanFx = ticker.replace(/=X$/, "");
    const formattedSymbol =
      cleanFx.length === 6 && !cleanFx.includes("/")
        ? `${cleanFx.slice(0, 3)}/${cleanFx.slice(3)}`
        : cleanFx;
    return {
      id: `FX:${cleanFx}`,
      symbol: formattedSymbol,
      providerSymbol: ticker.endsWith("=X") ? ticker : `${ticker}=X`,
      tvSymbol: `FX_IDC:${cleanFx.replace(/\//g, "")}`,
      name: formattedSymbol,
      market: "FX",
      currency: cleanFx.endsWith("TRY") ? "TRY" : "USD",
      quoteFormat: "fx",
      fxPrefix: resolveFxPrefix(undefined, cleanFx),
    };
  }

  if (rawMarket === "INDICES") {
    const isBistIndex =
      ticker.endsWith(".IS") ||
      ticker.startsWith("XU") ||
      ticker.startsWith("XB") ||
      ticker.startsWith("XH");
    return {
      id: `INDICES:${ticker}`,
      symbol: ticker.replace(/\.IS$/, ""),
      providerSymbol: ticker,
      tvSymbol: isBistIndex ? `BIST:${ticker.replace(/\.IS$/, "")}` : ticker,
      name: ticker.replace(/\.IS$/, ""),
      market: "INDICES",
      currency: isBistIndex ? "TRY" : "USD",
      isIndex: true,
      quoteFormat: "points",
    };
  }

  const mkt: MarketType = rawMarket === "SP500" ? "SP500" : "NASDAQ";
  return {
    id: `${mkt}:${ticker}`,
    symbol: ticker,
    providerSymbol: ticker,
    tvSymbol: `${mkt === "SP500" ? "NYSE" : "NASDAQ"}:${ticker.replace(/-/g, ".")}`,
    name: ticker,
    market: mkt,
    currency: "USD",
  };
}
