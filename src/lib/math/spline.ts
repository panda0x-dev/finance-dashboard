export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface SplineGeometry {
  readonly strokePath: string;
  readonly areaPath: string;
  readonly points: readonly Point2D[];
  readonly lastPoint: Point2D | null;
}

/**
 * Multi-pass [1, 2, 1] / 4 Gaussian smoothing filter that melts sharp hourly
 * candle zig-zags into a calm organic ribbon while preserving exact endpoints.
 */
export function gaussianSmoothSeries(
  raw: readonly number[],
  passes = 3
): number[] {
  let current = raw.filter((v) => Number.isFinite(v));
  if (current.length <= 3) return [...current];

  for (let p = 0; p < passes; p++) {
    const next = [...current];
    for (let i = 1; i < current.length - 1; i++) {
      next[i] =
        (current[i - 1]! + current[i]! * 2 + current[i + 1]!) / 4;
    }
    current = next;
  }

  return current;
}

/**
 * Pure mathematical Catmull-Rom to Cubic Bezier SVG path generator.
 */
export function buildSmoothSpline(
  series: readonly number[],
  width: number,
  height: number,
  paddingTop = 8,
  paddingBottom = 6,
  tension = 1,
  smoothPasses = 0
): SplineGeometry {
  const base = series.filter((v) => Number.isFinite(v));
  const clean =
    smoothPasses > 0 ? gaussianSmoothSeries(base, smoothPasses) : base;

  if (clean.length === 0 || width <= 0 || height <= 0) {
    return { strokePath: "", areaPath: "", points: [], lastPoint: null };
  }

  const values = clean.length === 1 ? [clean[0]!, clean[0]!] : clean;

  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const usableHeight = Math.max(4, height - paddingTop - paddingBottom);
  const range = max - min;

  const points: Point2D[] = values.map((val, idx) => {
    const x = (idx / (values.length - 1)) * width;
    const normalizedY = range <= 1e-12 ? 0.5 : (val - min) / range;
    const y = paddingTop + (1 - normalizedY) * usableHeight;
    return {
      x: round2(x),
      y: round2(y),
    };
  });

  const first = points[0]!;
  const last = points[points.length - 1]!;

  if (points.length === 2) {
    const strokePath = `M ${first.x} ${first.y} L ${last.x} ${last.y}`;
    const areaPath = `${strokePath} L ${last.x} ${height} L ${first.x} ${height} Z`;
    return { strokePath, areaPath, points, lastPoint: last };
  }

  const minBoundY = Math.max(1, paddingTop * 0.35);
  const maxBoundY = Math.min(height - 1, height - paddingBottom * 0.35);
  const factor = 6 / Math.max(0.25, tension);

  let d = `M ${first.x} ${first.y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1]!;

    const cp1x = round2(p1.x + (p2.x - p0.x) / factor);
    const cp1y = round2(clamp(p1.y + (p2.y - p0.y) / factor, minBoundY, maxBoundY));

    const cp2x = round2(p2.x - (p3.x - p1.x) / factor);
    const cp2y = round2(clamp(p2.y - (p3.y - p1.y) / factor, minBoundY, maxBoundY));

    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }

  const areaPath = `${d} L ${last.x} ${height} L ${first.x} ${height} Z`;

  return {
    strokePath: d,
    areaPath,
    points,
    lastPoint: last,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
