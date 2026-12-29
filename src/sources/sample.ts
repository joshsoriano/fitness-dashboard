import { addDays } from '@/core/dates';
import { metricIds, type MetricId } from '@/core/metrics';
import type { Activity, Day, Point } from '@/core/types';

/** Small seeded generator, so the sample data is the same on every load. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleRoute(rand: () => number): [number, number][] {
  const waves = [1, 2, 3, 4, 5].map((n) => ({ n, size: (rand() * 0.55) / n, shift: rand() * Math.PI * 2 }));
  const points = Array.from({ length: 81 }, (_, i) => {
    const angle = (i / 80) * Math.PI * 2;
    const radius = 1 + waves.reduce((sum, w) => sum + w.size * Math.sin(w.n * angle + w.shift), 0);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8] as const;
  });
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, span = Math.max(w, h);
  return points.map(([x, y]) => [((x - x0 - w / 2) / span) * 100 + 50, ((y - y0 - h / 2) / span) * 100 + 50]);
}

/** A year of made-up but plausible data, shown until a real source has synced. */
export function sampleData(today: Day): { series: Record<MetricId, Point[]>; activities: Activity[] } {
  const rand = random(42);
  const noise = (size: number) => (rand() + rand() - 1) * size;
  const series = Object.fromEntries(metricIds.map((id) => [id, []])) as unknown as Record<MetricId, Point[]>;
  const activities: Activity[] = [];
  const days = 400;
  let base = 42; // long-term average of daily load

  for (let i = 0; i < days; i++) {
    const date = addDays(today, i - days + 1);
    const season = Math.sin((i / days) * Math.PI * 1.6); // training builds, peaks, then eases
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const put = (id: MetricId, value: number) => series[id].push({ date, value });

    const long = weekday === 6;
    const trains = long || (weekday !== 5 && rand() < 0.62);
    let km = 0, runKm = 0, minutes = 0;
    if (trains) {
      const roll = rand();
      const sport = long || roll < 0.7 ? 'Run' : roll < 0.87 ? 'Ride' : 'Strength';
      km = sport === 'Run' ? (long ? 15 : 7.5) + season * 3 + noise(2.5) : sport === 'Ride' ? 24 + noise(8) : 0;
      if (sport === 'Run') runKm = km;
      minutes = sport === 'Run' ? km * 5.7 : sport === 'Ride' ? km * 2.4 : 45;
      activities.unshift({
        id: `sample-${i}`, sport, date, minutes: Math.round(minutes), distanceKm: km || null,
        name: sport === 'Strength' ? 'Gym session' : long ? 'Long run' : sport === 'Run' ? 'Easy run' : 'Road ride',
        route: sport === 'Strength' ? null : sampleRoute(rand),
      });
    }
    put('workouts', trains ? 1 : 0);
    put('distance', km);
    put('run_distance', runKm);
    put('active_hours', minutes / 60);
    put('elevation', km * (8 + noise(4)));
    const load = minutes * (1.7 + noise(0.4));
    base += (load - base) / 42;
    put('training_load', load);
    put('base_fitness', base);
    const fiveK = 1510 - base * 3.2;
    put('race_5k', fiveK);
    put('race_10k', fiveK * 2.09);
    put('race_half', fiveK * 4.63);
    put('race_marathon', fiveK * 9.75);
    const sleep = 7.3 + noise(1.3);
    put('sleep_hours', sleep);
    put('sleep_score', Math.min(100, 80 + (sleep - 7.3) * 11 + noise(6)));
    put('deep_sleep', 1.3 + noise(0.45));
    put('recovery', Math.min(100, Math.max(20, 78 - (long ? 18 : 0) + noise(20))));
    put('hrv', 58 + season * 5 + noise(10));
    put('resting_hr', 51 - season * 3 + noise(4));
    put('stress', 32 + noise(14));
    put('vo2max', 49 + season * 3);
    put('steps', 6800 + km * 420 + noise(3200));
    put('calories', 2150 + minutes * 9 + noise(220));
  }
  return { series, activities: activities.slice(0, 60) };
}
