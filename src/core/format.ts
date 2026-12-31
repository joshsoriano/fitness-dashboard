import type { Metric } from './metrics';

type Units = 'imperial' | 'metric';

export const unitLabel = (metric: Metric, units: Units): string =>
  metric.unit === 'time' || metric.unit === 'hm' ? '' : units === 'imperial' && metric.unit === 'km' ? 'mi' : units === 'imperial' && metric.unit === 'm' ? 'ft' : metric.unit;

export const convert = (value: number, metric: Metric, units: Units): number =>
  units === 'metric' ? value : metric.unit === 'km' ? value * 0.621371 : metric.unit === 'm' ? value * 3.28084 : value;

/** Seconds as m:ss, or h:mm:ss from an hour up. */
export function formatTime(seconds: number): string {
  const total = Math.round(seconds), pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(total % 60)}` : `${m}:${pad(total % 60)}`;
}

/** Hours as 5h 42m, 8h or 45m. */
export function formatDuration(hours: number): string {
  const total = Math.round(hours * 60), h = Math.floor(total / 60), m = total % 60;
  return [h ? `${h}h` : '', m || !h ? `${m}m` : ''].filter(Boolean).join(' ');
}

/** Formats a stored value for display, without its unit. */
export function formatValue(value: number | null, metric: Metric, units: Units, compact = false): string {
  if (value === null) return '--';
  if (metric.unit === 'time') return formatTime(value);
  if (metric.unit === 'hm') return formatDuration(value);
  const shown = convert(value, metric, units);
  if (compact && shown >= 10_000) return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(shown);
  const digits = shown >= 1000 ? 0 : metric.decimals;
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(shown);
}

export const formatChange = (percent: number | null): string =>
  percent === null ? '--' : `${percent >= 0 ? '+' : '-'}${Math.abs(percent).toFixed(1)}%`;
