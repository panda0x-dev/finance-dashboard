import { NextRequest, NextResponse } from "next/server";
import { globalMarketCache } from "@/lib/cache/swr-cache";
import type { LocaleCode, NewsItem } from "@/types/market";

export const dynamic = "force-dynamic";

const FEEDS_BY_LOCALE: Record<
  LocaleCode,
  readonly { url: string; source: string }[]
> = {
  tr: [
    { url: "https://koinbulteni.com/feed", source: "Koin Bülteni" },
    { url: "https://www.btchaber.com/feed/", source: "BTC Haber" },
    { url: "https://www.coinkolik.com/feed/", source: "CoinKolik" },
    { url: "https://uzmancoin.com/feed/", source: "UzmanCoin" },
  ],
  en: [
    { url: "https://www.coindesk.com/arc/outboundfeeds/rss/", source: "CoinDesk" },
    { url: "https://cointelegraph.com/rss", source: "Cointelegraph" },
    { url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664", source: "CNBC Finance" },
    { url: "https://finance.yahoo.com/news/rssindex", source: "Yahoo Finance" },
  ],
};

async function fetchRssText(url: string, timeoutMs = 7000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FinanceDashboard/1.0)",
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function extractTag(block: string, tag: string): string {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i").exec(
    block
  );
  if (!m || m[1] === undefined) return "";
  return m[1]
    .replace(/^<!\[CDATA\[/, "")
    .replace(/\]\]>$/, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#8217;|&#8216;/g, "’")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#8230;/g, "…")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function parseRssFeed(xml: string, source: string): NewsItem[] {
  const items: NewsItem[] = [];
  const itemRe = /<item[\s>]([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml)) && items.length < 20) {
    const block = m[1] ?? "";
    const title = decodeEntities(extractTag(block, "title"));
    const link = extractTag(block, "link") || extractTag(block, "guid");
    const pub = extractTag(block, "pubDate") || extractTag(block, "dc:date");
    if (!title || !/^https?:\/\//.test(link)) continue;
    const ts = pub ? Date.parse(pub) : NaN;
    items.push({
      id: link,
      title,
      url: link,
      source,
      ts: Number.isFinite(ts) ? ts : Date.now(),
    });
  }
  return items;
}

export async function GET(req: NextRequest) {
  const rawLang = (req.nextUrl.searchParams.get("lang") ?? "en")
    .trim()
    .toLowerCase();
  const lang: LocaleCode = rawLang === "tr" ? "tr" : "en";

  const headlines = await globalMarketCache.getOrFetch(
    `news:rss:${lang}`,
    180_000,
    900_000,
    async () => {
      const feeds = FEEDS_BY_LOCALE[lang];
      const settled = await Promise.allSettled(
        feeds.map(async (f) => parseRssFeed(await fetchRssText(f.url), f.source))
      );

      const all: NewsItem[] = [];
      for (const r of settled) {
        if (r.status === "fulfilled") {
          all.push(...r.value);
        }
      }

      const seen = new Set<string>();
      return all
        .filter((n) => {
          if (seen.has(n.url)) return false;
          seen.add(n.url);
          return true;
        })
        .sort((a, b) => b.ts - a.ts)
        .slice(0, 12);
    }
  );

  return NextResponse.json({ items: headlines });
}
