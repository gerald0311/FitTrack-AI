import { fmtNum } from '../../utils/format';

/** Human text for distance to target, e.g. "3.2 kg to lose". */
export function toTargetText(current: number | null | undefined, target: number | null | undefined): string | null {
  if (current == null || target == null) return null;
  const d = Math.round((current - target) * 10) / 10;
  if (Math.abs(d) < 0.05) return 'Target reached';
  return d > 0 ? `${fmtNum(d, 1)} kg to lose` : `${fmtNum(-d, 1)} kg to gain`;
}

/** Tailwind colour for a weight change relative to the user's direction of travel. */
export function changeColor(change: number | null, current?: number | null, target?: number | null): string {
  if (change === null || Math.abs(change) < 0.05) return 'text-muted';
  if (current == null || target == null) return 'text-white';
  const wantsDown = current > target || (current === target && change > 0);
  const good = wantsDown ? change < 0 : change > 0;
  return good ? 'text-accent' : 'text-rose-300';
}
