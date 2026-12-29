import { combine, fourWeekAverage, headline } from './aggregate';
import { addDays } from './dates';
import { formatValue, unitLabel } from './format';
import { metricOf, type MetricId } from './metrics';
import type { Snapshot } from './types';

export interface Insight { title: string; body: string }
interface Options { units: 'imperial' | 'metric'; weekStartsOn: 0 | 1; goalOf: (id: MetricId) => number | undefined }

const direction = (percent: number) => (Math.abs(percent) < 2 ? 'steady' : percent > 0 ? 'up' : 'down');

/** Plain descriptions of recent numbers. Each rule states what was compared and drops out when data is missing. */
export function insights(snapshot: Snapshot, { units, weekStartsOn, goalOf }: Options): Insight[] {
  const { today } = snapshot;
  const show = (id: MetricId, value: number) => `${formatValue(value, metricOf(id), units)} ${unitLabel(metricOf(id), units)}`.trim();
  const average = (id: MetricId, days: number) => combine((snapshot.series[id] ?? []).filter((p) => p.date > addDays(today, -days)), 'avg');
  const cards: Insight[] = [];

  for (const id of ['hrv', 'resting_hr'] as const) {
    const week = average(id, 7), month = average(id, 30);
    if (week === null || !month) continue;
    const percent = ((week - month) / month) * 100;
    cards.push({ title: `${metricOf(id).label} ${direction(percent)}`, body: `7-day average is ${show(id, week)}. Your 30-day average is ${show(id, month)}.` });
  }

  const sleep = average('sleep_hours', 7), sleepGoal = goalOf('sleep_hours');
  if (sleep !== null && sleepGoal) {
    const gap = sleepGoal - sleep;
    cards.push({
      title: gap > 0.05 ? 'Sleep under goal' : 'Sleep goal met',
      body: `You averaged ${show('sleep_hours', sleep)} over 7 days, against a goal of ${show('sleep_hours', sleepGoal)}.`,
    });
  }

  for (const id of ['training_load', 'run_distance'] as const) {
    const metric = metricOf(id), series = snapshot.series[id] ?? [];
    const now = headline(series, metric, today, weekStartsOn).value, usual = fourWeekAverage(series, metric, today, weekStartsOn);
    if (now === null || !usual) continue;
    cards.push({ title: `${metric.label} this week`, body: `${show(id, now)} so far. Your last four weeks averaged ${show(id, usual)}.` });
  }
  return cards;
}
