import type { Intensity, WorkoutType } from '../types';

/**
 * MET values from the 2024 Adult Compendium of Physical Activities (https://pacompendium.com).
 * Each entry: [light, moderate, vigorous] with the Compendium codes used.
 */
type Mets = readonly [number, number, number];

export const TYPE_METS: Record<Exclude<WorkoutType, 'other'>, { mets: Mets; note: string }> = {
  // 15070 shooting baskets 5.0 · 15050 non-game 6.0 · 15040 game 8.0
  basketball: { mets: [5.0, 6.0, 8.0], note: '投篮练习 / 随便打 / 比赛' },
  // 02054 multiple exercises 8-15 reps 3.5 · 02052 squats/deadlift 5.0 · 02050 vigorous 6.0
  strength: { mets: [3.5, 5.0, 6.0], note: '一般器械 / 大重量复合动作 / 高强度' },
  // 12020 jogging 7.5 · 12050 6-6.3 mph 9.3 · 12070 7 mph 11.0
  running: { mets: [7.5, 9.3, 11.0], note: '慢跑 / 约 10 km/h / 约 11 km/h' },
  // 17160 pleasure 3.5 · 17190 moderate 3.8 · 17200 brisk 4.8
  walking: { mets: [3.5, 3.8, 4.8], note: '散步 / 一般速度 / 快走' },
  // 01015 easy 4.3 · 01016 moderate 7.0 · 01017 vigorous 9.0
  cycling: { mets: [4.3, 7.0, 9.0], note: '轻松 / 中等 / 用力' },
  // 18240 freestyle slow 5.8 · 18290 crawl medium 8.0 · 18230 freestyle fast 9.8
  swimming: { mets: [5.8, 8.0, 9.8], note: '慢游 / 中速 / 快游' },
};

/** For type "other": matched against the activity name. Activities without a Compendium entry are left out. */
export const OTHER_METS: { match: RegExp; mets: Mets }[] = [
  { match: /羽毛球|badminton/i, mets: [5.5, 7.0, 9.0] }, // 15030, 15020, 15025
  { match: /futsal|室内足球/i, mets: [7.8, 7.8, 7.8] }, // 15195
  { match: /足球|soccer|football/i, mets: [7.0, 7.0, 9.5] }, // 15610, 15605
  { match: /乒乓|table tennis|ping ?pong/i, mets: [4.0, 4.0, 4.0] }, // 15660
  { match: /网球|tennis/i, mets: [4.5, 6.8, 8.0] }, // 15685, 15675, 15676
  { match: /排球|volleyball/i, mets: [3.0, 4.0, 6.0] }, // 15720, 15710, 15711
  { match: /瑜伽|yoga/i, mets: [2.3, 4.0, 8.0] }, // 02150, 02160, 02153
  { match: /普拉提|pilates/i, mets: [2.8, 2.8, 2.8] }, // 02105
  { match: /徒步|爬山|hiking|hike/i, mets: [5.3, 6.0, 7.0] }, // 17082, 17080, 17035
  { match: /跳绳|rope/i, mets: [11.0, 11.8, 11.8] }, // 02068, 15551
  { match: /泰拳|muay|kick ?box|武术|martial/i, mets: [5.3, 7.3, 10.3] }, // 15425, 15457, 15430
  { match: /拳击|boxing/i, mets: [5.8, 7.8, 10.8] }, // 15110, 15120, 15118
  { match: /zumba|尊巴/i, mets: [5.5, 6.5, 6.5] }, // 02315, 02310
  { match: /hiit|间歇/i, mets: [7.0, 7.0, 11.0] }, // 02210, 02214
  { match: /跳舞|舞|dance|有氧操|aerobic/i, mets: [4.8, 7.3, 8.0] }, // 02005, 02000, 02006
];

const IDX: Record<Intensity, 0 | 1 | 2> = { light: 0, moderate: 1, vigorous: 2 };

export const INTENSITY_LABELS: Record<Intensity, string> = { light: '轻松', moderate: '中等', vigorous: '激烈' };

/** MET for a workout, or null when there is no standard value (e.g. sepak takraw, pickleball). */
export function metFor(type: WorkoutType, title: string, intensity: Intensity): number | null {
  if (type !== 'other') return TYPE_METS[type].mets[IDX[intensity]];
  const hit = OTHER_METS.find((o) => o.match.test(title));
  return hit ? hit.mets[IDX[intensity]] : null;
}
