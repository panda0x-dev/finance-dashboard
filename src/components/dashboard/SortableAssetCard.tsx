"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BarChart2, Briefcase, GripHorizontal, X } from "lucide-react";
import { AssetLogo } from "@/components/visual/AssetLogo";
import { SmoothSparkline } from "@/components/visual/SmoothSparkline";
import {
  formatMoney,
  formatSignedPercent,
  formatUnifiedAssetQuote,
} from "@/lib/format/currency";
import { localizeAssetName } from "@/lib/i18n/translations";
import { getMarketSessionInfo } from "@/lib/pulse-radar/sessions";
import type {
  LocaleCode,
  PortfolioPosition,
  PulseAnomaly,
  UnifiedAsset,
} from "@/types/market";

interface SortableAssetCardProps {
  readonly asset: UnifiedAsset;
  readonly locale: LocaleCode;
  readonly nowClock: Date;
  readonly showSparkline: boolean;
  readonly closedLabel: string;
  readonly anomaly?: PulseAnomaly;
  readonly holding?: PortfolioPosition;
  readonly badgeLabel?: string;
  readonly dragDisabled?: boolean;
  readonly onInspect: (assetId: string) => void;
  readonly onRemove: (assetId: string) => void;
}

/**
 * Exact 1:1 card form & proportions from crypto-dashboard-v3 CoinCard.tsx:
 * - 7:5 aspect ratio on sm+ (`sm:aspect-[7/5]` without conflicting `sm:min-h` so
 *   CSS grid tracks never receive a transferred min-width overflow)
 * - `rounded-[10px]` (`0.625rem`), `p-4`, `size={38}` logo, `text-[15px]` name,
 *   `text-xs` ticker, `text-xl font-bold` right-aligned price, `text-sm` change,
 *   hover grip handle, floating `-right-2 -top-2` remove button, bottom-left
 *   celebration rocket + hover chart button.
 */
