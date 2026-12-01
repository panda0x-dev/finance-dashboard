"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  LogOut,
  SlidersHorizontal,
  RotateCcw,
  Sun,
  Moon,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Check,
  Download,
  Cloud,
  Sparkles,
} from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import type {
  GridColumnCount,
  PublicUser,
  UiScale,
  UserPreferencesState,
  WidgetVisibility,
} from "@/types/market";

type DrawerTab = "workspace" | "account";

export function ProfileControl() {
  const {
    t,
    user,
    preferences,
    userDrawerOpen,
    setUserDrawerOpen,
    setTheme,
    setLocale,
    setUiScale,
    setGridColumns,
    setDisplayCurrency,
    setShowSparklines,
    toggleWidgetVisibility,
    resetBoardDefaults,
    applyAuthenticatedSession,
    signOut,
  } = useTerminal();

  const [mounted, setMounted] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("workspace");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTr = preferences.locale === "tr";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!userDrawerOpen) {
      setConfirmReset(false);
      return;
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserDrawerOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onEsc);
    };
  }, [userDrawerOpen, setUserDrawerOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          displayName: mode === "register" ? displayName.trim() : undefined,
          guestPreferences: preferences,
        }),
      });

      const data = (await res.json()) as {
        user?: PublicUser;
        preferences?: UserPreferencesState;
        error?: string;
      };

      if (!res.ok || !data.user || !data.preferences) {
        setError(
          data.error ||
            (isTr ? "Kimlik doğrulama başarısız oldu." : "Authentication failed.")
        );
        return;
      }

      applyAuthenticatedSession(data.user, data.preferences);
      setEmail("");
      setPassword("");
      setDisplayName("");
    } catch {
      setError(
        isTr
          ? "Bağlantı hatası. Lütfen tekrar deneyin."
          : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportBackup = () => {
    try {
      const payload = {
        app: "finance-dashboard",
        version: "2.0-beta",
        exportedAt: new Date().toISOString(),
        preferences,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finance-dashboard-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore
    }
  };

  const widgetItems: readonly {
    key: keyof WidgetVisibility;
    label: string;
    railEn: string;
    railTr: string;
  }[] = [
    { key: "pulse", label: t.globalPulse, railEn: "LEFT", railTr: "SOL" },
    { key: "watchlist", label: t.watchlist, railEn: "LEFT", railTr: "SOL" },
    { key: "trending", label: t.trending, railEn: "RIGHT", railTr: "SAĞ" },
    { key: "commodities", label: t.metalsWidget, railEn: "RIGHT", railTr: "SAĞ" },
    { key: "news", label: t.newsWidget, railEn: "RIGHT", railTr: "SAĞ" },
  ];

  return (
    <>
      {/* Trigger Pill in Top Header */}
      <button
        type="button"
        onClick={() => setUserDrawerOpen(true)}
        aria-label={t.account}
        title={user ? `${user.displayName} (${user.email})` : t.account}
        className="zen-btn-subtle inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors"
      >
        {user ? (
          <>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-indigo)] text-[10px] font-bold text-white">
              {user.initials}
            </span>
            <span className="hidden max-w-[96px] truncate sm:inline">
              {user.displayName}
            </span>
          </>
        ) : (
          <>
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span className="hidden sm:inline">{t.account}</span>
          </>
        )}
      </button>

      {mounted &&
        userDrawerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex justify-end">
            {/* Backdrop */}
            <div
              onClick={() => setUserDrawerOpen(false)}
              aria-hidden="true"
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            />

            {/* Slide-Over Command Drawer */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.account}
              style={{
                background: "var(--bg-modal)",
                borderColor: "var(--border-rail)",
              }}
              className="animate-drawer-in relative z-10 flex h-full w-full max-w-[408px] flex-col border-l shadow-2xl"
            >
              {/* Top Bar + Segmented Navigation */}
              <div
                style={{ borderColor: "var(--border-subtle)" }}
                className="border-b px-5 pb-3.5 pt-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/logo.png"
                      alt=""
                      width={24}
                      height={24}
                      className="h-6 w-6 rounded-md object-cover"
                    />
                    <div className="leading-none">
                      <h2 className="text-sm font-semibold lowercase text-[var(--text-primary)]">
                        {t.brandName}
                      </h2>
                      <span className="num text-[9.5px] tracking-widest text-[var(--text-muted)]">
                        {isTr ? "kontrol paneli · beta v2" : "control center · beta v2"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setUserDrawerOpen(false)}
                    aria-label="Close settings"
                    className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 2-Tab Segmented Switcher */}
                <div className="zen-rail-inner mt-3.5 grid grid-cols-2 gap-1 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setDrawerTab("workspace")}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                      drawerTab === "workspace"
                        ? "zen-pill-active shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>{isTr ? "Görünüm & Panel" : "Workspace"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawerTab("account")}
                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                      drawerTab === "account"
                        ? "zen-pill-active shadow-xs"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>{isTr ? "Hesap & Bulut" : "Account & Sync"}</span>
                    {user && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {drawerTab === "workspace" ? (
                  <div className="space-y-4">
                    {/* Subtle Cloud Banner at Top of Workspace */}
                    <button
                      type="button"
                      onClick={() => setDrawerTab("account")}
                      className="zen-rail-inner flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-btn-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            user
                              ? "bg-[var(--accent-indigo)] text-white"
                              : "bg-[var(--bg-btn-subtle)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {user ? user.initials : <Cloud className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {user
                              ? user.displayName
                              : isTr
                                ? "Bulut Senkronizasyonu"
                                : "Cloud Profile Sync"}
                          </div>
                          <div className="truncate text-[10.5px] text-[var(--text-secondary)]">
                            {user
                              ? user.email
                              : isTr
                                ? "Portföy ve dizilimi cihazlar arası eşitle →"
                                : "Sync watchlist & portfolio across devices →"}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          user
                            ? "bg-[#22c55e]/15 text-[var(--color-up)]"
                            : "zen-btn-subtle"
                        }`}
                      >
                        {user
                          ? isTr
                            ? "Aktif"
                            : "Synced"
                          : t.signIn}
                      </span>
                    </button>

                    {/* 1. Visual Theme Cards */}
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {t.settingsTheme}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {/* Dark Preview Card */}
                        <button
                          type="button"
                          onClick={() => setTheme("dark")}
                          className={`group relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition-all ${
                            preferences.theme === "dark"
                              ? "border-[var(--accent-indigo)] ring-1 ring-[var(--accent-indigo)]"
                              : "border-[var(--border-subtle)] hover:border-[var(--text-muted)]"
                          }`}
                          style={{ background: "var(--bg-rail-inner)" }}
                        >
                          <div className="flex h-12 w-full gap-1.5 rounded-lg border border-white/10 bg-[#222222] p-1.5">
                            <div className="h-full w-4 rounded bg-[#161514]" />
                            <div className="grid flex-1 grid-cols-2 gap-1">
                              <div className="rounded bg-[#333333]" />
                              <div className="rounded bg-[#333333]" />
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                              <Moon className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                              {t.themeDark}
                            </span>
                            {preferences.theme === "dark" && (
                              <Check className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                            )}
                          </div>
                        </button>

                        {/* Light Preview Card */}
                        <button
                          type="button"
                          onClick={() => setTheme("light")}
                          className={`group relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition-all ${
                            preferences.theme === "light"
                              ? "border-[var(--accent-indigo)] ring-1 ring-[var(--accent-indigo)]"
                              : "border-[var(--border-subtle)] hover:border-[var(--text-muted)]"
                          }`}
                          style={{ background: "var(--bg-rail-inner)" }}
                        >
                          <div className="flex h-12 w-full gap-1.5 rounded-lg border border-[#e4d7cc] bg-[#ffffff] p-1.5">
                            <div className="h-full w-4 rounded border border-[#ebe4d8] bg-[#faf8f5]" />
                            <div className="grid flex-1 grid-cols-2 gap-1">
                              <div className="rounded border border-[#eee6db] bg-[#faf8f5]" />
                              <div className="rounded border border-[#eee6db] bg-[#faf8f5]" />
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                              <Sun className="h-3.5 w-3.5 text-[#f59e0b]" />
                              {t.themeLight}
                            </span>
                            {preferences.theme === "light" && (
                              <Check className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                            )}
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* 2. Language & Currency Group */}
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {isTr ? "Dil ve Para Birimi" : "Language & Currency"}
                      </div>
                      <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl px-3.5">
                        {/* Language */}
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {t.settingsLanguage}
                          </span>
                          <div
                            style={{ background: "var(--bg-page)" }}
                            className="grid grid-cols-2 gap-0.5 rounded-lg p-0.5"
                          >
                            {(
                              [
                                ["en", "English"],
                                ["tr", "Türkçe"],
                              ] as const
                            ).map(([code, label]) => (
                              <button
                                key={code}
                                type="button"
                                onClick={() => setLocale(code)}
                                className={`h-6.5 rounded-md px-2.5 text-[11.5px] font-medium transition-colors ${
                                  preferences.locale === code
                                    ? "zen-pill-active shadow-xs"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Portfolio Valuation Currency */}
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <div>
                            <div className="text-xs font-medium text-[var(--text-primary)]">
                              {t.settingsCurrency}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-secondary)]">
                              {isTr
                                ? "Yalnızca portföy toplamı · piyasalar yerel kurda"
                                : "Portfolio totals only · markets use native prices"}
                            </div>
                          </div>
                          <div
                            style={{ background: "var(--bg-page)" }}
                            className="grid shrink-0 grid-cols-2 gap-0.5 rounded-lg p-0.5"
                          >
                            {(["USD", "TRY"] as const).map((cur) => (
                              <button
                                key={cur}
                                type="button"
                                onClick={() => setDisplayCurrency(cur)}
                                className={`num h-6.5 rounded-md px-2.5 text-[11.5px] font-semibold transition-colors ${
                                  preferences.displayCurrency === cur
                                    ? "zen-pill-active shadow-xs"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                }`}
                              >
                                {cur === "USD" ? "$ USD" : "₺ TRY"}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Grid Density, Scale & Sparklines */}
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {isTr ? "Izgara ve Yoğunluk" : "Grid & Density"}
                      </div>
                      <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl px-3.5">
                        {/* Columns */}
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {t.columnsLabel}
                          </span>
                          <div
                            style={{ background: "var(--bg-page)" }}
                            className="grid grid-cols-4 gap-0.5 rounded-lg p-0.5"
                          >
                            {([3, 4, 5, 6] as readonly GridColumnCount[]).map(
                              (col) => (
                                <button
                                  key={col}
                                  type="button"
                                  onClick={() => setGridColumns(col)}
                                  className={`num h-6.5 w-7 rounded-md text-[11.5px] font-semibold transition-colors ${
                                    preferences.gridColumns === col
                                      ? "zen-pill-active shadow-xs"
                                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  {col}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {/* Scale */}
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-xs font-medium text-[var(--text-primary)]">
                            {t.settingsScale}
                          </span>
                          <div
                            style={{ background: "var(--bg-page)" }}
                            className="grid grid-cols-3 gap-0.5 rounded-lg p-0.5"
                          >
                            {(["100", "110", "115"] as readonly UiScale[]).map(
                              (sc) => (
                                <button
                                  key={sc}
                                  type="button"
                                  onClick={() => setUiScale(sc)}
                                  className={`num h-6.5 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                                    preferences.uiScale === sc
                                      ? "zen-pill-active shadow-xs"
                                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  {sc}%
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {/* Sparklines Toggle */}
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <div>
                            <div className="text-xs font-medium text-[var(--text-primary)]">
                              {t.settingsSparklines}
                            </div>
                            <div className="text-[10.5px] text-[var(--text-secondary)]">
                              {isTr
                                ? "Kart arkası yumuşak trend çizgileri"
                                : "Smooth background spline curves"}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={preferences.showSparklines}
                            onClick={() =>
                              setShowSparklines(!preferences.showSparklines)
                            }
                            className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors ${
                              preferences.showSparklines
                                ? "bg-[var(--color-up)]"
                                : "bg-[var(--text-muted)]/35"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                                preferences.showSparklines
                                  ? "translate-x-5"
                                  : "translate-x-1"
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 4. Sidebar Modules (Interactive Eye Toggles + Rail Tags) */}
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        {t.settingsWidgets}
                      </div>
                      <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl p-1">
                        {widgetItems.map((w) => {
                          const on = preferences.widgets[w.key];
                          return (
                            <button
                              key={w.key}
                              type="button"
                              onClick={() => toggleWidgetVisibility(w.key)}
                              aria-pressed={on}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-btn-hover)]"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    on
                                      ? "bg-[var(--color-up)]"
                                      : "bg-[var(--text-muted)]/50"
                                  }`}
                                />
                                <span
                                  className={`text-xs font-medium ${
                                    on
                                      ? "text-[var(--text-primary)]"
                                      : "text-[var(--text-secondary)]"
                                  }`}
                                >
                                  {w.label}
                                </span>
                                <span className="num rounded bg-[var(--bg-page)]/65 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--text-muted)]">
                                  {isTr ? w.railTr : w.railEn}
                                </span>
                              </div>

                              {on ? (
                                <Eye className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 5. Backup & Safe Reset */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="zen-btn-subtle inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{isTr ? "Yedek İndir" : "Export JSON"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmReset) {
                            setConfirmReset(true);
                            return;
                          }
                          resetBoardDefaults();
                          setConfirmReset(false);
                        }}
                        className={`inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
                          confirmReset
                            ? "border-[var(--color-down)] bg-[#ef4444]/15 text-[var(--color-down)]"
                            : "zen-btn-subtle"
                        }`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>
                          {confirmReset
                            ? isTr
                              ? "Onayla: Sıfırla"
                              : "Confirm Reset"
                            : isTr
                              ? "Dizilimi Sıfırla"
                              : "Reset Board"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* TAB 2: DEDICATED ACCOUNT & CLOUD SYNC VIEW */
                  <div className="space-y-4">
                    {user ? (
                      <>
                        {/* Signed-In Hero Card */}
                        <div className="zen-rail-inner rounded-2xl p-4">
                          <div className="flex items-center gap-3.5">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-indigo)] text-sm font-bold text-white shadow-sm">
                              {user.initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                                  {user.displayName}
                                </h3>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#22c55e]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-up)]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                                  {isTr ? "Senkron" : "Synced"}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                                {user.email}
                              </p>
                            </div>
                          </div>

                          {/* Synced State Telemetry */}
                          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3 text-center">
                            <div>
                              <div className="num text-sm font-bold text-[var(--text-primary)]">
                                {preferences.cardOrder.length}
                              </div>
                              <div className="text-[10px] text-[var(--text-secondary)]">
                                {isTr ? "Pano Kartı" : "Board Cards"}
                              </div>
                            </div>
                            <div>
                              <div className="num text-sm font-bold text-[var(--text-primary)]">
                                {preferences.watchlistIds.length}
                              </div>
                              <div className="text-[10px] text-[var(--text-secondary)]">
                                {t.watchlist}
                              </div>
                            </div>
                            <div>
                              <div className="num text-sm font-bold text-[var(--text-primary)]">
                                {preferences.portfolio.length}
                              </div>
                              <div className="text-[10px] text-[var(--text-secondary)]">
                                {t.navPortfolio}
                              </div>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            await signOut();
                          }}
                          className="flex h-9.5 w-full items-center justify-center gap-2 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 text-xs font-semibold text-[var(--color-down)] transition-colors hover:bg-[#ef4444]/20"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{t.signOut}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Guest Cloud Sync Hero */}
                        <div className="zen-rail-inner rounded-2xl p-4 text-center">
                          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-indigo)]/15 text-[var(--accent-indigo)]">
                            <Sparkles className="h-5 w-5" />
                          </div>
                          <h3 className="mt-2.5 text-sm font-bold text-[var(--text-primary)]">
                            {t.cloudSyncTitle}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {t.cloudSyncSubtitle}
                          </p>

                          {/* Local Items Ready to Merge */}
                          <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-page)]/65 p-2 text-center">
                            <div>
                              <div className="num text-xs font-bold text-[var(--text-primary)]">
                                {preferences.watchlistIds.length}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)]">
                                {t.watchlist}
                              </div>
                            </div>
                            <div>
                              <div className="num text-xs font-bold text-[var(--text-primary)]">
                                {preferences.portfolio.length}
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)]">
                                {t.navPortfolio}
                              </div>
                            </div>
                            <div>
                              <div className="num text-xs font-bold text-[var(--text-primary)]">
                                {preferences.gridColumns}x
                              </div>
                              <div className="text-[10px] text-[var(--text-muted)]">
                                {t.columnsLabel}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Sign In / Register Switch */}
                        <div className="zen-rail-inner grid grid-cols-2 gap-1 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMode("login");
                              setError(null);
                            }}
                            className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                              mode === "login"
                                ? "zen-pill-active shadow-xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {t.signIn}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMode("register");
                              setError(null);
                            }}
                            className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                              mode === "register"
                                ? "zen-pill-active shadow-xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {t.createAccount}
                          </button>
                        </div>

                        {/* Clean Auth Form */}
                        <form onSubmit={handleSubmit} className="space-y-3">
                          {mode === "register" && (
                            <div
                              style={{
                                background: "var(--bg-input)",
                                borderColor: "var(--border-input)",
                              }}
                              className="flex h-10 items-center gap-2.5 rounded-xl border px-3"
                            >
                              <User className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                              <input
                                type="text"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder={t.displayNamePlaceholder}
                                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                              />
                            </div>
                          )}

                          <div
                            style={{
                              background: "var(--bg-input)",
                              borderColor: "var(--border-input)",
                            }}
                            className="flex h-10 items-center gap-2.5 rounded-xl border px-3"
                          >
                            <Mail className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                            <input
                              type="email"
                              required
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="name@domain.com"
                              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                            />
                          </div>

                          <div
                            style={{
                              background: "var(--bg-input)",
                              borderColor: "var(--border-input)",
                            }}
                            className="flex h-10 items-center gap-2.5 rounded-xl border px-3"
                          >
                            <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                            <input
                              type={showPassword ? "text" : "password"}
                              required
                              minLength={6}
                              autoComplete={
                                mode === "register"
                                  ? "new-password"
                                  : "current-password"
                              }
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={t.passwordPlaceholder}
                              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label="Toggle password visibility"
                              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              {showPassword ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>

                          {error && (
                            <div className="rounded-lg bg-[#ef4444]/12 px-3 py-2 text-[11.5px] font-medium text-[var(--color-down)]">
                              {error}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={submitting}
                            className="h-10 w-full rounded-xl bg-[var(--accent-indigo)] text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            {submitting
                              ? "..."
                              : mode === "login"
                                ? t.signIn
                                : t.createAccount}
                          </button>
                        </form>

                        <p className="text-center text-[11px] text-[var(--text-muted)]">
                          {isTr
                            ? "Giriş yaptığınızda mevcut yerel ayarlarınız hesabınıza otomatik aktarılır."
                            : "Signing in automatically merges your current board, watchlist & portfolio."}
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
