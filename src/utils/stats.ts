import type { FoodRecord, ISODate, Nutrition, WeightRecord, WorkoutRecord } from '../types';
import { addDays, daysInRange, endOfMonth, startOfMonth, startOfWeek } from './date';
import { sumNutrition } from './nutrition';

/** Sort weight records oldest → newest by date then time then creation. */
export function sortWeights(records: readonly WeightRecord[]): WeightRecord[] {
  return [...records].sort(
    (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.createdAt - b.createdAt,
  );
}

export interface WeightSummary {
  latest: WeightRecord | null;
  previous: WeightRecord | null;
  /** latest − previous, null when fewer than two records. */
  changeFromPrevious: number | null;
}

export function weightSummary(records: readonly WeightRecord[]): WeightSummary {
  const s = sortWeights(records);
  const latest = s.at(-1) ?? null;
  const previous = s.length > 1 ? s[s.length - 2] : null;
  return {
    latest,
    previous,
    changeFromPrevious: latest && previous ? latest.weight - previous.weight : null,
  };
}

/** One point per day (the last reading of that day), within [from, to]. */
export function dailyWeightSeries(records: readonly WeightRecord[], from: ISODate | null, to: ISODate) {
  const byDay = new Map<ISODate, number>();
  for (const r of sortWeights(records)) {
    if ((from === null || r.date >= from) && r.date <= to) byDay.set(r.date, r.weight);
  }
  return [...byDay.entries()].map(([date, weight]) => ({ date, weight }));
}

export interface DailyNutrition extends Nutrition {
  date: ISODate;
  entries: number;
}

export function dailyNutrition(foods: readonly FoodRecord[], from: ISODate, to: ISODate): DailyNutrition[] {
  const map = new Map<ISODate, FoodRecord[]>();
  for (const f of foods) {
    if (f.date < from || f.date > to) continue;
    const list = map.get(f.date) ?? [];
    list.push(f);
    map.set(f.date, list);
  }
  return daysInRange(from, to).map((date) => {
    const list = map.get(date) ?? [];
    return { date, entries: list.length, ...sumNutrition(list) };
  });
}

export interface NutritionStats {
  total: Nutrition;
  /** Days in the range with at least one food entry. */
  loggedDays: number;
  /** Averages over logged days (days with no entries are excluded, since they usually mean "not tracked"). */
  avg: Nutrition | null;
}

export function nutritionStats(days: readonly DailyNutrition[]): NutritionStats {
  const logged = days.filter((d) => d.entries > 0);
  const total = sumNutrition(logged);
  const n = logged.length;
  return {
    total,
    loggedDays: n,
    avg: n
      ? { calories: total.calories / n, protein: total.protein / n, carbs: total.carbs / n, fat: total.fat / n }
      : null,
  };
}

export interface WorkoutStats {
  sessions: number;
  activeDays: number;
  totalMinutes: number;
  /** Sum of calories only for sessions where the user entered a value. */
  caloriesBurned: number;
  sessionsWithCalories: number;
  byType: Record<string, { sessions: number; minutes: number }>;
}

export function workoutStats(workouts: readonly WorkoutRecord[], from: ISODate, to: ISODate): WorkoutStats {
  const inRange = workouts.filter((w) => w.date >= from && w.date <= to);
  const byType: WorkoutStats['byType'] = {};
  let caloriesBurned = 0;
  let sessionsWithCalories = 0;
  for (const w of inRange) {
    const t = (byType[w.type] ??= { sessions: 0, minutes: 0 });
    t.sessions += 1;
    t.minutes += w.durationMin;
    if (w.caloriesBurned !== null) {
      caloriesBurned += w.caloriesBurned;
      sessionsWithCalories += 1;
    }
  }
  return {
    sessions: inRange.length,
    activeDays: new Set(inRange.map((w) => w.date)).size,
    totalMinutes: inRange.reduce((a, w) => a + w.durationMin, 0),
    caloriesBurned,
    sessionsWithCalories,
    byType,
  };
}

/** Weight change across a range: last reading in range − first reading in range. */
export function weightChangeInRange(records: readonly WeightRecord[], from: ISODate, to: ISODate) {
  const s = sortWeights(records).filter((r) => r.date >= from && r.date <= to);
  if (s.length === 0) return null;
  const first = s[0];
  const last = s[s.length - 1];
  return { first, last, change: s.length > 1 ? last.weight - first.weight : null, count: s.length };
}

export interface PeriodSummary {
  key: string;
  from: ISODate;
  to: ISODate;
  nutrition: NutritionStats;
  workouts: WorkoutStats;
  weight: ReturnType<typeof weightChangeInRange>;
}

function summarize(key: string, from: ISODate, to: ISODate, foods: readonly FoodRecord[], workouts: readonly WorkoutRecord[], weights: readonly WeightRecord[]): PeriodSummary {
  return {
    key,
    from,
    to,
    nutrition: nutritionStats(dailyNutrition(foods, from, to)),
    workouts: workoutStats(workouts, from, to),
    weight: weightChangeInRange(weights, from, to),
  };
}

/** Last `count` Monday-based weeks, newest first. The current week is clipped to `today`. */
export function weeklySummaries(today: ISODate, count: number, foods: readonly FoodRecord[], workouts: readonly WorkoutRecord[], weights: readonly WeightRecord[]): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  let start = startOfWeek(today);
  for (let i = 0; i < count; i++) {
    const end = addDays(start, 6);
    out.push(summarize(start, start, end < today ? end : today, foods, workouts, weights));
    start = addDays(start, -7);
  }
  return out;
}

/** Last `count` calendar months, newest first. The current month is clipped to `today`. */
export function monthlySummaries(today: ISODate, count: number, foods: readonly FoodRecord[], workouts: readonly WorkoutRecord[], weights: readonly WeightRecord[]): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  let start = startOfMonth(today);
  for (let i = 0; i < count; i++) {
    const end = endOfMonth(start);
    out.push(summarize(start, start, end < today ? end : today, foods, workouts, weights));
    start = startOfMonth(addDays(start, -1));
  }
  return out;
}

/** BMI from weight (kg) and height (cm); null if either is missing. */
export function bmi(weightKg: number | null | undefined, heightCm: number | null | undefined): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}
