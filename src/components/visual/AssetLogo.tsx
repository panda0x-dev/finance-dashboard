"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  computeMonogramInitials,
  getAssetLogoCandidates,
  monogramColors,
} from "@/lib/logos/resolver";
import type { MarketType } from "@/types/market";

interface AssetLogoProps {
  readonly assetId: string;
  readonly symbol: string;
  readonly name?: string;
  readonly market: MarketType;
  readonly size?: number;
  readonly className?: string;
}

function CommodityBadgeIcon({
  symbol,
  size,
}: {
  symbol: string;
  size: number;
}) {
  const upper = symbol.toUpperCase();

  if (
    upper.includes("BRENT") ||
    upper.includes("WTI") ||
    upper === "CL" ||
    upper === "BZ" ||
    upper.includes("NAT") ||
    upper === "NG"
  ) {
    const isGas = upper.includes("NAT") || upper === "NG";
    const c1 = isGas ? "#38bdf8" : "#94a3b8";
    const c2 = isGas ? "#0284c7" : "#475569";
    const gradId = `energy-${upper}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0 select-none"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="8"
            y1="6"
            x2="24"
            y2="26"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <path
          d="M16 5.5C16 5.5 8.5 14.2 8.5 19.6C8.5 23.8 11.86 27 16 27C20.14 27 23.5 23.8 23.5 19.6C23.5 14.2 16 5.5 16 5.5Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M13 18.5C13 20.8 14.3 22.5 16.2 23"
          stroke="#ffffff"
          strokeOpacity="0.32"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (
    upper.includes("WHEAT") ||
    upper.includes("CORN") ||
    upper.includes("COFFEE") ||
    upper.includes("COCOA")
  ) {
    const colors = monogramColors(symbol);
    return (
      <div
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold select-none"
        style={{
          width: size,
          height: size,
          backgroundColor: colors.bg,
          color: colors.fg,
          fontSize: Math.round(size * 0.36),
        }}
        aria-hidden="true"
      >
        <span className="tabular-nums">{computeMonogramInitials(symbol)}</span>
      </div>
    );
  }

  let topFill = "#fbbf24";
  let bodyStart = "#f59e0b";
  let bodyEnd = "#d97706";

  if (upper.includes("SILV") || upper === "XAG" || upper === "SI") {
    topFill = "#cbd5e1";
    bodyStart = "#94a3b8";
    bodyEnd = "#64748b";
  } else if (upper.includes("PLAT") || upper === "XPT" || upper === "PL") {
    topFill = "#e2e8f0";
    bodyStart = "#cbd5e1";
    bodyEnd = "#94a3b8";
  } else if (upper.includes("PALL") || upper === "XPD" || upper === "PA") {
    topFill = "#d6d3d1";
    bodyStart = "#a8a29e";
    bodyEnd = "#78716c";
  } else if (upper.includes("COPP") || upper === "HG") {
    topFill = "#fb923c";
    bodyStart = "#ea580c";
    bodyEnd = "#9a3412";
  }

  const gradId = `ingot-${upper}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0 select-none"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="6"
          y1="9"
          x2="26"
          y2="25"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={topFill} />
          <stop offset="50%" stopColor={bodyStart} />
          <stop offset="100%" stopColor={bodyEnd} />
        </linearGradient>
      </defs>
      <path
        d="M10.2 10.5C10.55 9.55 11.45 9 12.46 9H19.54C20.55 9 21.45 9.55 21.8 10.5L25.4 20.4C25.95 21.92 24.83 23.5 23.21 23.5H8.79C7.17 23.5 6.05 21.92 6.6 20.4L10.2 10.5Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M12.2 11.2H19.8L21.1 14.5H10.9L12.2 11.2Z"
        fill="#ffffff"
        fillOpacity="0.22"
      />
    </svg>
  );
}

export const AssetLogo = React.memo(function AssetLogo({
  assetId,
  symbol,
  name,
  market,
  size = 34,
  className = "",
}: AssetLogoProps) {
  const sources = useMemo(
    () => getAssetLogoCandidates(assetId, symbol, market),
    [assetId, symbol, market]
  );
  const sourceKey = sources.join("|");
  const [sourceIndex, setSourceIndex] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const activeSrc = sources[sourceIndex];

  useEffect(() => {
    setSourceIndex(0);
    setImgLoaded(false);
  }, [sourceKey]);

  useEffect(() => {
    setImgLoaded(false);
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        setImgLoaded(true);
      } else {
        setSourceIndex((i) => i + 1);
      }
    }
  }, [activeSrc]);

  if (market === "COMMODITY") {
    return <CommodityBadgeIcon symbol={symbol} size={size} />;
  }

  const showImg = Boolean(activeSrc);
  const colors = monogramColors(symbol);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold select-none ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: showImg && imgLoaded ? "transparent" : colors.bg,
        color: colors.fg,
        fontSize: Math.round(size * 0.36),
      }}
      aria-hidden="true"
    >
      {(!showImg || !imgLoaded) && (
        <span className="tabular-nums">
          {computeMonogramInitials(symbol, name)}
        </span>
      )}
      {showImg && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={activeSrc}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full object-cover ${
            imgLoaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={() => setImgLoaded(true)}
          onError={() => {
            setImgLoaded(false);
            setSourceIndex((i) => i + 1);
          }}
        />
      )}
    </div>
  );
});
