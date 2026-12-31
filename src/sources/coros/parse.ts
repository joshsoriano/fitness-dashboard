import { addDays } from '@/core/dates';
import type { MetricId } from '@/core/metrics';
import type { Day, Label, Sample } from '@/core/types';
import type { Workout } from '../workouts';

/**
 * COROS answers in plain text written for people. These functions turn each
 * report into samples. Anything missing, or marked "No data", is skipped.
 */

const num = (text: string | undefined): number | null => (text === undefined ? null : Number(text.replaceAll(',', '')));

/** "7h 56min", "26 min" or "8h" in hours. */
export function hours(text: string | undefined): number | null {
  const match = text?.match(/^(?:(\d+)h)?\s*(?:(\d+)\s?min)?/);
  return match && (match[1] || match[2]) ? Number(match[1] ?? 0) + Number(match[2] ?? 0) / 60 : null;
}

/** "33:02" or "1:54:22" in seconds. */
export function clock(text: string | undefined): number | null {
  return text ? text.split(':').reduce((total, part) => total * 60 + Number(part), 0) : null;
}

function collect() {
  const samples: Sample[] = [];
  return { samples, add: (metric: MetricId, date: Day, value: number | null) => { if (value !== null && Number.isFinite(value)) samples.push({ metric, date, value }); } };
}

