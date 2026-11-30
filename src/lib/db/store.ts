import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  DEFAULT_COMMODITY_IDS,
  DEFAULT_GRID_CARD_IDS,
  DEFAULT_WATCHLIST_IDS,
} from "@/lib/catalog/default-assets";
import type {
  ActiveNavTab,
  LocaleCode,
  MarketFilter,
  PublicUser,
  SortOption,
  ThemeMode,
  UiScale,
  UserPreferencesState,
  WidgetVisibility,
} from "@/types/market";

export interface StoredUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: number;
  preferences: UserPreferencesState;
}

interface DatabaseSchema {
  version: 1;
  users: Record<string, StoredUserRecord>;
}

const DB_FILE_PATH = path.resolve(
  process.cwd(),
  process.env.ZEN_DB_PATH || "./data/zen-store.json"
);

let memoryStore: DatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export const DEFAULT_WIDGET_VISIBILITY: WidgetVisibility = {
  pulse: true,
  watchlist: true,
  trending: true,
  commodities: true,
  news: true,
};

export function createDefaultPreferences(): UserPreferencesState {
  return {
    theme: "dark",
    locale: "en",
    uiScale: "100",
    showSparklines: true,
    widgets: { ...DEFAULT_WIDGET_VISIBILITY },
    activeNavTab: "dashboard",
    activeMarketFilter: "ALL",
    sortOption: "custom",
    gridColumns: 5,
    displayCurrency: "USD",
    cardOrder: [...DEFAULT_GRID_CARD_IDS],
    hiddenCardIds: [],
    watchlistIds: [...DEFAULT_WATCHLIST_IDS],
    commodityIds: [...DEFAULT_COMMODITY_IDS],
    portfolio: [],
    priceAlerts: [],
    readNotificationIds: [],
    dismissedNotificationIds: [],
    updatedAt: Date.now(),
  };
}

function isValidMarketFilter(v: unknown): v is MarketFilter {
  return (
    v === "ALL" ||
    v === "CRYPTO" ||
    v === "NASDAQ" ||
    v === "SP500" ||
    v === "BIST" ||
    v === "INDICES" ||
    v === "FX" ||
    v === "COMMODITY"
  );
}

function isValidNavTab(v: unknown): v is ActiveNavTab {
  return v === "dashboard" || v === "radar" || v === "portfolio";
}

function isValidSortOption(v: unknown): v is SortOption {
  return (
    v === "mcap_desc" ||
    v === "custom" ||
    v === "change_desc" ||
    v === "change_asc" ||
    v === "volume_desc"
  );
}

function isValidTheme(v: unknown): v is ThemeMode {
  return v === "dark" || v === "light";
}

function isValidLocale(v: unknown): v is LocaleCode {
  return v === "en" || v === "tr";
}

function isValidScale(v: unknown): v is UiScale {
  return v === "100" || v === "110" || v === "115";
}

export function mergeCatalogOrder(
  storedOrder: readonly string[],
  hiddenIds: readonly string[]
): string[] {
  const hidden = new Set(hiddenIds);
  const cleaned = storedOrder.filter((id) => !hidden.has(id));
  const seen = new Set(cleaned);
  const result = [...cleaned];

  for (const id of DEFAULT_GRID_CARD_IDS) {
    if (!seen.has(id) && !hidden.has(id)) {
      result.push(id);
      seen.add(id);
    }
  }
  return result;
}

