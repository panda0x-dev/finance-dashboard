import type {
  AutonomousNotification,
  LocaleCode,
  MarketFilter,
  MarketType,
} from "@/types/market";

export type SessionState = "open" | "pre" | "closed";

export interface MarketSessionInfo {
  readonly state: SessionState;
  readonly is24h: boolean;
  readonly countdownMinutes: number | null;
}

interface ZonedClock {
  weekday: number;
  minutesOfDay: number;
  dateKey: string;
}

function getZonedClock(now: Date, timeZone: string): ZonedClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const wkMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const weekday = wkMap[map.weekday ?? "Mon"] ?? 1;
  const hour = Number(map.hour ?? "0") % 24;
  const minute = Number(map.minute ?? "0");

  return {
    weekday,
    minutesOfDay: hour * 60 + minute,
    dateKey: `${map.year}-${map.month}-${map.day}`,
  };
}

function computeCountdownToNextWeekdayOpen(
  clock: ZonedClock,
  openMinutes: number
): number {
  const { weekday, minutesOfDay } = clock;
  if (weekday >= 1 && weekday <= 5 && minutesOfDay < openMinutes) {
    return openMinutes - minutesOfDay;
  }
  let daysAhead = 1;
  if (weekday === 5) daysAhead = 3;
  else if (weekday === 6) daysAhead = 2;
  else if (weekday === 0) daysAhead = 1;
  return daysAhead * 1440 - minutesOfDay + openMinutes;
}