/** Splits a report into one block of text per day. */
function byDay(text: string, heading: RegExp): [Day, string][] {
  const parts = text.split(heading);
  const days: [Day, string][] = [];
  for (let i = 1; i < parts.length; i += 2) days.push([parts[i]!.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'), parts[i + 1] ?? '']);
  return days;
}

export function parseSleep(text: string): Sample[] {
  const { samples, add } = collect();
  for (const [date, block] of byDay(text, /^(\d{4}-\d\d-\d\d)$/m)) {
    const score = num(block.match(/^Sleep Score: (-?\d+)/m)?.[1]);
    add('sleep_score', date, score !== null && score > 0 ? score : null); // negative means not scored
    const asleep = hours(block.match(/^Main Sleep \(asleep\): (.+)/m)?.[1]);
    // Older nights give only the time in bed, so take the awake time off.
    const inBed = hours(block.match(/^Main Sleep: (.+)/m)?.[1]);
    const awake = hours(block.match(/^Awake Time: (.+)/m)?.[1]) ?? 0;
    add('sleep_hours', date, asleep ?? (inBed === null ? null : inBed - awake));
  }
  return samples;
}

export function parseHrv(text: string): Sample[] {
  const { samples, add } = collect();
  for (const match of text.matchAll(/^(\d{4}-\d\d-\d\d):\n\s+HRV Avg: (\d+) ms/gm)) add('hrv', match[1]!, num(match[2]));
  return samples;
}

export function parseDaily(text: string): Sample[] {
  const { samples, add } = collect();
  for (const [date, block] of byDay(text, /^--- (\d{8}) ---$/m)) {
    add('steps', date, num(block.match(/^Steps: ([\d,]+)/m)?.[1]));
    add('calories', date, num(block.match(/^Steps:.*Calories: ([\d,]+)/m)?.[1]));
    add('stress', date, num(block.match(/^Average Stress: (\d+)/m)?.[1]));
    add('resting_hr', date, num(block.match(/^Test RHR: (\d+)/m)?.[1]));
    add('deep_sleep', date, hours(block.match(/\bDeep: ([^|\n]+)/)?.[1]));
  }
  return samples;
}

export function parseFitness(text: string): Sample[] {
  const { samples, add } = collect();
  for (const [, date, line] of text.matchAll(/^(\d{4}-\d\d-\d\d): (.+)$/gm)) {
    add('vo2max', date!, num(line!.match(/VO2max ([\d.]+)/)?.[1]));
    add('base_fitness', date!, num(line!.match(/load 6-week ([\d.]+)/)?.[1]));
  }
  return samples;
}

export function parseRecovery(text: string): Sample[] {
  const { samples, add } = collect();
  for (const [, date, value] of text.matchAll(/^(\d{4}-\d\d-\d\d): (\d+) ?%/gm)) add('recovery', date!, num(value));
  return samples;
}

/** Race predictions come without a date: they are only ever the current ones. */
export function parsePredictions(text: string, today: Day): Sample[] {
  const { samples, add } = collect();
  const races: [MetricId, string][] = [['race_5k', '5 km'], ['race_10k', '10 km'], ['race_half', 'Half Marathon'], ['race_marathon', 'Marathon']];
  for (const [metric, name] of races) add(metric, today, clock(text.match(new RegExp(`^${name} Prediction: ([\\d:]+)`, 'm'))?.[1]));
  return samples;
}

/** COROS's own word for a value. Anything that isn't a short word or two is ignored. */
const label = (date: Day | undefined, text: string | undefined): Label | undefined => {
  const word = text?.trim();
  return date && word && /^[\p{L} -]{2,24}$/u.test(word) && !/^no data$/i.test(word) ? { date, text: word } : undefined;
};
const latest = (matches: Iterable<RegExpMatchArray>) => {
  const last = [...matches].sort((a, b) => a[1]!.localeCompare(b[1]!)).at(-1);
  return label(last?.[1], last?.[2]);
};

export const parseHrvLabel = (text: string) => latest(text.matchAll(/^(\d{4}-\d\d-\d\d):\n\s+HRV Avg: \d+ ms — (.+)$/gm));
export const parseLoadLabel = (text: string) => latest(text.matchAll(/^(\d{4}-\d\d-\d\d)\nComment: (.+)$/gm));
/** The current recovery level comes without a date. */
export const parseRecoveryLabel = (text: string, today: Day) => label(today, text.match(/^Level: (.+)$/m)?.[1]);

const RUNS = new Set([100, 101, 102, 103]); // outdoor, indoor, trail, track

export interface CorosWorkout extends Workout { sportType: number }

/** Locations and coordinates in the report are deliberately left behind. */
export function parseWorkouts(text: string): CorosWorkout[] {
  const parts = text.split(/^\d+\. (.+) — (\d{4}-\d\d-\d\d)$/m);
  const workouts: CorosWorkout[] = [];
  for (let i = 1; i < parts.length; i += 3) {
    const block = parts[i + 2]!;
    const id = block.match(/LabelId: (\d+)/)?.[1], sportType = Number(block.match(/SportType: (\d+)/)?.[1]);
    if (!id) continue;
    const distance = block.match(/Distance: ([\d.,]+) (km|m)\b/);
    const km = distance ? num(distance[1])! / (distance[2] === 'm' ? 1000 : 1) : null;
    workouts.push({
      id, sportType, sport: parts[i]!, name: parts[i]!, date: parts[i + 1]!, isRun: RUNS.has(sportType),
      distanceKm: km || null, hours: (clock(block.match(/Duration: ([\d:]+)/)?.[1]) ?? 0) / 3600, route: null,
    });
  }
  return workouts;
}

export interface WorkoutDetail { load: number | null; elevation: number | null }

export const parseDetail = (text: string): WorkoutDetail => ({
  load: num(text.match(/^Training Load: ([\d,]+)/m)?.[1]),
  elevation: num(text.match(/^Elevation Gain[^:]*: ([\d,]+) m/m)?.[1]),
});

/** Cuts a period into pieces, so long histories are fetched in parallel. */
export function chunks(since: Day, today: Day, days: number): { startDate: string; endDate: string }[] {
  const compact = (day: Day) => day.replaceAll('-', '');
  const list = [];
  for (let start = since; start <= today; start = addDays(start, days)) {
    const end = addDays(start, days - 1);
    list.push({ startDate: compact(start), endDate: compact(end < today ? end : today) });
  }
  return list;
}
