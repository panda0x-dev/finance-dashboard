<div align="center">
  <img src="public/logo.png" alt="finance dashboard logo" width="64" height="64" />
  <h1>finance dashboard <sub><code>beta v2</code></sub></h1>
  <p><strong>Live multi-market dashboard for tracking crypto, global stocks, indices, commodities, and FX in one clean workspace.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15.5_(App_Router)-000000?style=flat-square&logo=nextdotjs" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.8_Strict-3178C6?style=flat-square&logo=typescript" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Charts-Catmull--Rom_SVG_+_TradingView-22C55E?style=flat-square" alt="Charts" />
    <img src="https://img.shields.io/badge/Deploy-Docker_%26_Dokploy_Ready-6366F1?style=flat-square&logo=docker" alt="Docker & Dokploy" />
  </p>
</div>

---

<p align="center">
  <img src="docs/preview-dashboard.png" alt="finance dashboard — multi-market workspace" width="100%" />
</p>

<p align="center">
  <img src="docs/preview-chart.png" alt="TradingView multi-timeframe candlestick & volume modal" width="88%" />
</p>

---

## Overview

**finance dashboard (`beta v2`)** brings **Crypto**, **Nasdaq 100**, **S&P 500**, **Borsa Istanbul (BIST)**, **World Indices**, **Spot FX**, and **Metals & Commodities** together in a fast, distraction-free interface:

- **No API Keys Needed** — Works out of the box using public Binance WebSocket/REST feeds, Yahoo Finance market data, TradingView market-cap & logo endpoints, CoinGecko global stats, and EN/TR financial RSS feeds.
- **Lightweight Sparklines** — Smooth background line charts on every card rendered with lightweight SVG Bezier curves instead of heavy chart instances.
- **Interactive Chart Modal** — Click any asset to open multi-timeframe (`5m` · `15m` · `1H` · `4H` · `1D` · `1W`) candlestick, area, and volume charts powered by **TradingView Lightweight Charts**, or switch to the full **TradingView** widget.
- **Smart Market Pulse & Trending** — Highlights notable volume surges, breakouts, and momentum leaders adjusted for each market's typical volatility rather than noisy percentage swings.
- **Dark & Light Themes + `EN` / `TR`** — Instant theme switching (`#222222` dark / warm light), bilingual interface, `$ USD` ↔ `₺ TRY` currency toggle, drag-and-drop custom ordering, and persistent preferences.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Streams["Public Upstream Feeds (Zero API Keys)"]
        BWS["Binance WebSocket\n(!miniTicker@arr)"]
        BREST["Binance Klines & 24h REST"]
        YF["Yahoo Finance v8\nEquities · Indices · FX · Metals"]
        TV["TradingView Scanners\nLive Market Cap & Vector Logos"]
        RSS["Bilingual Financial RSS\n(EN / TR News)"]
    end

    subgraph Core["Next.js 15 Server & SWR Shield"]
        CACHE["In-Memory LRU + SWR Cache\n(Deduplicated Upstream Shield)"]
        SNAP["/api/market/snapshot"]
        KLINE["/api/market/klines"]
        RADAR["Pulse Radar & Multi-Factor\nMomentum Engine"]
        STORE["Atomic JSON / JWT Store\n(/app/data Volume)"]
    end

    subgraph UI["Zen Multi-Market Workspace"]
        GRID["Container-Query Drag Grid\n(11:10 Cards + Bezier Splines)"]
        MODAL["TradingView Candlestick,\nArea & Volume Terminal"]
        RAILS["Context-Aware Sidebars\nGlobal Pulse · Watchlist · Trending · Metals · News"]
        PORT["Cross-Currency Portfolio\n(Live USD / TRY Ledger)"]
    end

    BWS -->|Live Ticks| GRID
    BREST & YF & TV & RSS --> CACHE
    CACHE --> SNAP & KLINE
    SNAP --> RADAR
    RADAR --> RAILS & GRID
    KLINE --> MODAL
    STORE <--> UI