async function ensureLoaded(): Promise<DatabaseSchema> {
  if (memoryStore) return memoryStore;
  try {
    const raw = await fs.readFile(DB_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (parsed && typeof parsed === "object" && parsed.users) {
      memoryStore = parsed;
      return memoryStore;
    }
  } catch {
    // Initialize fresh database
  }
  memoryStore = { version: 1, users: {} };
  return memoryStore;
}

async function persistAtomically(data: DatabaseSchema): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    const dir = path.dirname(DB_FILE_PATH);
    await fs.mkdir(dir, { recursive: true });
    const tempPath = `${DB_FILE_PATH}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tempPath, DB_FILE_PATH);
  });
  return writeQueue;
}

export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export function computeInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || "FD";
}

export function toPublicUser(record: StoredUserRecord): PublicUser {
  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    initials: computeInitials(record.displayName || record.email),
    createdAt: record.createdAt,
  };
}

export async function findUserByEmail(
  email: string
): Promise<StoredUserRecord | null> {
  const db = await ensureLoaded();
  return db.users[email.trim().toLowerCase()] ?? null;
}

export async function findUserById(
  userId: string
): Promise<StoredUserRecord | null> {
  const db = await ensureLoaded();
  for (const record of Object.values(db.users)) {
    if (record.id === userId) return record;
  }
  return null;
}

export async function createUserAccount(params: {
  email: string;
  password: string;
  displayName?: string;
  guestPreferences?: Partial<UserPreferencesState>;
}): Promise<StoredUserRecord> {
  const db = await ensureLoaded();
  const key = params.email.trim().toLowerCase();
  if (db.users[key]) {
    throw new Error("An account with this email already exists.");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(params.password, salt);
  const basePrefs = createDefaultPreferences();
  const gp = params.guestPreferences;
  const hidden = gp?.hiddenCardIds ?? [];

  const mergedPrefs: UserPreferencesState = {
    theme: isValidTheme(gp?.theme) ? gp.theme : basePrefs.theme,
    locale: isValidLocale(gp?.locale) ? gp.locale : basePrefs.locale,
    uiScale: isValidScale(gp?.uiScale) ? gp.uiScale : basePrefs.uiScale,
    showSparklines:
      typeof gp?.showSparklines === "boolean"
        ? gp.showSparklines
        : basePrefs.showSparklines,
    widgets: {
      ...DEFAULT_WIDGET_VISIBILITY,
      ...(gp?.widgets ?? {}),
    },
    activeNavTab: isValidNavTab(gp?.activeNavTab)
      ? gp.activeNavTab
      : basePrefs.activeNavTab,
    activeMarketFilter: isValidMarketFilter(gp?.activeMarketFilter)
      ? gp.activeMarketFilter
      : basePrefs.activeMarketFilter,
    sortOption: isValidSortOption(gp?.sortOption)
      ? gp.sortOption
      : basePrefs.sortOption,
    gridColumns: gp?.gridColumns ?? basePrefs.gridColumns,
    displayCurrency: gp?.displayCurrency ?? basePrefs.displayCurrency,
    cardOrder:
      gp?.cardOrder && gp.cardOrder.length > 0
        ? mergeCatalogOrder(gp.cardOrder, hidden)
        : basePrefs.cardOrder,
    hiddenCardIds: hidden,
    watchlistIds:
      gp?.watchlistIds && gp.watchlistIds.length > 0
        ? gp.watchlistIds
        : basePrefs.watchlistIds,
    commodityIds:
      gp?.commodityIds && gp.commodityIds.length > 0
        ? gp.commodityIds
        : basePrefs.commodityIds,
    portfolio: gp?.portfolio ?? basePrefs.portfolio,
    priceAlerts: Array.isArray(gp?.priceAlerts)
      ? gp.priceAlerts.slice(0, 60)
      : basePrefs.priceAlerts,
    readNotificationIds:
      gp?.readNotificationIds ?? basePrefs.readNotificationIds,
    dismissedNotificationIds: Array.isArray(gp?.dismissedNotificationIds)
      ? gp.dismissedNotificationIds.slice(-400)
      : basePrefs.dismissedNotificationIds,
    updatedAt: Date.now(),
  };

  const displayName =
    params.displayName?.trim() || key.split("@")[0] || "Trader";

  const record: StoredUserRecord = {
    id: crypto.randomUUID(),
    email: key,
    displayName,
    passwordHash,
    salt,
    createdAt: Date.now(),
    preferences: mergedPrefs,
  };

  db.users[key] = record;
  await persistAtomically(db);
  return record;
}

export async function updateUserPreferences(
  userId: string,
  patch: Partial<UserPreferencesState>
): Promise<UserPreferencesState | null> {
  const db = await ensureLoaded();
  let target: StoredUserRecord | null = null;
  for (const user of Object.values(db.users)) {
    if (user.id === userId) {
      target = user;
      break;
    }
  }
  if (!target) return null;

  const current = target.preferences;
  const validCols =
    patch.gridColumns === 3 ||
    patch.gridColumns === 4 ||
    patch.gridColumns === 5 ||
    patch.gridColumns === 6
      ? patch.gridColumns
      : current.gridColumns;

  const updated: UserPreferencesState = {
    theme: isValidTheme(patch.theme) ? patch.theme : current.theme ?? "dark",
    locale: isValidLocale(patch.locale) ? patch.locale : current.locale ?? "en",
    uiScale: isValidScale(patch.uiScale)
      ? patch.uiScale
      : current.uiScale ?? "110",
    showSparklines:
      typeof patch.showSparklines === "boolean"
        ? patch.showSparklines
        : current.showSparklines ?? true,
    widgets: {
      ...DEFAULT_WIDGET_VISIBILITY,
      ...(current.widgets ?? {}),
      ...(patch.widgets ?? {}),
    },
    activeNavTab: isValidNavTab(patch.activeNavTab)
      ? patch.activeNavTab
      : current.activeNavTab ?? "dashboard",
    activeMarketFilter: isValidMarketFilter(patch.activeMarketFilter)
      ? patch.activeMarketFilter
      : current.activeMarketFilter ?? "ALL",
    sortOption: isValidSortOption(patch.sortOption)
      ? patch.sortOption
      : current.sortOption ?? "custom",
    gridColumns: validCols,
    displayCurrency:
      patch.displayCurrency === "TRY" || patch.displayCurrency === "USD"
        ? patch.displayCurrency
        : current.displayCurrency,
    cardOrder: Array.isArray(patch.cardOrder)
      ? patch.cardOrder.slice(0, 220)
      : current.cardOrder,
    hiddenCardIds: Array.isArray(patch.hiddenCardIds)
      ? patch.hiddenCardIds.slice(0, 220)
      : current.hiddenCardIds ?? [],
    watchlistIds: Array.isArray(patch.watchlistIds)
      ? patch.watchlistIds.slice(0, 120)
      : current.watchlistIds,
    commodityIds: Array.isArray(patch.commodityIds)
      ? patch.commodityIds.slice(0, 24)
      : current.commodityIds,
    portfolio: Array.isArray(patch.portfolio)
      ? patch.portfolio.slice(0, 200)
      : current.portfolio,
    priceAlerts: Array.isArray(patch.priceAlerts)
      ? patch.priceAlerts.slice(0, 60)
      : current.priceAlerts ?? [],
    readNotificationIds: Array.isArray(patch.readNotificationIds)
      ? patch.readNotificationIds.slice(-300)
      : current.readNotificationIds,
    dismissedNotificationIds: Array.isArray(patch.dismissedNotificationIds)
      ? patch.dismissedNotificationIds.slice(-400)
      : current.dismissedNotificationIds ?? [],
    updatedAt: Date.now(),
  };

  target.preferences = updated;
  await persistAtomically(db);
  return updated;
}
