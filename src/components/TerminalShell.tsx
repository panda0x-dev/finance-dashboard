"use client";

import React from "react";
import { Header } from "@/components/header/Header";
import { LeftSidebar } from "@/components/sidebars/LeftSidebar";
import { RightSidebar } from "@/components/sidebars/RightSidebar";
import { MobileWidgetsSheet } from "@/components/sidebars/MobileWidgetsSheet";
import { BoardToolbar } from "@/components/dashboard/BoardToolbar";
import { MainAssetGrid } from "@/components/dashboard/MainAssetGrid";
import { AssetSearchModal } from "@/components/dashboard/AssetSearchModal";
import { AssetDetailModal } from "@/components/dashboard/AssetDetailModal";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { useTerminal } from "@/context/TerminalContext";

export function TerminalShell() {
  const { activeTab, preferences } = useTerminal();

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
          {/* 3-column flex layout: sidebars -4%, main center container +4% */}
          <div className="flex w-full gap-6 px-3 py-5 sm:px-4 lg:px-6 xl:gap-9 2xl:gap-12">
            {/* Left Sidebar Rail (clamp(15.36rem, 14.88vw, 24.14rem)) */}
            {hasLeft && (
              <aside className="hidden w-[clamp(15.36rem,14.88vw,24.14rem)] shrink-0 min-[800px]:block">
                <div className="mt-[3.25rem] sticky top-[4.75rem]">
                  <LeftSidebar />
                </div>
              </aside>
            )}

            {/* Center Main Area (+4% wider -> 2xl:w-[89%] 2xl:px-5) */}
            <main className="min-h-[calc(100vh-6rem)] min-w-0 flex-1">
              <div className="mx-auto w-full min-w-0 space-y-4 px-2 xl:px-3 2xl:w-[89%] 2xl:px-5">
                <BoardToolbar />
                <MainAssetGrid />
              </div>
            </main>

            {/* Right Sidebar Rail (clamp(15.36rem, 14.88vw, 24.14rem), visible >= 1280px) */}
            {hasRight && (
              <aside className="hidden w-[clamp(15.36rem,14.88vw,24.14rem)] shrink-0 min-[1280px]:block">
                <div className="mt-[3.25rem] sticky top-[4.75rem]">
                  <RightSidebar />
                </div>
              </aside>
            )}
          </div>

          <MobileWidgetsSheet />
        </>
      ) : (
        <main>
          <PortfolioView />
        </main>
      )}

      <AssetSearchModal />
      <AssetDetailModal />
    </div>
  );
}
