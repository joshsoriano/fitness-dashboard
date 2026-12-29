import type { Day } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
/** Calendar day of a Date in the machine's local time zone. */
export const localDay = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Day arithmetic runs in UTC so daylight saving changes can't skip or repeat a day.
const utc = (day: Day) => new Date(`${day}T00:00:00Z`);
const fromUtc = (d: Date): Day => d.toISOString().slice(0, 10);

export const addDays = (day: Day, n: number): Day => fromUtc(new Date(utc(day).getTime() + n * 86_400_000));
export const startOfWeek = (day: Day, weekStartsOn: 0 | 1): Day => addDays(day, -((utc(day).getUTCDay() - weekStartsOn + 7) % 7));
export const startOfMonth = (day: Day): Day => `${day.slice(0, 7)}-01`;
export const addMonths = (monthStart: Day, n: number): Day => {
  const d = utc(monthStart);
  return fromUtc(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
};
export const formatDay = (day: Day, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(utc(day));
