import type { ISODate } from '../types';
import { addDays, diffDays } from './date';

interface Point {
  date: ISODate;
  weight: number;
}

/** 7-day average for each point: mean of readings within [date − 6, date]. */
export function movingAverage(points: readonly Point[], windowDays = 7): (Point & { avg: number })[] {
  return points.map((p) => {
    const from = addDays(p.date, -(windowDays - 1));
    const win = points.filter((q) => q.date >= from && q.date <= p.date);
    return { ...p, avg: Math.round((win.reduce((a, q) => a + q.weight, 0) / win.length) * 100) / 100 };
  });
}

export interface Trend {
  /** kg per week (negative = losing). */
  perWeek: number;
  /** Fitted weight today. */
  current: number;
  days: number;
  points: number;
}

/** Least-squares slope over daily points in the last `lookbackDays`. Needs ≥ 3 points spanning ≥ 7 days. */
export function weightTrend(points: readonly Point[], today: ISODate, lookbackDays = 28): Trend | null {
  const from = addDays(today, -(lookbackDays - 1));
  const pts = points.filter((p) => p.date >= from && p.date <= today);
  if (pts.length < 3) return null;
  const span = diffDays(pts[pts.length - 1].date, pts[0].date);
  if (span < 7) return null;
  const xs = pts.map((p) => diffDays(p.date, today));
  const ys = pts.map((p) => p.weight);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  const slope = num / den; // kg per day
  return { perWeek: slope * 7, current: my - slope * mx, days: span, points: pts.length };
}

/** Projected date to reach target at the current trend, or null if not moving toward it. */
export function forecastDate(trend: Trend, target: number, today: ISODate): ISODate | null {
  const remaining = target - trend.current;
  const perDay = trend.perWeek / 7;
  if (Math.abs(remaining) < 0.05) return today;
  if (perDay === 0 || Math.sign(remaining) !== Math.sign(perDay)) return null;
  const days = Math.ceil(remaining / perDay);
  if (days > 3 * 365) return null;
  return addDays(today, days);
}
