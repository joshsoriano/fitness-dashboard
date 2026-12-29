import type { Metric } from './metrics';

type Units = 'imperial' | 'metric';

export const unitLabel = (metric: Metric, units: Units): string =>
  units === 'imperial' && metric.unit === 'km' ? 'mi' : units === 'imperial' && metric.unit === 'm' ? 'ft' : metric.unit;

export const convert = (value: number, metric: Metric, units: Units): number =>
  units === 'metric' ? value : metric.unit === 'km' ? value * 0.621371 : metric.unit === 'm' ? value * 3.28084 : value;

/** Formats a stored value for display, without its unit. */
export function formatValue(value: number | null, metric: Metric, units: Units, compact = false): string {
  if (value === null) return '--';
  const shown = convert(value, metric, units);
  if (compact && shown >= 10_000) return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(shown);
  const digits = shown >= 1000 ? 0 : metric.decimals;
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(shown);
}

export const formatChange = (percent: number | null): string =>
  percent === null ? '--' : `${percent >= 0 ? '+' : '-'}${Math.abs(percent).toFixed(1)}%`;
