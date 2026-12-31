'use client';
import { useState } from 'react';
import { categories, metricIds, metrics, type CategoryId, type MetricId } from '@/core/metrics';
import type { Tile, ViewId } from '@/core/types';
import { homeGroup, metricViews, otherViews, views } from '@/widgets/registry';

const makeTile = (view: ViewId, metric?: MetricId): Tile => ({ id: crypto.randomUUID(), group: homeGroup(view, metric), view, metric, size: views[view].sizes[0], tone: 'panel' });

/** The module picker: choose a category, then how to show one of its metrics. */
export function Library({ onAdd, onReset, onDone }: { onAdd: (tile: Tile) => void; onReset: () => void; onDone: () => void }) {
  const [category, setCategory] = useState<CategoryId | 'other'>('recovery');
  const [added, setAdded] = useState('');
  const add = (tile: Tile, name: string) => { onAdd(tile); setAdded(`${name} added`); };
  return (
    <aside className="library" aria-label="Add modules">
      <header>
        <h2>Add modules</h2>
        <span aria-live="polite">{added || 'Drag tiles to reorder or switch sides'}</span>
        <button onClick={onReset}>Reset layout</button>
        <button className="primary" onClick={onDone}>Done</button>
      </header>
      <div className="tabs" role="group" aria-label="Category">
        {[...Object.entries(categories), ['other', 'Other']].map(([id, label]) => (
          <button key={id} aria-pressed={id === category} onClick={() => setCategory(id as CategoryId)}>{label}</button>
        ))}
      </div>
      <ul>
        {category === 'other'
          ? otherViews.map((v) => <li key={v}><b>{views[v].label}</b><button onClick={() => add(makeTile(v), views[v].label)}>+ Add</button></li>)
          : metricIds.filter((id) => metrics[id].category === category).map((id) => (
            <li key={id} style={{ '--hue': `var(--${category})` } as React.CSSProperties}>
              <b>{metrics[id].label}</b>
              {metricViews.filter((v) => views[v].accepts!(id)).map((v) => (
                <button key={v} aria-label={`Add ${metrics[id].label} ${views[v].label}`} onClick={() => add(makeTile(v, id), `${metrics[id].label} ${views[v].label}`)}>+ {views[v].label}</button>
              ))}
            </li>
          ))}
      </ul>
    </aside>
  );
}
