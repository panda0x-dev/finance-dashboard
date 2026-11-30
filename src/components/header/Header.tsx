"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { NotificationPopover } from "@/components/header/NotificationPopover";
import { ProfileControl } from "@/components/header/ProfileControl";

export function Header() {
  const {
    t,
    activeTab,
    setActiveTab,
    streamHealth,
    anomalies,
    liveSignalCount,
    preferences,
    setTheme,
    setLocale,
  } = useTerminal();

  const statusColor =
    streamHealth === "live"
      ? "bg-[#22c55e]"
      : streamHealth === "connecting"
        ? "bg-[#f59e0b]"
        : "bg-[#60a5fa]";

  const statusTitle =
    streamHealth === "live" ? t.liveViaWs : t.syncedViaSwr;

  return (
    <header
      style={{
        background: "var(--bg-header)",
        borderColor: "var(--border-header)",
      }}
      className="sticky top-0 z-40 border-b backdrop-blur-lg"
    >
      <div className="flex h-13 w-full items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
        {/* Left: Official /logo.png + lowercase finance dashboard + beta v2 + Live Dot */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            aria-label="finance dashboard home"
            className="flex items-center gap-2.5 rounded-md text-left focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="hidden flex-col justify-center sm:flex">
              <div className="flex items-center gap-1.5">
                <span className="text-[14px] font-semibold lowercase leading-none tracking-tight text-[var(--text-primary)] sm:text-[15px]">
                  {t.brandName}
                </span>
                <span
                  title={statusTitle}
                  aria-label={statusTitle}
                  className="relative flex h-2 w-2 items-center justify-center"
                >
                  {streamHealth === "live" && (
                    <span className="zen-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#22c55e]" />
                  )}
                  <span
                    className={`relative inline-flex h-1.5 w-1.5 rounded-full ${statusColor}`}
                  />
                </span>
              </div>
              <span className="num mt-0.5 text-[9.5px] font-medium lowercase leading-none tracking-[0.14em] text-[var(--text-muted)]">
                beta v2
              </span>
            </div>
          </button>
        </div>

        {/* Right: Dashboard/Portfolio Nav + EN/TR Switch + Theme Toggle + Bell + Settings */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <nav
            aria-label="Primary navigation"
            className="flex h-8 items-center gap-0.5 rounded-lg p-0.5"
          >
            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              className={`h-full rounded-md px-2 text-xs font-medium transition-colors duration-150 sm:px-3 ${
                activeTab === "dashboard"
                  ? "zen-pill-active shadow-xs"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.navDashboard}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("radar")}
              className={`inline-flex h-full items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors duration-150 sm:px-3 ${
                activeTab === "radar"
                  ? "zen-pill-active shadow-xs"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{t.navRadar}</span>
              {anomalies.length > 0 && (
                <span
                  className={`num hidden h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-bold leading-none sm:inline-flex ${
                    liveSignalCount > 0
                      ? "bg-[#22c55e]/15 text-[var(--color-up)]"
                      : "bg-[var(--bg-btn-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {anomalies.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("portfolio")}
              className={`h-full rounded-md px-2 text-xs font-medium transition-colors duration-150 sm:px-3 ${
                activeTab === "portfolio"
                  ? "zen-pill-active shadow-xs"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.navPortfolio}
            </button>
          </nav>

          {/* Instant EN / TR Switch (Desktop/Tablet quick toggle; also in Settings drawer on mobile) */}
          <button
            type="button"
            onClick={() =>
              setLocale(preferences.locale === "en" ? "tr" : "en")
            }
            title={t.settingsLanguage}
            className="num hidden h-8 w-8 items-center justify-center rounded-lg text-[11px] font-semibold uppercase text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)] sm:inline-flex"
          >
            {preferences.locale}
          </button>

          {/* Instant Light / Dark Theme Toggle (Desktop/Tablet quick toggle; also in Settings drawer on mobile) */}
          <button
            type="button"
            onClick={() =>
              setTheme(preferences.theme === "dark" ? "light" : "dark")
            }
            aria-label={t.settingsTheme}
            title={t.settingsTheme}
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)] sm:inline-flex"
          >
            {preferences.theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <NotificationPopover />

          <ProfileControl />
        </div>
      </div>
    </header>
  );
}