```

---

## Market Coverage & Session Microstructure

Every market tab displays a live session status indicator (`Open` / `Pre-Market` / `Closed`) and computes exact timezone-aware countdowns down to the minute:

| Market | Coverage & Ordering | Trading Hours (Exchange Local / ET) | Notes |
| :--- | :--- | :--- | :--- |
| **Crypto** | Top 20 non-pegged by live Market Cap | **24/7 Continuous** | Real-time WebSocket tick streaming |
| **Nasdaq** | Top 15 Nasdaq-100 by Market Cap | **Mon–Fri 09:30–16:00 ET** (`04:00–09:30` Pre) | `AAPL`, `MSFT`, `NVDA`, `GOOGL`, `AMZN`... |
| **S&P 500** | Top 15 S&P 500 by Market Cap | **Mon–Fri 09:30–16:00 ET** (`04:00–09:30` Pre) | Shared mega-caps + `LLY`, `BRK.B`, `JPM`, `V`... |
| **BIST** | Top 15 BIST-100 by Market Cap | **Mon–Fri 10:00–18:00 TRT** (`Europe/Istanbul`) | `ASELS`, `TUPRS`, `GARAN`, `KCHOL`, `THYAO`... |
| **Spot FX** | Global Majors & TRY Crosses | **24/5 Continuous** (`Sun 17:00 – Fri 17:00 ET`) | Closed on weekends |
| **Metals** | Precious, Energy & Industrial Futures | **23/5 CME Globex** (`Sun 18:00 – Fri 17:00 ET`) | Daily maintenance halt **Mon–Thu 17:00–18:00 ET** |

---

## Quantitative Engines

### 1. Multi-Factor Trending & Momentum Ranker (`src/lib/pulse-radar/trending.ts`)
Rather than sorting raw percentage changes (which surfaces illiquid micro-cap spikes or sharp sell-offs), the `🔥 Trending` engine scores assets via:
- **Volatility-Normalized Return ($Z$-Score):** Standardizes 24h returns against asset-class daily $\sigma$ (`Crypto 4.2%`, `BIST 2.4%`, `US Equities 1.85%`, `Commodities 1.25%`, `Indices 0.95%`).
- **Relative Volume (`RVOL`) Multiplier:** Compares current bar volume against rolling historical mean volume.
- **Close-Location Value (`CLV`):** Rewards assets holding near session highs and dampens faded intraday spikes.
- **Liquidity & CoinGecko Trending Signal:** Weighs deep market-cap/volume liquidity alongside global search momentum.

### 2. Asset-Calibrated Pulse Radar (`src/lib/pulse-radar/engine.ts`)
Suppresses market noise and surfaces only statistically meaningful events inside the **Market Pulse (`Piyasa Nabzı`)** notification center:
- **RVOL Surge Detection** (`≥ 2.8x` Crypto, `≥ 2.2x` Equities/BIST)
- **Bollinger / Range Compression Breakouts**
- **Benchmark Divergence** (vs `BTC`, `S&P 500`, or `BIST 100`)

---

## Quickstart (Local Development)

```bash
# Requirements: Node.js >= 20, pnpm >= 9
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). No `.env` file or API keys are required.

```bash
# Type-safety & unit test verification
pnpm typecheck
pnpm test
pnpm build
```

---

## Production Deployment (Docker & Dokploy Auto-Deploy)

### Docker Compose
```bash
cp .env.example .env
docker compose up -d --build
```

### Automated Dokploy Deployment (`panda0x.com`)
The repository ships with a standalone multi-stage Alpine `Dockerfile` (`output: "standalone"`), `/api/health` readiness probe, persistent `/app/data` volume configuration, and an idempotent Dokploy provisioning script:

```bash
chmod +x scripts/dokploy-deploy.sh
DOKPLOY_API_KEY="your_dokploy_api_key" \
HOST="panda0x.com" \
./scripts/dokploy-deploy.sh
```

Once provisioned with Dokploy's native GitHub App integration (`autoDeploy: true` on `main`), every subsequent `git push origin main` automatically builds, health-checks (`/api/health`), and rolls out zero-downtime updates to `https://panda0x.com`.

---

## Project Structure

```text
├── Dockerfile                  # Multi-stage Node 22 Alpine standalone image + HEALTHCHECK
├── docker-compose.yml          # Self-contained production stack with persistent volume
├── scripts/dokploy-deploy.sh   # Dokploy API provisioner, legacy cutover & auto-deploy setup
├── src/
│   ├── app/                    # Next.js 15 App Router pages & cached REST endpoints
│   │   └── api/
│   │       ├── auth/           # JWT HttpOnly cookie session & user registration
│   │       ├── health/         # Dokploy / Traefik readiness endpoint
│   │       ├── market/         # Snapshot, multi-TF klines, search & bilingual RSS news
│   │       └── stock-logo/     # Cached TradingView vector logo proxy
│   ├── components/
│   │   ├── dashboard/          # MainAssetGrid, SortableAssetCard, BoardToolbar, TradingView Modal
│   │   ├── header/             # Header, NotificationPopover, redesigned Control Center Drawer
│   │   ├── portfolio/          # Cross-currency P&L & allocation ledger
│   │   ├── sidebars/           # LeftSidebar, RightSidebar, NewsWidget, MobileWidgetsSheet
│   │   └── visual/             # SmoothSparkline (Catmull-Rom SVG) & multi-tier AssetLogo
│   └── lib/
│       ├── cache/              # In-memory LRU + Stale-While-Revalidate upstream cache
│       ├── catalog/            # Market-cap ordered multi-market catalog & TV symbol resolver
│       ├── i18n/               # Complete EN / TR localization dictionary
│       ├── math/               # Pure Gaussian-filtered Catmull-Rom -> Cubic Bezier engine
│       ├── providers/          # Binance, Yahoo Finance & live Market Cap adapters
│       └── pulse-radar/        # Anomaly detector, multi-factor Trending & session clock
└── tests/                      # Vitest unit suite (spline math, radar, sessions, trending, FX)
```

---

## License

MIT License.
