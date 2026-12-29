import { isISODate, isTimeHM } from './date';
import { parseNum } from './format';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

interface NumRule {
  required?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  label: string;
}

/** Validate a numeric text field. Returns [value, error]. */
export function checkNumber(input: string, rule: NumRule): [number | null, string | undefined] {
  const n = parseNum(input);
  if (n === null) return [null, rule.required ? `请填写${rule.label}` : undefined];
  if (Number.isNaN(n)) return [null, `${rule.label}必须是数字`];
  if (rule.integer && !Number.isInteger(n)) return [null, `${rule.label}必须是整数`];
  if (rule.min !== undefined && n < rule.min) return [null, `${rule.label}不能小于 ${rule.min}`];
  if (rule.max !== undefined && n > rule.max) return [null, `${rule.label}不能大于 ${rule.max}`];
  return [n, undefined];
}

export function checkDate(input: string): string | undefined {
  return isISODate(input) ? undefined : '请输入有效日期';
}

export function checkTime(input: string): string | undefined {
  return isTimeHM(input) ? undefined : '请输入有效时间';
}

export function checkText(input: string, label: string, max = 120, required = true): string | undefined {
  const t = input.trim();
  if (required && !t) return `请填写${label}`;
  if (t.length > max) return `${label}太长（最多 ${max} 个字）`;
  return undefined;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}

/** Limits shared by forms, services and backup validation. */
export const LIMITS = {
  weight: { min: 20, max: 400 },
  height: { min: 50, max: 260 },
  age: { min: 1, max: 120 },
  calories: { min: 0, max: 10000 },
  macro: { min: 0, max: 1000 },
  duration: { min: 1, max: 1440 },
  burned: { min: 0, max: 10000 },
  sets: { min: 0, max: 100 },
  reps: { min: 0, max: 1000 },
  liftKg: { min: 0, max: 1000 },
} as const;