export const SortableAssetCard = React.memo(function SortableAssetCard({
  asset,
  locale,
  nowClock,
  showSparkline,
  closedLabel,
  anomaly,
  holding,
  badgeLabel,
  dragDisabled = false,
  onInspect,
  onRemove,
}: SortableAssetCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: asset.id,
    disabled: dragDisabled,
  });

  const prevPriceRef = useRef<number>(asset.price);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (prevPriceRef.current === asset.price) return;
    const dir = asset.price > prevPriceRef.current ? "up" : "down";
    prevPriceRef.current = asset.price;
    setFlash(dir);
    const timer = setTimeout(() => setFlash(null), 600);
    return () => clearTimeout(timer);
  }, [asset.price]);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  };

  const session = getMarketSessionInfo(
    asset.market,
    asset.providerSymbol,
    nowClock
  );
  const closed = session.state === "closed";

  const positive = asset.change24h >= 0;
  const holdingValue = holding ? holding.quantity * asset.price : 0;
  const displayName = localizeAssetName(asset.name, locale);

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onInspect(asset.id)}
      aria-label={`${displayName} (${asset.symbol})${closed ? ` — ${closedLabel}` : ""}`}
      className={`zen-card group relative flex max-[639px]:min-h-[137px] min-w-0 w-full max-w-full cursor-pointer flex-col rounded-[10px] p-4 outline-none select-none transition-[background-color,border-color,box-shadow,opacity] duration-150 sm:aspect-[7/5] ${
        closed ? "opacity-60 hover:opacity-100" : ""
      } ${
        isDragging
          ? "opacity-40 ring-2 ring-[var(--accent-indigo)]"
          : ""
      }`}
    >
      {/* Top-center subtle drag handle on hover (when Custom Order is active) */}
      {!dragDisabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1 z-20 flex h-5 w-7 -translate-x-1/2 items-center justify-center rounded-md text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
        >
          <GripHorizontal className="h-4 w-4" />
        </div>
      )}

      {/* Background Smooth Sparkline (46% bottom height, 90% scale, clipped cleanly) */}
      {showSparkline && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-0 h-[46%] origin-bottom scale-90 overflow-hidden rounded-lg opacity-65 transition-opacity duration-300 group-hover:opacity-85">
          <SmoothSparkline
            series={asset.sparkline}
            positive={positive}
            width={240}
            height={72}
            className="h-full w-full"
          />
        </div>
      )}

      {/* Floating Top-Right Remove "×" Button (exact CoinCard.tsx placement) */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onRemove(asset.id);
        }}
        aria-label={`Remove ${asset.symbol}`}
        className="zen-btn-subtle absolute -right-2 -top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full opacity-0 shadow-xs transition-all hover:!bg-[var(--color-down)] hover:!text-white focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X className="h-3 w-3" />
      </button>

      {/* Top Row: 38px AssetLogo + Name (15px semibold) + Symbol (12px mono) */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <AssetLogo
            assetId={asset.id}
            symbol={asset.symbol}
            name={displayName}
            market={asset.market}
            size={38}
          />

          <div className="min-w-0 flex-1">
            <p
              title={displayName}
              className="truncate text-[15px] font-semibold leading-tight text-[var(--text-primary)]"
            >
              {displayName}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
              <p className="num truncate text-xs uppercase leading-tight text-[var(--text-muted)]">
                {asset.symbol}
              </p>
              {badgeLabel && (
                <span className="shrink-0 rounded bg-[var(--bg-page)]/55 px-1.5 py-[1px] text-[9.5px] font-medium tracking-wider text-[var(--text-secondary)]">
                  {badgeLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {holding && (
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              title={`${holding.quantity} ${asset.symbol} (${formatMoney(holdingValue, asset.currency)})`}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/15 text-[var(--text-secondary)]"
            >
              <Briefcase className="h-3 w-3" />
            </span>
          </div>
        )}
      </div>

      {/* Bottom-Right Price Hierarchy (text-xl font-bold + text-sm change) */}
      <div className="relative z-10 mt-auto flex min-w-0 flex-col items-end pt-3 text-right">
        <span
          className={`num -mx-1 max-w-full truncate rounded px-1 text-xl font-bold leading-tight text-[var(--text-primary)] ${
            flash === "up"
              ? "animate-flash-up"
              : flash === "down"
                ? "animate-flash-down"
                : ""
          }`}
        >
          {formatUnifiedAssetQuote(asset)}
        </span>

        <span
          className={`num mt-1 text-sm font-medium leading-tight ${
            positive
              ? "text-[var(--color-up)]"
              : "text-[var(--color-down)]"
          }`}
        >
          {positive ? "↗ " : "↘ "}
          {formatSignedPercent(asset.change24h)}
        </span>
      </div>

      {/* Bottom-Left Quiet Pulse Radar Indicator (fades smoothly to chart trigger on hover) */}
      {anomaly && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-15 transition-opacity duration-150 group-hover:opacity-0">
          <span
            title={`${anomaly.headline} — ${anomaly.summary}`}
            className={`num inline-flex items-center gap-1.5 text-[10.5px] font-medium leading-none tracking-tight ${
              anomaly.direction === "bearish"
                ? "text-[var(--color-down)]"
                : "text-[var(--color-up)]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                anomaly.direction === "bearish"
                  ? "bg-[var(--color-down)]"
                  : "bg-[var(--color-up)]"
              }`}
            />
            <span>{anomaly.shortTag || anomaly.metricLabel}</span>
            {(anomaly.confluences?.length ?? 0) > 1 && (
              <span className="opacity-70">
                +{anomaly.confluences.length - 1}
              </span>
            )}
          </span>
        </div>
      )}

      {/* Hover-revealed Frosted Chart Trigger Button */}
      <div className="absolute bottom-3 left-3 z-20">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onInspect(asset.id);
          }}
          aria-label={`Open ${displayName} chart`}
          className="zen-btn-subtle flex h-6 w-6 items-center justify-center rounded-md opacity-0 backdrop-blur-xs transition-all focus-visible:opacity-100 group-hover:opacity-100"
        >
          <BarChart2 className="h-3 w-3" />
        </button>
      </div>
    </article>
  );
});
