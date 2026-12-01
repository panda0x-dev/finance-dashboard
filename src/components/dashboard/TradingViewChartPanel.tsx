"use client";

import React, { useEffect, useRef, useState } from "react";
import type {
  IChartApi,
  ISeriesApi,
  MouseEventParams,
  UTCTimestamp,
} from "lightweight-charts";
import type { KlineBar } from "@/types/market";

export type TvChartStyle = "candles" | "area";

interface HoveredCandle {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
  readonly timeLabel: string;
}

interface TradingViewChartPanelProps {
  readonly bars: readonly KlineBar[];
  readonly loading: boolean;
  readonly chartStyle: TvChartStyle;
  readonly dark: boolean;
  readonly locale: "en" | "tr";
  readonly formatQuote: (val: number) => string;
}

function resolveChartMinMove(bars: readonly KlineBar[]): number {
  const ref = bars.length > 0 ? Math.abs(bars[bars.length - 1]!.close) : 100;
  if (ref > 0 && ref < 0.0001) return 0.0000001;
  if (ref > 0 && ref < 0.01) return 0.00001;
  if (ref > 0 && ref < 10) return 0.0001;
  return 0.01;
}

export function TradingViewChartPanel({
  bars,
  loading,
  chartStyle,
  dark,
  locale,
  formatQuote,
}: TradingViewChartPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<
    ISeriesApi<"Candlestick"> | ISeriesApi<"Area"> | null
  >(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const barsRef = useRef<readonly KlineBar[]>(bars);
  barsRef.current = bars;
  const formatQuoteRef = useRef<(val: number) => string>(formatQuote);
  formatQuoteRef.current = formatQuote;

  const [hovered, setHovered] = useState<HoveredCandle | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let ro: ResizeObserver | null = null;

    void import("lightweight-charts").then((lwc) => {
      if (cancelled || !containerRef.current) return;

      const chart = lwc.createChart(el, {
        width: el.clientWidth || 800,
        height: el.clientHeight || 420,
        layout: {
          background: {
            type: lwc.ColorType.Solid,
            color: dark ? "#181716" : "#FAF8F5",
          },
          textColor: dark ? "#A8A29E" : "#78716C",
          fontFamily:
            '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 11,
        },
        localization: {
          locale: locale === "tr" ? "tr-TR" : "en-US",
          priceFormatter: (price: number) => formatQuoteRef.current(price),
        },
        grid: {
          vertLines: {
            color: dark ? "rgba(255,255,255,0.045)" : "rgba(28,27,25,0.055)",
          },
          horzLines: {
            color: dark ? "rgba(255,255,255,0.045)" : "rgba(28,27,25,0.055)",
          },
        },
        crosshair: {
          mode: lwc.CrosshairMode.Normal,
          vertLine: {
            color: dark ? "rgba(255,255,255,0.22)" : "rgba(28,27,25,0.22)",
            labelBackgroundColor: dark ? "#2C2C2C" : "#EDE7DD",
          },
          horzLine: {
            color: dark ? "rgba(255,255,255,0.22)" : "rgba(28,27,25,0.22)",
            labelBackgroundColor: dark ? "#2C2C2C" : "#EDE7DD",
          },
        },
        rightPriceScale: {
          borderColor: dark ? "rgba(255,255,255,0.07)" : "#E4D7CC",
          scaleMargins: { top: 0.1, bottom: 0.22 },
        },
        timeScale: {
          borderColor: dark ? "rgba(255,255,255,0.07)" : "#E4D7CC",
          timeVisible: true,
          secondsVisible: false,
          rightOffset: 4,
        },
      });

      chartRef.current = chart;

      const initialBars = barsRef.current;
      const minMove = resolveChartMinMove(initialBars);
      const customPriceFormat = {
        type: "custom" as const,
        minMove,
        formatter: (price: number) => formatQuoteRef.current(price),
      };

      const mainSeries =
        chartStyle === "candles"
          ? chart.addCandlestickSeries({
              upColor: dark ? "#22C55E" : "#16A34A",
              downColor: dark ? "#EF4444" : "#DC2626",
              borderUpColor: dark ? "#22C55E" : "#16A34A",
              borderDownColor: dark ? "#EF4444" : "#DC2626",
              wickUpColor: dark ? "#22C55E" : "#16A34A",
              wickDownColor: dark ? "#EF4444" : "#DC2626",
              priceFormat: customPriceFormat,
            })
          : chart.addAreaSeries({
              lineColor: "#6366F1",
              topColor: dark
                ? "rgba(99, 102, 241, 0.28)"
                : "rgba(99, 102, 241, 0.22)",
              bottomColor: "rgba(99, 102, 241, 0.01)",
              lineWidth: 2,
              priceFormat: customPriceFormat,
            });

      mainSeriesRef.current = mainSeries;

      const volSeries = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
      volSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.83, bottom: 0 },
      });
      volumeSeriesRef.current = volSeries;

      // Seed initial data immediately upon creation
      if (initialBars.length > 0) {
        const sorted = [...initialBars].sort((a, b) => a.time - b.time);
        if (chartStyle === "candles") {
          (mainSeries as ISeriesApi<"Candlestick">).setData(
            sorted.map((b) => ({
              time: b.time as UTCTimestamp,
              open: b.open,
              high: b.high,
              low: b.low,
              close: b.close,
            }))
          );
        } else {
          (mainSeries as ISeriesApi<"Area">).setData(
            sorted.map((b) => ({
              time: b.time as UTCTimestamp,
              value: b.close,
            }))
          );
        }

        volSeries.setData(
          sorted.map((b) => ({
            time: b.time as UTCTimestamp,
            value: b.volume,
            color:
              b.close >= b.open
                ? dark
                  ? "rgba(34, 197, 94, 0.24)"
                  : "rgba(22, 163, 74, 0.22)"
                : dark
                  ? "rgba(239, 68, 68, 0.24)"
                  : "rgba(220, 38, 38, 0.22)",
          }))
        );
        chart.timeScale().fitContent();
      }

      chart.subscribeCrosshairMove((param: MouseEventParams) => {
        if (!param.time || typeof param.time !== "number") {
          setHovered(null);
          return;
        }
        const rawBar = barsRef.current.find((b) => b.time === param.time);
        if (!rawBar) {
          setHovered(null);
          return;
        }
        setHovered({
          open: rawBar.open,
          high: rawBar.high,
          low: rawBar.low,
          close: rawBar.close,
          volume: rawBar.volume,
          timeLabel: new Date(rawBar.time * 1000).toLocaleString(
            locale === "tr" ? "tr-TR" : "en-US",
            {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }
          ),
        });
      });

      ro = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect && rect.width > 0 && rect.height > 0) {
          chart.applyOptions({
            width: Math.floor(rect.width),
            height: Math.floor(rect.height),
          });
        }
      });
      ro.observe(el);
    });

    return () => {
      cancelled = true;
      ro?.disconnect();
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
      mainSeriesRef.current = null;
      volumeSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartStyle, dark, locale]);

  // Update series seamlessly whenever bars change
  useEffect(() => {
    const main = mainSeriesRef.current;
    const vol = volumeSeriesRef.current;
    if (!main || !vol || bars.length === 0) return;

    main.applyOptions({
      priceFormat: {
        type: "custom",
        minMove: resolveChartMinMove(bars),
        formatter: (price: number) => formatQuoteRef.current(price),
      },
    });

    const sorted = [...bars].sort((a, b) => a.time - b.time);
    if (chartStyle === "candles") {
      (main as ISeriesApi<"Candlestick">).setData(
        sorted.map((b) => ({
          time: b.time as UTCTimestamp,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        }))
      );
    } else {
      (main as ISeriesApi<"Area">).setData(
        sorted.map((b) => ({
          time: b.time as UTCTimestamp,
          value: b.close,
        }))
      );
    }

    vol.setData(
      sorted.map((b) => ({
        time: b.time as UTCTimestamp,
        value: b.volume,
        color:
          b.close >= b.open
            ? dark
              ? "rgba(34, 197, 94, 0.24)"
              : "rgba(22, 163, 74, 0.22)"
            : dark
              ? "rgba(239, 68, 68, 0.24)"
              : "rgba(220, 38, 38, 0.22)",
      }))
    );

    chartRef.current?.timeScale().fitContent();
  }, [bars, chartStyle, dark]);

  const latestBar = bars.length > 0 ? bars[bars.length - 1] : null;
  const activeOhlc: HoveredCandle | null =
    hovered ??
    (latestBar
      ? {
          open: latestBar.open,
          high: latestBar.high,
          low: latestBar.low,
          close: latestBar.close,
          volume: latestBar.volume,
          timeLabel: "",
        }
      : null);

  return (
    <div className="relative h-full w-full select-none">
      {/* Live Institutional OHLCV Legend Overlay */}
      {activeOhlc && (
        <div className="num pointer-events-none absolute left-3 top-2.5 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md bg-[var(--bg-modal)]/80 px-2 py-1 text-[11px] backdrop-blur-xs">
          <span className="text-[var(--text-muted)]">
            O{" "}
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatQuote(activeOhlc.open)}
            </strong>
          </span>
          <span className="text-[var(--text-muted)]">
            H{" "}
            <strong className="font-semibold text-[var(--color-up)]">
              {formatQuote(activeOhlc.high)}
            </strong>
          </span>
          <span className="text-[var(--text-muted)]">
            L{" "}
            <strong className="font-semibold text-[var(--color-down)]">
              {formatQuote(activeOhlc.low)}
            </strong>
          </span>
          <span className="text-[var(--text-muted)]">
            C{" "}
            <strong className="font-semibold text-[var(--text-primary)]">
              {formatQuote(activeOhlc.close)}
            </strong>
          </span>
          {activeOhlc.timeLabel && (
            <span className="text-[var(--text-secondary)]">
              · {activeOhlc.timeLabel}
            </span>
          )}
        </div>
      )}

      <div ref={containerRef} className="h-full w-full" />

      {loading && bars.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-modal)]/55 text-xs text-[var(--text-secondary)]">
          {locale === "tr" ? "Grafik yükleniyor…" : "Loading chart…"}
        </div>
      )}
    </div>
  );
}
