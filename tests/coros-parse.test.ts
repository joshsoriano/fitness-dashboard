import { describe, expect, it } from 'vitest';
import { chunks, clock, hours, parseDaily, parseDetail, parseFitness, parseHrv, parseHrvLabel, parseLoadLabel, parsePredictions, parseRecovery, parseRecoveryLabel, parseSleep, parseWorkouts } from '@/sources/coros/parse';

// Made-up reports in the format COROS uses. No real data belongs in this file.
const value = (samples: { metric: string; date: string; value: number }[], metric: string, date: string) => samples.find((s) => s.metric === metric && s.date === date)?.value;

describe('COROS reports', () => {
  it('reads durations', () => {
    expect([hours('7h 30min'), hours('45 min'), hours('4h 15min (incl. naps)'), hours('No data'), clock('33:02'), clock('1:30:00')]).toEqual([7.5, 0.75, 4.25, null, 1982, 5400]);
  });

  it('reads sleep in both the older and newer layouts', () => {
    const samples = parseSleep(`Sleep Overview
========================
Note: each record below is dated by its wake-up day.

2030-01-01
Sleep Score: 70
Main Sleep: 8h 0min
Awake Time: 30 min

2030-01-02
Sleep Score: -1
Sleep detail for this day is not available yet.

2030-01-03
Sleep Score: 81
Daily Sleep: 7h 15min (incl. naps)
Main Sleep (asleep): 6h 45min
Main Sleep Period (incl. awake): 7h 15min
Awake Time: 30 min
Main Sleep Window: 2030-01-02 23:00 - 2030-01-03 06:15`);
    expect(value(samples, 'sleep_hours', '2030-01-01')).toBe(7.5);
    expect(value(samples, 'sleep_hours', '2030-01-03')).toBe(6.75);
    expect(samples.filter((s) => s.date === '2030-01-02')).toEqual([]);
    expect(value(samples, 'sleep_score', '2030-01-03')).toBe(81);
  });

  it('uses the official HRV average and ignores raw points', () => {
    const samples = parseHrv(`HRV Assessment
2030-01-03:
  HRV Avg: 61 ms — Normal
  Baseline: 57 ms
2030-01-02:
  No data

Sleep HRV Time Series
2030-01-03:
  timestamp=1893628800, timezone=-20, hrv=99 ms, status=4`);
    expect(samples).toEqual([{ metric: 'hrv', date: '2030-01-03', value: 61 }]);
  });

  it('reads daily health and skips missing values', () => {
    const samples = parseDaily(`Daily Health Data | Resting HR (current): 40 bpm

--- 20300102 ---
Steps: 12,345 | Calories: 1,020 kcal | Exercise: 1h 5min
Average Stress: 25
Test RHR: 48 bpm
Sleep Summary: (Score: 80)
  Total: 7h 0min | Deep: 1h 30min | Light: 4h 0min | REM: 1h 0min | Awake: 30 min

--- 20300101 ---
Average Stress: No data
Test RHR: No data`);
    expect(Object.fromEntries(samples.map((s) => [s.metric, s.value]))).toEqual({ steps: 12345, calories: 1020, stress: 25, resting_hr: 48, deep_sleep: 1.5 });
  });

  it('reads fitness, recovery and predictions', () => {
    const fitness = parseFitness('EvoLab\n2030-01-02: VO2max 50, running level 70.5, threshold pace 5:00 /km, load 6-week 41, load 7-day 30, ratio 0.7\n2030-01-01: load 6-week 40, load 7-day 20, ratio 0.5');
    expect([value(fitness, 'vo2max', '2030-01-02'), value(fitness, 'vo2max', '2030-01-01'), value(fitness, 'base_fitness', '2030-01-01')]).toEqual([50, undefined, 40]);
    expect(parseRecovery('Recovery\n2030-01-02: 96 %')).toEqual([{ metric: 'recovery', date: '2030-01-02', value: 96 }]);
    const races = parsePredictions('5 km Prediction: 25:00\n10 km Prediction: 52:00\nHalf Marathon Prediction: 1:56:00\nMarathon Prediction: 4:05:00', '2030-01-02');
    expect(races.map((s) => s.value)).toEqual([1500, 3120, 6960, 14700]);
  });

  it('reads the newest label and ignores anything that is not one', () => {
    expect(parseHrvLabel('2030-01-02:\n  HRV Avg: 61 ms — Normal\n2030-01-03:\n  HRV Avg: 75 ms — Above normal\n2030-01-04:\n  No data')).toEqual({ date: '2030-01-03', text: 'Above normal' });
    expect(parseLoadLabel('2030-01-03\nComment: Optimized\nLoad Ratio: 1.10\n\n2030-01-02\nComment: Maintaining')).toEqual({ date: '2030-01-03', text: 'Optimized' });
    expect(parseRecoveryLabel('Recovery: 90%\nLevel: Fresh', '2030-01-03')).toEqual({ date: '2030-01-03', text: 'Fresh' });
    expect([parseHrvLabel('No data'), parseLoadLabel('2030-01-03\nComment: No data'), parseRecoveryLabel('Level: 42% <b>', '2030-01-03')]).toEqual([undefined, undefined, undefined]);
  });

  it('reads workouts without keeping where they happened', () => {
    const workouts = parseWorkouts(`Sport Records (3 records)
========================

1. Trail Run — 2030-01-03
   Location: Secret Park Run
   Start Coordinates: 12.345678, -98.765432
   Duration: 1:00:00 | Distance: 10.50 km
   LabelId: 111 | SportType: 102

2. Strength — 2030-01-02
   Duration: 45:00 | Sets: 12
   LabelId: 222 | SportType: 402

3. Indoor Row — 2030-01-01
   Duration: 10:00 | Distance: 800 m
   LabelId: 333 | SportType: 701`);
    expect(workouts.map((w) => [w.id, w.isRun, w.distanceKm, w.hours])).toEqual([['111', true, 10.5, 1], ['222', false, null, 0.75], ['333', false, 0.8, 1 / 6]]);
    expect(JSON.stringify(workouts)).not.toMatch(/Secret|12\.345/);
    expect(parseDetail('Elevation Gain / Loss: 120 m / 118 m\nTraining Load: 95')).toEqual({ load: 95, elevation: 120 });
    expect(parseDetail('Sets: 12')).toEqual({ load: null, elevation: null });
  });

  it('splits long periods without gaps', () => {
    expect(chunks('2030-01-01', '2030-01-25', 10)).toEqual([
      { startDate: '20300101', endDate: '20300110' }, { startDate: '20300111', endDate: '20300120' }, { startDate: '20300121', endDate: '20300125' },
    ]);
  });
});
