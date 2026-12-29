import type { ISODate, TimeHM } from '../types';

/** All dates in the app are interpreted in Malaysia time. */
export const APP_TIME_ZONE = 'Asia/Kuala_Lumpur';

const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parts(d: Date) {
  const map: Record<string, string> = {};
  for (const p of partsFormatter.formatToParts(d)) map[p.type] = p.value;
  return map;
}

/** Today's date (YYYY-MM-DD) in Malaysia time. */
export function todayISO(now: Date = new Date()): ISODate {
  const p = parts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current time (HH:mm) in Malaysia time. */
export function nowTime(now: Date = new Date()): TimeHM {
  const p = parts(now);
  return `${p.hour}:${p.minute}`;
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isTimeHM(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** Pure calendar arithmetic, independent of the device time zone. */
export function addDays(date: ISODate, days: number): ISODate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(date: ISODate): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Monday of the week containing the date. */
export function startOfWeek(date: ISODate): ISODate {
  return addDays(date, -weekdayIndex(date));
}

export function startOfMonth(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: ISODate): ISODate {
  const [y, m] = date.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0));
  return d.toISOString().slice(0, 10);
}

export function daysInRange(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

const longFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const shortFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const shortYearFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const monthFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const weekdayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short' });

const asUTC = (d: ISODate) => new Date(`${d}T00:00:00Z`);

export const formatLongDate = (d: ISODate) => longFmt.format(asUTC(d));
export const formatShortDate = (d: ISODate) => shortFmt.format(asUTC(d));
export const formatMonth = (d: ISODate) => monthFmt.format(asUTC(d));
export const formatWeekday = (d: ISODate) => weekdayFmt.format(asUTC(d));
export function formatDateSmart(d: ISODate, today: ISODate = todayISO()): string {
  if (d === today) return 'Today';
  if (d === addDays(today, -1)) return 'Yesterday';
  if (d === addDays(today, 1)) return 'Tomorrow';
  return d.slice(0, 4) === today.slice(0, 4) ? `${formatWeekday(d)}, ${formatShortDate(d)}` : shortYearFmt.format(asUTC(d));
}

export function greeting(now: Date = new Date()): string {
  const h = Number(parts(now).hour);
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
