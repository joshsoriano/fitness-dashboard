import type { Activity, Sample } from '@/core/types';

/** Connects one COROS tool to the dashboard's metrics. */
export interface ToolMapping {
  tool: string;
  args: (range: { since: string; today: string }) => Record<string, unknown>;
  parse: (result: unknown) => { samples?: Sample[]; activities?: Activity[] };
}

/**
 * COROS only reveals its tool names and response formats after sign-in, so this
 * starts empty. Once connected, the tools it offers are saved to
 * data/coros-tools.json. Use that file to fill this in, for example:
 *
 *   { tool: '<sleep tool>', args: ({ since, today }) => ({ ... }),
 *     parse: (r) => ({ samples: r.days.map((d) => ({ metric: 'sleep_hours', date: d.date, value: d.minutes / 60 })) }) }
 *
 * Date anything measured overnight by the morning you wake up.
 */
export const mappings: ToolMapping[] = [];
