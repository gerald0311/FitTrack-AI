import type { Goal, Intensity, PlanItem, WeeklyPlan, WorkoutType } from '../types';

export interface PlanInput {
  goal: Goal;
  /** Main activity the user enjoys, e.g. basketball. */
  mainType: WorkoutType;
  /** Activity name when mainType is "other", e.g. 羽毛球. */
  mainTitle: string;
  daysPerWeek: number; // 2–6
  sessionMin: number; // length of a main-sport session
}

/** Training days (0 = Monday) spread out so hard days are not back to back where possible. */
const DAY_PATTERNS: Record<number, number[]> = {
  2: [1, 5],
  3: [0, 2, 5],
  4: [0, 1, 3, 5],
  5: [0, 1, 3, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

let n = 0;
const id = () => `p${Date.now().toString(36)}${(n++).toString(36)}`;
const item = (type: WorkoutType, title: string, durationMin: number, intensity: Intensity): PlanItem => ({ id: id(), type, title, durationMin, intensity });

/**
 * Build a simple weekly plan around the user's main sport.
 * Based on WHO adult guidance (150–300 min moderate or 75–150 min vigorous activity per week,
 * plus muscle-strengthening on 2+ days). For weight loss, strength training helps keep muscle
 * while eating less; the main sport provides most of the cardio.
 */
export function generatePlan(p: PlanInput): WeeklyPlan {
  const days = DAY_PATTERNS[Math.min(6, Math.max(2, p.daysPerWeek))];
  const isStrengthMain = p.mainType === 'strength';
  const strengthCount = isStrengthMain ? 0 : p.goal === 'gain' ? Math.min(3, days.length - 1) : days.length >= 4 ? 2 : 1;
  const mainCount = days.length - strengthCount;

  // Interleave: main, strength, main, strength … then fill with main.
  const order: ('main' | 'strength')[] = [];
  let m = mainCount;
  let s = strengthCount;
  while (m > 0 || s > 0) {
    if (m > 0) {
      order.push('main');
      m--;
    }
    if (s > 0) {
      order.push('strength');
      s--;
    }
  }

  const strengthTitles = p.goal === 'gain' ? ['上肢训练', '下肢训练', '全身训练'] : ['全身训练 A', '全身训练 B', '全身训练 C'];
  const titleFor = (intensity: Intensity): string => {
    if (p.mainType === 'other') return p.mainTitle || '运动';
    const t: Partial<Record<WorkoutType, [string, string]>> = {
      basketball: ['篮球比赛 / 斗牛', '篮球练习'],
      running: ['间歇跑', '慢跑'],
      swimming: ['快游', '慢游'],
      cycling: ['骑行（用力）', '骑行'],
      walking: ['快走', '散步'],
    };
    const pair = t[p.mainType];
    return pair ? (intensity === 'vigorous' ? pair[0] : pair[1]) : '';
  };
  const plan: WeeklyPlan = Array.from({ length: 7 }, () => []);
  let si = 0;
  let mi = 0;
  days.forEach((d, i) => {
    if (order[i] === 'strength') {
      plan[d].push(item('strength', strengthTitles[si++ % strengthTitles.length], 45, 'moderate'));
    } else {
      const titles = isStrengthMain ? ['上肢训练', '下肢训练', '全身训练', '推 Push', '拉 Pull', '腿日'] : null;
      const intensity: Intensity = mi % 2 === 0 ? 'vigorous' : 'moderate';
      plan[d].push(item(p.mainType, titles ? titles[mi % titles.length] : titleFor(intensity), p.sessionMin, isStrengthMain ? 'moderate' : intensity));
      mi++;
    }
  });

  // Weight loss: add an easy walk on one rest day for extra daily movement.
  if (p.goal === 'lose' && days.length < 6) {
    const rest = [6, 4, 2, 3].find((d) => !days.includes(d));
    if (rest !== undefined) plan[rest].push(item('walking', '快走', 30, 'vigorous'));
  }
  return plan;
}

export const WEEKDAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
