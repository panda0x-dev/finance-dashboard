"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck, Radio, Clock, Briefcase } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { formatTimeAgo } from "@/lib/i18n/translations";
import type { NotificationCategory } from "@/types/market";

type FilterKey = "ALL" | NotificationCategory;

export function NotificationPopover() {
  const {
    t,
    notifications,
    unreadCount,
    preferences,
    markNotificationRead,
    markAllNotificationsRead,
  } = useTerminal();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<FilterKey>("ALL");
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

  const readSet = useMemo(
    () => new Set(preferences.readNotificationIds),
    [preferences.readNotificationIds]
  );

  const filtered = useMemo(
    () =>
      filter === "ALL"
        ? notifications
        : notifications.filter((n) => n.category === filter),
    [notifications, filter]
  );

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
          className="fixed inset-x-3 top-14 z-50 overflow-hidden rounded-2xl border shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-[348px]"
        >
          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="flex items-center justify-between border-b px-4 py-3"
          >
            <div>
              <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                {t.signalStream}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t.signalSubtitle}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t.markRead}
              </button>
            )}
          </div>

          <div
            style={{ borderColor: "var(--border-subtle)" }}
            className="flex gap-1 border-b px-3 py-1.5"
          >
            {(
              [
                ["ALL", t.filterAll],
                ["ANOMALY", t.filterMovers],
                ["PORTFOLIO", t.filterPortfolio],
                ["SESSION", t.filterSessions],
              ] as const
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`h-6.5 rounded-md px-2 text-[11px] font-medium transition-colors duration-150 ${
                    active
                      ? "zen-pill-active"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="max-h-[340px] divide-y divide-[var(--border-subtle)] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-[var(--text-secondary)]">
                {t.noSignals}
              </div>
            ) : (
              filtered.map((item) => {
                const isRead = readSet.has(item.id);
                const accentColor =
                  item.direction === "bullish"
                    ? "text-[var(--color-up)]"
                    : item.direction === "bearish"
                      ? "text-[var(--color-down)]"
                      : "text-[var(--text-secondary)]";

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--bg-btn-hover)]/50 ${
                      isRead ? "opacity-60" : ""
                    }`}
                  >
                    <span className="zen-rail-inner mt-0.5 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full">
                      {item.category === "ANOMALY" ? (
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
                        {!isRead && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-up)]" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {item.body}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        {item.metricBadge ? (
                          <span className={`font-medium ${accentColor}`}>
                            {item.metricBadge}
                          </span>
                        ) : (
                          <span />
                        )}
                        <span className="text-[var(--text-muted)]">
                          {formatTimeAgo(item.timestamp, preferences.locale)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
