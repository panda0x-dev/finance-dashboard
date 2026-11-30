"use client";

import React from "react";
import { BellRing, X } from "lucide-react";
import { Header } from "@/components/header/Header";
import { LeftSidebar } from "@/components/sidebars/LeftSidebar";
import { RightSidebar } from "@/components/sidebars/RightSidebar";
import { MobileWidgetsSheet } from "@/components/sidebars/MobileWidgetsSheet";
import { BoardToolbar } from "@/components/dashboard/BoardToolbar";
import { MainAssetGrid } from "@/components/dashboard/MainAssetGrid";
import { AssetSearchModal } from "@/components/dashboard/AssetSearchModal";
import { AssetDetailModal } from "@/components/dashboard/AssetDetailModal";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { RadarView } from "@/components/radar/RadarView";
import { useTerminal } from "@/context/TerminalContext";

export function TerminalShell() {
  const {
    activeTab,
    preferences,
    activeToasts,
    dismissToast,
    setDetailAssetId,
  } = useTerminal();

  const hasLeft = preferences.widgets.pulse || preferences.widgets.watchlist;
  const hasRight =
    preferences.widgets.trending ||
    preferences.widgets.commodities ||
    preferences.widgets.news;

  return (
    <div className="min-h-dvh text-[var(--text-primary)]">
      <Header />

      {activeTab === "dashboard" ? (
        <>
          {/* 3-column flex layout: sidebars narrowed -2%, center main +2% */}
          <div className="flex w-full gap-6 px-3 py-5 sm:px-4 lg:px-6 xl:gap-9 2xl:gap-12">
            {/* Left Sidebar Rail (clamp(15.05rem, 14.58vw, 23.66rem)) */}
            {hasLeft && (
              <aside className="hidden w-[clamp(15.05rem,14.58vw,23.66rem)] shrink-0 min-[800px]:block">
                <div className="mt-[3.25rem] sticky top-[4.75rem]">
                  <LeftSidebar />
                </div>
              </aside>
            )}

            {/* Center Main Area */}
            <main className="min-h-[calc(100vh-6rem)] min-w-0 flex-1">
              <div className="mx-auto w-full min-w-0 space-y-4 px-2 xl:px-3 2xl:w-[91%] 2xl:px-5">
                <BoardToolbar />
                <MainAssetGrid />
              </div>
            </main>

            {/* Right Sidebar Rail (clamp(15.05rem, 14.58vw, 23.66rem), visible >= 1280px) */}
            {hasRight && (
              <aside className="hidden w-[clamp(15.05rem,14.58vw,23.66rem)] shrink-0 min-[1280px]:block">
                <div className="mt-[3.25rem] sticky top-[4.75rem]">
                  <RightSidebar />
                </div>
              </aside>
            )}
          </div>

          <MobileWidgetsSheet />
        </>
      ) : activeTab === "radar" ? (
        <main>
          <RadarView />
        </main>
      ) : (
        <main>
          <PortfolioView />
        </main>
      )}

      <AssetSearchModal />
      <AssetDetailModal />

      {/* Calm Zen Toast Stack for Live Triggered Price Alerts */}
      {activeToasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 right-5 z-[110] flex w-[320px] max-w-[calc(100vw-2.5rem)] flex-col gap-2"
        >
          {activeToasts.map((toast) => (
            <div
              key={toast.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setDetailAssetId(toast.assetId);
                dismissToast(toast.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setDetailAssetId(toast.assetId);
                  dismissToast(toast.id);
                }
              }}
              className="zen-rail pointer-events-auto flex cursor-pointer items-start gap-2.5 rounded-2xl p-3.5 shadow-2xl transition-opacity duration-150 hover:opacity-95"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-rail-inner)]">
                <BellRing
                  className={`h-3.5 w-3.5 ${
                    toast.direction === "bullish"
                      ? "text-[var(--color-up)]"
                      : "text-[var(--color-down)]"
                  }`}
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  {toast.title}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                  {toast.body}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dismissToast(toast.id);
                }}
                aria-label="Close alert toast"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
