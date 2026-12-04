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
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import type {
  GridColumnCount,
  PublicUser,
  UiScale,
  UserPreferencesState,
  WidgetVisibility,
} from "@/types/market";

type DrawerTab = "appearance" | "panel" | "account";

function ToggleSwitch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[var(--accent-indigo)]" : "bg-[var(--text-muted)]/35"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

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
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("appearance");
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
      setError(null);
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
            (isTr ? "İşlem tamamlanamadı." : "Authentication failed.")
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
          ? "Bağlantı hatası. Tekrar deneyin."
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
  }[] = [
    { key: "pulse", label: t.globalPulse },
    { key: "watchlist", label: t.watchlist },
    { key: "trending", label: t.trending },
    { key: "commodities", label: t.metalsWidget },
    { key: "news", label: t.newsWidget },
  ];

  const tabs: readonly { id: DrawerTab; label: string }[] = [
    { id: "appearance", label: isTr ? "Görünüm" : "Appearance" },
    { id: "panel", label: isTr ? "Panel" : "Panel" },
    { id: "account", label: isTr ? "Hesap" : "Account" },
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
              className="absolute inset-0 bg-black/45 backdrop-blur-xs"
            />

            {/* Minimal Slide-Over Drawer */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.account}
              style={{
                background: "var(--bg-modal)",
                borderColor: "var(--border-rail)",
              }}
              className="animate-drawer-in relative z-10 flex h-full w-full max-w-[376px] flex-col border-l shadow-2xl"
            >
              {/* Clean Header + 3-Tab Switcher */}
              <div
                style={{ borderColor: "var(--border-subtle)" }}
                className="border-b px-5 pb-3.5 pt-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {t.account}
                  </h2>

                  <button
                    type="button"
                    onClick={() => setUserDrawerOpen(false)}
                    aria-label={isTr ? "Kapat" : "Close"}
                    className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-btn-hover)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 3-Tab Clear Separation: Görünüm / Panel / Hesap */}
                <div
                  role="tablist"
                  className="zen-rail-inner mt-3 grid grid-cols-3 gap-1 rounded-xl p-1"
                >
                  {tabs.map((tab) => {
                    const active = drawerTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setDrawerTab(tab.id)}
                        className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-all ${
                          active
                            ? "zen-pill-active font-semibold shadow-xs"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.id === "account" && user && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-5 py-5">
                {/* TAB 1: GÖRÜNÜM (APPEARANCE) */}
                {drawerTab === "appearance" && (
                  <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl px-4">
                    {/* Theme */}
                    <div className="flex items-center justify-between gap-3 py-3">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {t.settingsTheme}
                      </span>
                      <div
                        style={{ background: "var(--bg-page)" }}
                        className="grid grid-cols-2 gap-0.5 rounded-lg p-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => setTheme("dark")}
                          className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                            preferences.theme === "dark"
                              ? "zen-pill-active shadow-xs"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Moon className="h-3.5 w-3.5" />
                          <span>{t.themeDark}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTheme("light")}
                          className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                            preferences.theme === "light"
                              ? "zen-pill-active shadow-xs"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Sun className="h-3.5 w-3.5" />
                          <span>{t.themeLight}</span>
                        </button>
                      </div>
                    </div>

                    {/* Language */}
                    <div className="flex items-center justify-between gap-3 py-3">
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
                            className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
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

                    {/* UI Scale */}
                    <div className="flex items-center justify-between gap-3 py-3">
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
                              className={`num h-7 rounded-md px-2 text-xs font-medium transition-colors ${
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

                    {/* Sparklines */}
                    <div className="flex items-center justify-between gap-3 py-3">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {t.settingsSparklines}
                      </span>
                      <ToggleSwitch
                        checked={preferences.showSparklines}
                        onChange={() =>
                          setShowSparklines(!preferences.showSparklines)
                        }
                        ariaLabel={t.settingsSparklines}
                      />
                    </div>
                  </div>
                )}

                {/* TAB 2: PANEL (LAYOUT & WIDGETS) */}
                {drawerTab === "panel" && (
                  <div className="space-y-5">
                    {/* Layout & Currency */}
                    <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl px-4">
                      {/* Grid Columns */}
                      <div className="flex items-center justify-between gap-3 py-3">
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
                                className={`num h-7 w-7.5 rounded-md text-xs font-medium transition-colors ${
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

                      {/* Portfolio Currency */}
                      <div className="flex items-center justify-between gap-3 py-3">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {t.settingsCurrency}
                        </span>
                        <div
                          style={{ background: "var(--bg-page)" }}
                          className="grid grid-cols-2 gap-0.5 rounded-lg p-0.5"
                        >
                          {(["USD", "TRY"] as const).map((cur) => (
                            <button
                              key={cur}
                              type="button"
                              onClick={() => setDisplayCurrency(cur)}
                              className={`num h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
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

                    {/* Sidebar Widgets */}
                    <div>
                      <div className="mb-2 px-1 text-[11px] font-medium text-[var(--text-secondary)]">
                        {t.settingsWidgets}
                      </div>
                      <div className="zen-rail-inner divide-y divide-[var(--border-subtle)] rounded-xl px-4">
                        {widgetItems.map((w) => {
                          const on = preferences.widgets[w.key];
                          return (
                            <div
                              key={w.key}
                              className="flex items-center justify-between gap-3 py-2.5"
                            >
                              <span
                                className={`text-xs font-medium ${
                                  on
                                    ? "text-[var(--text-primary)]"
                                    : "text-[var(--text-secondary)]"
                                }`}
                              >
                                {w.label}
                              </span>
                              <ToggleSwitch
                                checked={on}
                                onChange={() => toggleWidgetVisibility(w.key)}
                                ariaLabel={w.label}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Backup & Reset */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="zen-btn-subtle inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{isTr ? "Yedekle" : "Export"}</span>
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
                        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors ${
                          confirmReset
                            ? "border-[var(--color-down)] bg-[#ef4444]/15 text-[var(--color-down)]"
                            : "zen-btn-subtle"
                        }`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>
                          {confirmReset
                            ? isTr
                              ? "Onayla"
                              : "Confirm"
                            : isTr
                              ? "Sıfırla"
                              : "Reset"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 3: HESAP (ACCOUNT — SIMPLE LOGIN / REGISTER / PROFILE) */}
                {drawerTab === "account" && (
                  <div className="space-y-4">
                    {user ? (
                      <>
                        {/* Signed-In Minimal Card */}
                        <div className="zen-rail-inner flex items-center gap-3.5 rounded-xl p-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-indigo)] text-sm font-bold text-white">
                            {user.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {user.displayName}
                            </div>
                            <div className="truncate text-xs text-[var(--text-secondary)]">
                              {user.email}
                            </div>
                            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-up)]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-up)]" />
                              <span>
                                {isTr ? "Bulut senkronizasyonu aktif" : "Cloud sync active"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            await signOut();
                          }}
                          className="flex h-9.5 w-full items-center justify-center gap-2 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/10 text-xs font-medium text-[var(--color-down)] transition-colors hover:bg-[#ef4444]/15"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{t.signOut}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Login / Register Mode Switch */}
                        <div className="zen-rail-inner grid grid-cols-2 gap-1 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => {
                              setMode("login");
                              setError(null);
                            }}
                            className={`h-8 rounded-lg text-xs font-medium transition-colors ${
                              mode === "login"
                                ? "zen-pill-active font-semibold shadow-xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {isTr ? "Giriş Yap" : t.signIn}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMode("register");
                              setError(null);
                            }}
                            className={`h-8 rounded-lg text-xs font-medium transition-colors ${
                              mode === "register"
                                ? "zen-pill-active font-semibold shadow-xs"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            {isTr ? "Kayıt Ol" : "Register"}
                          </button>
                        </div>

                        <p className="px-0.5 text-xs text-[var(--text-secondary)]">
                          {mode === "login"
                            ? isTr
                              ? "Ayarlarını ve portföyünü cihazlar arası eşitlemek için giriş yap."
                              : "Sign in to sync your layout and portfolio across devices."
                            : isTr
                              ? "Yeni hesap oluştur; mevcut düzenin otomatik aktarılır."
                              : "Create an account to save your current layout automatically."}
                        </p>

                        {/* Simple Auth Form */}
                        <form onSubmit={handleSubmit} className="space-y-3">
                          {mode === "register" && (
                            <div className="space-y-1">
                              <label
                                htmlFor="auth-display-name"
                                className="block text-[11px] font-medium text-[var(--text-secondary)]"
                              >
                                {t.displayNamePlaceholder}
                              </label>
                              <input
                                id="auth-display-name"
                                type="text"
                                autoComplete="name"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder={t.displayNamePlaceholder}
                                style={{
                                  background: "var(--bg-input)",
                                  borderColor: "var(--border-input)",
                                }}
                                className="h-10 w-full rounded-xl border px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                              />
                            </div>
                          )}

                          <div className="space-y-1">
                            <label
                              htmlFor="auth-email"
                              className="block text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              {isTr ? "E-posta" : "Email"}
                            </label>
                            <input
                              id="auth-email"
                              type="email"
                              required
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="name@domain.com"
                              style={{
                                background: "var(--bg-input)",
                                borderColor: "var(--border-input)",
                              }}
                              className="h-10 w-full rounded-xl border px-3 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="auth-password"
                              className="block text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              {isTr ? "Şifre" : "Password"}
                            </label>
                            <div
                              style={{
                                background: "var(--bg-input)",
                                borderColor: "var(--border-input)",
                              }}
                              className="flex h-10 items-center rounded-xl border px-3 focus-within:border-[var(--accent-indigo)]"
                            >
                              <input
                                id="auth-password"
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
                                aria-label={
                                  showPassword
                                    ? isTr
                                      ? "Şifreyi gizle"
                                      : "Hide password"
                                    : isTr
                                      ? "Şifreyi göster"
                                      : "Show password"
                                }
                                className="ml-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                              >
                                {showPassword ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {error && (
                            <div className="rounded-lg bg-[#ef4444]/12 px-3 py-2 text-xs font-medium text-[var(--color-down)]">
                              {error}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={submitting}
                            className="mt-1 h-10 w-full rounded-xl bg-[var(--accent-indigo)] text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            {submitting
                              ? "..."
                              : mode === "login"
                                ? isTr
                                  ? "Giriş Yap"
                                  : t.signIn
                                : t.createAccount}
                          </button>
                        </form>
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
