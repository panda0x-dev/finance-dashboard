"use client";

import React, { useId, useMemo } from "react";
import { buildSmoothSpline } from "@/lib/math/spline";

interface SmoothSparklineProps {
  readonly series: readonly number[];
  readonly positive: boolean;
  readonly width?: number;
  readonly height?: number;
  readonly className?: string;
}

/**
 * Decorative responsive sparkline behind dashboard cards — exact 1:1 visual
 * geometry with crypto-dashboard-v3's CardSparkline.tsx (72%->100% right fade
 * under the price readout, subtle 5px halo + crisp 1.35px Catmull-Rom stroke).
 */
export const SmoothSparkline = React.memo(function SmoothSparkline({
  series,
  positive,
  width = 240,
  height = 72,
  className = "",
}: SmoothSparklineProps) {
  const rawId = useId();
  const fadeId = useMemo(
    () => `spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [rawId]
  );

  const { strokePath } = useMemo(
    () => buildSmoothSpline(series, width, height, 6, 2, 0.9, 1),
    [series, width, height]
  );

  if (!strokePath) return null;

  const strokeColor = positive ? "#22C55E" : "#EF4444";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={fadeId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="white" stopOpacity="0.25" />
          <stop offset="10%" stopColor="white" stopOpacity="1" />
          <stop offset="72%" stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor="white" stopOpacity="0.08" />
        </linearGradient>
        <mask id={`${fadeId}-mask`}>
          <rect width={width} height={height} fill={`url(#${fadeId})`} />
        </mask>
      </defs>

      <g mask={`url(#${fadeId}-mask)`}>
        <path
          d={strokePath}
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.12"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={strokePath}
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.62"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </svg>
  );
});