export function getMarketSessionInfo(
  market: MarketType,
  providerSymbol = "",
  now = new Date()
): MarketSessionInfo {
  if (market === "CRYPTO") {
    return { state: "open", is24h: true, countdownMinutes: null };
  }

  const isBistAsset =
    market === "BIST" || providerSymbol.toUpperCase().endsWith(".IS");

  if (isBistAsset) {
    const ist = getZonedClock(now, "Europe/Istanbul");
    const open = 10 * 60;
    const close = 18 * 60;
    const isWeekday = ist.weekday >= 1 && ist.weekday <= 5;
    if (isWeekday && ist.minutesOfDay >= open && ist.minutesOfDay < close) {
      return {
        state: "open",
        is24h: false,
        countdownMinutes: close - ist.minutesOfDay,
      };
    }
    return {
      state: "closed",
      is24h: false,
      countdownMinutes: computeCountdownToNextWeekdayOpen(ist, open),
    };
  }

  if (market === "FX") {
    // Global Spot FX (Interbank OTC): Opens Sunday 17:00 ET -> Closes Friday 17:00 ET (24/5 continuous)
    const ny = getZonedClock(now, "America/New_York");
    const sunOpen = 17 * 60;
    const friClose = 17 * 60;
    const isWeekendClosed =
      ny.weekday === 6 ||
      (ny.weekday === 5 && ny.minutesOfDay >= friClose) ||
      (ny.weekday === 0 && ny.minutesOfDay < sunOpen);

    if (isWeekendClosed) {
      let minsToSunOpen = 0;
      if (ny.weekday === 5) {
        minsToSunOpen = 1440 - ny.minutesOfDay + 1440 + sunOpen;
      } else if (ny.weekday === 6) {
        minsToSunOpen = 1440 - ny.minutesOfDay + sunOpen;
      } else {
        minsToSunOpen = sunOpen - ny.minutesOfDay;
      }
      return {
        state: "closed",
        is24h: false,
        countdownMinutes: minsToSunOpen,
      };
    }
    const minsToFriClose =
      ny.weekday === 5 ? friClose - ny.minutesOfDay : null;
    return { state: "open", is24h: false, countdownMinutes: minsToFriClose };
  }

  if (market === "COMMODITY") {
    // CME Globex (Metals & Energy): Opens Sunday 18:00 ET -> Closes Friday 17:00 ET (23/5)
    // Includes daily 60-minute maintenance break Monday-Thursday 17:00 ET - 18:00 ET!
    const ny = getZonedClock(now, "America/New_York");
    const globexOpen = 18 * 60;
    const globexBreakStart = 17 * 60;

    const isWeekendClosed =
      ny.weekday === 6 ||
      (ny.weekday === 5 && ny.minutesOfDay >= globexBreakStart) ||
      (ny.weekday === 0 && ny.minutesOfDay < globexOpen);

    if (isWeekendClosed) {
      let minsToSunOpen = 0;
      if (ny.weekday === 5) {
        minsToSunOpen = 1440 - ny.minutesOfDay + 1440 + globexOpen;
      } else if (ny.weekday === 6) {
        minsToSunOpen = 1440 - ny.minutesOfDay + globexOpen;
      } else {
        minsToSunOpen = globexOpen - ny.minutesOfDay;
      }
      return {
        state: "closed",
        is24h: false,
        countdownMinutes: minsToSunOpen,
      };
    }

    // Daily Mon-Thu 17:00-18:00 ET CME Globex maintenance halt
    const isDailyMaintenance =
      ny.weekday >= 1 &&
      ny.weekday <= 4 &&
      ny.minutesOfDay >= globexBreakStart &&
      ny.minutesOfDay < globexOpen;

    if (isDailyMaintenance) {
      return {
        state: "closed",
        is24h: false,
        countdownMinutes: globexOpen - ny.minutesOfDay,
      };
    }

    const minsToBreak =
      ny.minutesOfDay < globexBreakStart
        ? globexBreakStart - ny.minutesOfDay
        : null;
    return { state: "open", is24h: false, countdownMinutes: minsToBreak };
  }

  // NASDAQ, SP500, US INDICES
  const ny = getZonedClock(now, "America/New_York");
  const isWeekday = ny.weekday >= 1 && ny.weekday <= 5;
  const open = 9 * 60 + 30;
  const close = 16 * 60;
  const pre = 4 * 60;

  if (isWeekday && ny.minutesOfDay >= open && ny.minutesOfDay < close) {
    return {
      state: "open",
      is24h: false,
      countdownMinutes: close - ny.minutesOfDay,
    };
  }
  if (isWeekday && ny.minutesOfDay >= pre && ny.minutesOfDay < open) {
    return {
      state: "pre",
      is24h: false,
      countdownMinutes: open - ny.minutesOfDay,
    };
  }
  return {
    state: "closed",
    is24h: false,
    countdownMinutes: computeCountdownToNextWeekdayOpen(ny, open),
  };
}

