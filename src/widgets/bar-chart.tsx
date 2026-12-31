'use client';
import { useState } from 'react';
import type { Bucket } from '@/core/aggregate';

interface Props {
  bars: Bucket[];
  format: (value: number | null) => string;
  /** The bar drawn in the category color. A hovered bar turns the accent color instead. */
  highlight: number;
  /** Whether the highlighted bar shows its label without being hovered. */
  labeled?: boolean;
}

export function BarChart({ bars, format, highlight, labeled }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...bars.map((b) => b.value ?? 0));
  const shown = active ?? highlight;
  return (
    <ul className="bars" onPointerLeave={() => setActive(null)}>
      {bars.map((bar, i) => (
        <li key={bar.start} tabIndex={0} aria-label={`${bar.label}: ${format(bar.value)}`} data-on={i === highlight || undefined} data-active={i === active || undefined}
          onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
          <div className="bar-plot">
            {i === shown && (labeled || active !== null) && (
              <p data-side={i >= bars.length / 2 ? 'end' : 'start'}><b>{format(bar.value)}</b><span>{bar.label}</span></p>
            )}
            <i style={{ height: `${max ? ((bar.value ?? 0) / max) * 100 : 0}%` }} />
          </div>
          <small>{bar.tick}</small>
        </li>
      ))}
    </ul>
  );
}
