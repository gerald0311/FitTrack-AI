import { metFor } from '../data/metValues';
import type { ActivityLevel, Goal, Intensity, Sex, WeeklyPlan, WorkoutType } from '../types';
import { addDays } from './date';

/** kcal per kg of body-weight change (common approximation). */
export const KCAL_PER_KG = 7700;

export const ACTIVITY_FACTORS: Record<ActivityLevel, { factor: number; label: string; hint: string }> = {
  sedentary: { factor: 1.2, label: '久坐', hint: '办公室工作，平时很少走动' },
  light: { factor: 1.375, label: '轻度', hint: '每天有些走动，例如通勤步行' },
  moderate: { factor: 1.55, label: '中度', hint: '工作需要常站立或走动' },
  active: { factor: 1.725, label: '高度', hint: '体力劳动工作' },
};

export const GOAL_LABELS: Record<Goal, string> = { lose: '减重', maintain: '维持', gain: '增肌' };

/** Mifflin–St Jeor resting metabolic rate. */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

/** Gross calories for a session: MET × kg × hours. Null when the activity has no standard MET. */
export function estimateBurn(type: WorkoutType, title: string, intensity: Intensity, durationMin: number, weightKg: number): number | null {
  const met = metFor(type, title, intensity);
  if (met === null || weightKg <= 0 || durationMin <= 0) return null;
  return Math.round(met * weightKg * (durationMin / 60));
}

/** Extra calories above resting for a session: (MET − 1) × kg × hours (resting is already in BMR). */
export function netBurn(type: WorkoutType, title: string, intensity: Intensity, durationMin: number, weightKg: number): number {
  const met = metFor(type, title, intensity);
  if (met === null) return 0;
  return Math.max(0, (met - 1) * weightKg * (durationMin / 60));
}

export interface PlanBurn {
  /** Sum of gross estimates for the week. */
  weeklyGross: number;
  /** Average extra calories per day from the plan, used in the daily budget. */
  dailyNet: number;
  minutes: number;
  sessions: number;
  /** Sessions whose activity has no standard MET (not counted). */
  unknown: number;
}

export function planBurn(plan: WeeklyPlan | null, weightKg: number | null): PlanBurn {
  const out: PlanBurn = { weeklyGross: 0, dailyNet: 0, minutes: 0, sessions: 0, unknown: 0 };
  if (!plan) return out;
  let net = 0;
  for (const day of plan)
    for (const it of day) {
      out.sessions += 1;
      out.minutes += it.durationMin;
      if (!weightKg) continue;
      const g = estimateBurn(it.type, it.title, it.intensity, it.durationMin, weightKg);
      if (g === null) out.unknown += 1;
      else out.weeklyGross += g;
      net += netBurn(it.type, it.title, it.intensity, it.durationMin, weightKg);
    }
  out.dailyNet = net / 7;
  return out;
}

export interface TargetInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number | null;
  goal: Goal;
  activity: ActivityLevel;
  weeklyPaceKg: number;
  /** Average extra calories per day from planned workouts. */
  exerciseDailyNet: number;
}

export interface TargetSuggestion {
  bmr: number;
  /** Daily life without workouts. */
  baseline: number;
  /** Baseline + planned workouts: the calories to maintain weight. */
  maintenance: number;
  /** Daily deficit (positive) or surplus (negative). */
  adjustment: number;
  calories: number;
  /** True when the pace asked for would put intake below the safety floor. */
  floored: boolean;
  floor: number;
  protein: number;
  fat: number;
  carbs: number;
  waterMl: number;
}

const round5 = (n: number) => Math.round(n / 5) * 5;

/**
 * Suggested daily intake.
 * - Protein: 2.0 g/kg (lose, using target weight when set), 1.8 (gain), 1.6 (maintain).
 * - Fat: 25% of calories. Carbs: the rest.
 * - Floor: 1500 kcal (male) / 1200 kcal (female), and never below BMR.
 * - Water: 35 ml per kg, rounded to 250 ml.
 */
export function suggestTargets(i: TargetInput): TargetSuggestion {
  const b = bmr(i.sex, i.weightKg, i.heightCm, i.age);
  const baseline = b * ACTIVITY_FACTORS[i.activity].factor;
  const maintenance = baseline + i.exerciseDailyNet;
  const perDay = (i.weeklyPaceKg * KCAL_PER_KG) / 7;
  const adjustment = i.goal === 'lose' ? perDay : i.goal === 'gain' ? -perDay : 0;
  const floor = Math.max(i.sex === 'male' ? 1500 : 1200, Math.round(b));
  let calories = maintenance - adjustment;
  const floored = i.goal === 'lose' && calories < floor;
  if (floored) calories = floor;
  calories = Math.round(calories / 10) * 10;

  const refWeight = i.goal === 'lose' && i.targetWeightKg ? Math.min(i.targetWeightKg, i.weightKg) : i.weightKg;
  const perKg = i.goal === 'lose' ? 2.0 : i.goal === 'gain' ? 1.8 : 1.6;
  const protein = round5(refWeight * perKg);
  const fat = round5((calories * 0.25) / 9);
  const carbs = Math.max(0, round5((calories - protein * 4 - fat * 9) / 4));
  const waterMl = Math.round((i.weightKg * 35) / 250) * 250;
  return { bmr: Math.round(b), baseline: Math.round(baseline), maintenance: Math.round(maintenance), adjustment: Math.round(adjustment), calories, floored, floor, protein, fat, carbs, waterMl };
}

/** Date the target would be reached at a steady weekly pace; null if not applicable. */
export function plannedTargetDate(current: number, target: number | null, paceKgPerWeek: number, today: string): string | null {
  if (!target || paceKgPerWeek <= 0) return null;
  const weeks = Math.abs(current - target) / paceKgPerWeek;
  if (weeks === 0) return today;
  return addDays(today, Math.ceil(weeks * 7));
}