export function formatCountdownShort(
  mins: number | null,
  locale: LocaleCode
): string {
  if (mins === null || mins <= 0) return "";
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (locale === "tr") {
    if (d > 0) return `${d}g ${h}sa`;
    if (h > 0) return `${h}sa ${m}dk`;
    return `${m}dk`;
  }
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * Status dot for individual market tabs:
 * - ALL / INDICES: no dot (composite global tabs)
 * - CRYPTO: green dot (24/7 open)
 * - NASDAQ / SP500 / BIST / FX / COMMODITY: green when open, amber in pre-market, red when closed
 */
export function getTabSessionDot(
  tab: MarketFilter,
  now: Date
): "open" | "pre" | "closed" | null {
  if (tab === "ALL" || tab === "INDICES") return null;
  if (tab === "CRYPTO") return "open";
  return getMarketSessionInfo(tab, tab === "BIST" ? "XU100.IS" : "", now).state;
}

/**
 * Builds localized market session countdown summary for the footer below cards.
 */
export function getFooterSessionLine(
  filter: MarketFilter,
  now: Date,
  locale: LocaleCode
): string {
  const isTr = locale === "tr";

  const describe = (name: string, info: MarketSessionInfo): string => {
    const cd = formatCountdownShort(info.countdownMinutes, locale);
    if (info.state === "open") {
      return cd
        ? `${name} ${isTr ? "Açık · Kapanışa" : "Open · Closes in"} ${cd}`
        : `${name} ${isTr ? "Açık (24/5)" : "Open (24/5)"}`;
    }
    if (info.state === "pre") {
      return `${name} ${isTr ? "Seans Öncesi · Açılışa" : "Pre-Market · Opens in"} ${cd}`;
    }
    return `${name} ${isTr ? "Kapalı · Açılışa" : "Closed · Opens in"} ${cd}`;
  };

  if (filter === "CRYPTO") {
    return isTr ? "Kripto Piyasası 7/24 Açık" : "Crypto Market Open 24/7";
  }
  if (filter === "NASDAQ") {
    return describe("NASDAQ", getMarketSessionInfo("NASDAQ", "AAPL", now));
  }
  if (filter === "SP500") {
    return describe("NYSE / S&P 500", getMarketSessionInfo("SP500", "JPM", now));
  }
  if (filter === "BIST") {
    return describe("BIST", getMarketSessionInfo("BIST", "THYAO.IS", now));
  }
  if (filter === "FX") {
    const fxInfo = getMarketSessionInfo("FX", "EURUSD=X", now);
    if (fxInfo.state === "open") {
      return isTr
        ? "Spot Döviz (FX) 24/5 Açık · Paz 17:00 – Cum 17:00 ET (Hafta sonu kapalı)"
        : "Spot FX Open 24/5 · Sun 17:00 – Fri 17:00 ET (Closed weekends)";
    }
    return describe("Spot FX (24/5)", fxInfo);
  }
  if (filter === "COMMODITY") {
    const cmeInfo = getMarketSessionInfo("COMMODITY", "GC=F", now);
    if (cmeInfo.state === "open") {
      const cd = formatCountdownShort(cmeInfo.countdownMinutes, locale);
      return isTr
        ? `CME Globex Emtia 23/5 Açık${cd ? ` · Günlük molaya ${cd}` : ""} (17:00–18:00 ET bakım molası)`
        : `CME Globex Metals Open 23/5${cd ? ` · Daily break in ${cd}` : ""} (17:00–18:00 ET halt)`;
    }
    return describe("CME Globex (23/5)", cmeInfo);
  }

  // ALL or INDICES: Show concise US + BIST dual session countdowns
  const us = describe("US (NYSE/NASDAQ)", getMarketSessionInfo("NASDAQ", "AAPL", now));
  const bist = describe("BIST", getMarketSessionInfo("BIST", "THYAO.IS", now));
  return `${us}   ·   ${bist}`;
}

/**
 * Generates genuine time-bound exchange session transition notifications ONLY
 * (within 30m of opening, within 30m after opening, or within 30m of closing).
 * Passive "market closed / open" status rows are never emitted as notifications.
 */
export function buildExchangeSessionEvents(
  now = new Date(),
  locale: LocaleCode = "en"
): AutonomousNotification[] {
  const events: AutonomousNotification[] = [];
  const ts = now.getTime();
  const isTr = locale === "tr";

  // 1. US Equities (NYSE / NASDAQ): 09:30 - 16:00 ET Mon-Fri
  const ny = getZonedClock(now, "America/New_York");
  const usInfo = getMarketSessionInfo("SP500", "AAPL", now);
  const usCd = formatCountdownShort(usInfo.countdownMinutes, locale);
  const isNyWeekday = ny.weekday >= 1 && ny.weekday <= 5;
  const nyOpen = 9 * 60 + 30;
  const nyClose = 16 * 60;

  if (isNyWeekday) {
    if (usInfo.state === "pre" && nyOpen - ny.minutesOfDay <= 30 && nyOpen - ny.minutesOfDay > 0) {
      events.push({
        id: `session:us:opening:${ny.dateKey}`,
        category: "SESSION",
        title: isTr ? "ABD borsaları açılmak üzere" : "US equities opening soon",
        body: isTr
          ? `NYSE ve Nasdaq açılış ziline ${usCd} kaldı.`
          : `NYSE & Nasdaq opening bell in ${usCd}.`,
        market: "SP500",
        metricBadge: isTr ? "AÇILIŞ" : "OPENING",
        direction: "neutral",
        timestamp: ts,
      });
    } else if (usInfo.state === "open" && ny.minutesOfDay - nyOpen <= 30) {
      events.push({
        id: `session:us:opened:${ny.dateKey}`,
        category: "SESSION",
        title: isTr ? "ABD borsaları açıldı" : "US equities session opened",
        body: isTr
          ? `NYSE ve Nasdaq sürekli işlem seansı başladı.`
          : `NYSE & Nasdaq regular trading session is underway.`,
        market: "SP500",
        metricBadge: isTr ? "AÇILDI" : "OPENED",
        direction: "bullish",
        timestamp: ts,
      });
    } else if (usInfo.state === "open" && nyClose - ny.minutesOfDay <= 30) {
      events.push({
        id: `session:us:closing:${ny.dateKey}`,
        category: "SESSION",
        title: isTr ? "ABD seansı kapanmak üzere" : "US equities closing soon",
        body: isTr
          ? `Wall Street kapanış ziline ${usCd} kaldı.`
          : `NYSE & Nasdaq closing bell in ${usCd}.`,
        market: "SP500",
        metricBadge: isTr ? "KAPANIŞ" : "CLOSING",
        direction: "neutral",
        timestamp: ts,
      });
    }
  }

  // 2. Borsa Istanbul (BIST): 10:00 - 18:00 TRT Mon-Fri
  const ist = getZonedClock(now, "Europe/Istanbul");
  const bistInfo = getMarketSessionInfo("BIST", "THYAO.IS", now);
  const bistCd = formatCountdownShort(bistInfo.countdownMinutes, locale);
  const isIstWeekday = ist.weekday >= 1 && ist.weekday <= 5;
  const bistOpen = 10 * 60;
  const bistClose = 18 * 60;

  if (isIstWeekday) {
    if (bistInfo.state === "closed" && bistOpen - ist.minutesOfDay <= 30 && bistOpen - ist.minutesOfDay > 0) {
      events.push({
        id: `session:bist:opening:${ist.dateKey}`,
        category: "SESSION",
        title: isTr ? "Borsa İstanbul açılmak üzere" : "Borsa Istanbul opening soon",
        body: isTr
          ? `BIST seans açılışına ${bistCd} kaldı.`
          : `BIST continuous session opens in ${bistCd}.`,
        market: "BIST",
        metricBadge: isTr ? "AÇILIŞ" : "OPENING",
        direction: "neutral",
        timestamp: ts,
      });
    } else if (bistInfo.state === "open" && ist.minutesOfDay - bistOpen <= 30) {
      events.push({
        id: `session:bist:opened:${ist.dateKey}`,
        category: "SESSION",
        title: isTr ? "Borsa İstanbul açıldı" : "Borsa Istanbul opened",
        body: isTr
          ? `BIST sürekli işlem seansı başladı.`
          : `BIST equity market is now open for trading.`,
        market: "BIST",
        metricBadge: isTr ? "AÇILDI" : "OPENED",
        direction: "bullish",
        timestamp: ts,
      });
    } else if (bistInfo.state === "open" && bistClose - ist.minutesOfDay <= 30) {
      events.push({
        id: `session:bist:closing:${ist.dateKey}`,
        category: "SESSION",
        title: isTr ? "Borsa İstanbul kapanmak üzere" : "Borsa Istanbul closing soon",
        body: isTr
          ? `BIST seans kapanışına ${bistCd} kaldı.`
          : `BIST session closes in ${bistCd}.`,
        market: "BIST",
        metricBadge: isTr ? "KAPANIŞ" : "CLOSING",
        direction: "neutral",
        timestamp: ts,
      });
    }
  }

  return events;
}
