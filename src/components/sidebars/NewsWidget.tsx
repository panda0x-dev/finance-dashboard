"use client";

import React, { useEffect, useState } from "react";
import { Newspaper } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { formatTimeAgo } from "@/lib/i18n/translations";
import type { NewsItem } from "@/types/market";

const PER_PAGE = 4;
const MAX_PAGES = 3;
const AUTO_ADVANCE_MS = 30_000;

export function NewsWidget() {
  const { t, preferences } = useTerminal();
  const locale = preferences.locale;

  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        const res = await fetch(`/api/market/news?lang=${locale}`);
        if (!res.ok) return;
        const json = (await res.json()) as { items?: NewsItem[] };
        if (!cancelled) {
          setItems((json.items ?? []).slice(0, PER_PAGE * MAX_PAGES));
          setPage(0);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    const refresh = setInterval(load, 180_000);
    return () => {
      cancelled = true;
      clearInterval(refresh);
    };
  }, [locale]);

  const pages = Math.max(1, Math.ceil(items.length / PER_PAGE));

  useEffect(() => {
    if (page >= pages) setPage(0);
  }, [page, pages]);

  useEffect(() => {
    if (pages <= 1) return;
    const timer = setTimeout(
      () => setPage((p) => (p + 1) % pages),
      AUTO_ADVANCE_MS
    );
    return () => clearTimeout(timer);
  }, [page, pages]);

  const pageItems = items.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Newspaper
            className="h-3.5 w-3.5 text-[var(--accent-indigo)]"
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {t.newsWidget}
          </h2>
        </div>

        {pages > 1 && (
          <div
            className="flex items-center gap-1"
            role="tablist"
            aria-label={t.newsWidget}
          >
            {Array.from({ length: pages }).map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === page}
                aria-label={`Page ${i + 1}`}
                onClick={() => setPage(i)}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  i === page
                    ? "w-4 bg-[var(--accent-indigo)]"
                    : "w-1.5 bg-[var(--text-muted)]/40 hover:bg-[var(--text-muted)]"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-2.5">
        {loading && items.length === 0 ? (
          <div className="zen-rail-inner h-36 animate-pulse rounded-lg" />
        ) : items.length === 0 ? (
          <p className="py-4 text-xs text-[var(--text-secondary)]">
            {t.newsUnavailable}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {pageItems.map((n) => (
              <li key={n.id}>
                <a
                  href={n.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]"
                >
                  <p className="line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]">
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-[var(--text-secondary)]">
                    {n.source} · {formatTimeAgo(n.ts, locale)}
                  </p>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
