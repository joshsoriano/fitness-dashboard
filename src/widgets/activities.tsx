'use client';
import Link from 'next/link';
import { useState } from 'react';
import { user } from '@/config/user';
import { formatDay } from '@/core/dates';
import { formatValue, unitLabel } from '@/core/format';
import { metrics } from '@/core/metrics';
import type { Activity } from '@/core/types';
import { Arrow, Figure, Head, viewMetric, type WidgetProps } from './shared';

const amount = (a: Activity) => (a.distanceKm ? `${formatValue(a.distanceKm, metrics.distance, user.units)} ${unitLabel(metrics.distance, user.units)}` : `${a.minutes} min`);
const describe = (a: Activity) => `${a.name}, ${amount(a)}`;

/** Weekly count plus the shapes of the latest routes. */
export function Activities({ tile, snapshot }: WidgetProps) {
  const [active, setActive] = useState<Activity | null>(null);
  const view = viewMetric(tile.metric ?? 'workouts', snapshot);
  return (
    <>
      <Head title={view.title}><Link className="round" href="/data" aria-label="See all data"><Arrow /></Link></Head>
      <Figure view={view} />
      <p className="foot"><span>{active ? describe(active) : 'Latest activities'}</span>{active && <span>{formatDay(active.date)}</span>}</p>
      <ul className="routes" onPointerLeave={() => setActive(null)}>
        {snapshot.activities.slice(0, 6).map((a) => (
          <li key={a.id} tabIndex={0} aria-label={`${describe(a)}, ${formatDay(a.date)}`} data-run={/run/i.test(a.sport) || undefined}
            onPointerEnter={() => setActive(a)} onFocus={() => setActive(a)} onBlur={() => setActive(null)}>
            {a.route
              ? <svg viewBox="-12 -12 124 124" aria-hidden="true"><polyline points={a.route.map((p) => p.join(',')).join(' ')} /></svg>
              : <span aria-hidden="true"><b>{amount(a)}</b>{a.sport}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
