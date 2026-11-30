import { globalMarketCache } from "@/lib/cache/swr-cache";
import type { CryptoGlobalStats, UnifiedAsset } from "@/types/market";

interface CoinGeckoGlobalResponse {
  data?: {
    total_market_cap?: { usd?: number };
    total_volume?: { usd?: number };
    market_cap_percentage?: { btc?: number; eth?: number };
    market_cap_change_percentage_24h_usd?: number;
  };
}

interface FearGreedResponse {
  data?: Array<{
    value?: string;
    value_classification?: string;
  }>;
}

function classifyMomentum(score: number): string {
  if (score <= 22) return "Extreme Fear";
  if (score <= 42) return "Fear";
  if (score <= 58) return "Neutral";
  if (score <= 76) return "Greed";
  return "Extreme Greed";
}

export async function fetchCryptoGlobalStats(
  cryptoAssets: readonly UnifiedAsset[]
): Promise<CryptoGlobalStats> {
  return globalMarketCache.getOrFetch(
    "crypto:global:stats",
    60_000,
    600_000,
    async () => {
      let totalMarketCapUsd = 0;
      let totalVolume24hUsd = 0;
      let btcDominance = 57.4;
      let ethDominance = 10.2;
      let marketCapChange24h = 0;

      // Primary open global crypto stats endpoint (CoinGecko public /api/v3/global — zero key)
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch("https://api.coingecko.com/api/v3/global", {
          signal: controller.signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as CoinGeckoGlobalResponse;
          totalMarketCapUsd = json.data?.total_market_cap?.usd ?? 0;
          totalVolume24hUsd = json.data?.total_volume?.usd ?? 0;
          btcDominance = json.data?.market_cap_percentage?.btc ?? btcDominance;
          ethDominance = json.data?.market_cap_percentage?.eth ?? ethDominance;
          marketCapChange24h =
            json.data?.market_cap_change_percentage_24h_usd ?? 0;
        }
      } catch {
        // Fallback computed from live Binance BTC/ETH prices if CoinGecko rate-limits
      }

      if (totalMarketCapUsd <= 0) {
        const btc = cryptoAssets.find((a) => a.symbol === "BTC");
        const eth = cryptoAssets.find((a) => a.symbol === "ETH");
        const btcMcap = (btc?.price ?? 85_000) * 19_840_000;
        const ethMcap = (eth?.price ?? 2_200) * 120_600_000;
        totalMarketCapUsd = btcMcap / 0.575;
        totalVolume24hUsd =
          cryptoAssets.reduce((sum, a) => sum + a.volume24h, 0) * 3.4;
        btcDominance = (btcMcap / totalMarketCapUsd) * 100;
        ethDominance = (ethMcap / totalMarketCapUsd) * 100;
        marketCapChange24h = btc?.change24h ?? 0;
      }

      // Open Fear & Greed / Momentum index (alternative.me public endpoint — zero key)
      let momentumScore = Math.max(
        5,
        Math.min(95, Math.round(50 + marketCapChange24h * 6))
      );
      let momentumLabel = classifyMomentum(momentumScore);

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const fngRes = await fetch("https://api.alternative.me/fng/?limit=1", {
          signal: controller.signal,
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        clearTimeout(timer);
        if (fngRes.ok) {
          const fngJson = (await fngRes.json()) as FearGreedResponse;
          const entry = fngJson.data?.[0];
          const parsed = Number(entry?.value);
          if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
            momentumScore = parsed;
            momentumLabel = entry?.value_classification || classifyMomentum(parsed);
          }
        }
      } catch {
        // Retain derived momentum score
      }

      return {
        totalMarketCapUsd,
        totalVolume24hUsd,
        btcDominance,
        ethDominance,
        marketCapChange24h,
        momentumScore,
        momentumLabel,
        updatedAt: Date.now(),
      };
    }
  );
}
