'use client';
import { useState } from 'react';
import { user } from '@/config/user';
import { insights } from '@/core/insights';
import { goalOf, type WidgetProps } from './shared';

export function Insights({ snapshot }: WidgetProps) {
  const [index, setIndex] = useState(0);
  const cards = insights(snapshot, { units: user.units, weekStartsOn: user.weekStartsOn, goalOf });
  const card = cards[index % Math.max(1, cards.length)] ?? { title: 'No insights yet', body: 'These appear once there is about a week of data.' };
  return (
    <div className="insight">
      <svg viewBox="0 0 160 160" preserveAspectRatio="xMaxYMin meet" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="150" cy="10" r="140" /><path d="M51 0v109h109M51 109 106 0" />
      </svg>
      <div aria-live="polite"><h2>{card.title}</h2><p>{card.body}</p></div>
      <nav aria-label="Insights">
        {cards.map((c, i) => <button key={c.title} aria-label={c.title} aria-current={i === index || undefined} onClick={() => setIndex(i)} />)}
      </nav>
    </div>
  );
}
