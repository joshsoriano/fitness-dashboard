'use client';
import { useState } from 'react';
import { groups } from '@/config/layout';
import { placeTile } from '@/core/arrange';
import { metrics } from '@/core/metrics';
import type { GroupId, Size, Snapshot, Tile, Tone } from '@/core/types';
import { libraryCount, views } from '@/widgets/registry';
import { categoryColor } from '@/widgets/shared';
import { Library } from './library';

const tones: Tone[] = ['panel', 'accent', 'raised'];
const cycle = <T,>(list: readonly T[], current: T): T => list[(list.indexOf(current) + 1) % list.length]!;

export function Dashboard({ snapshot, initialLayout }: { snapshot: Snapshot; initialLayout: Tile[] }) {
  const [layout, setLayout] = useState(initialLayout);
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function store(method: 'PUT' | 'DELETE', next?: Tile[]) {
    if (next) setLayout(next);
    try {
      const response = await fetch('/api/layout', { method, headers: { 'Content-Type': 'application/json' }, body: next && JSON.stringify(next) });
      if (!response.ok) throw new Error();
      if (!next) setLayout(await response.json());
      setError('');
    } catch {
      setError('Changes could not be saved. Check that the app is still running.');
    }
  }
  const save = (next: Tile[]) => store('PUT', next);
  const change = (id: string, patch: Partial<Tile>) => save(layout.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const place = (id: string, group: GroupId, index: number) => save(placeTile(layout, id, group, index));

  const renderTile = (tile: Tile, i: number, siblings: Tile[]) => {
    const { Component, sizes, label } = views[tile.view];
    const name = tile.metric ? `${metrics[tile.metric].label} ${label}` : label;
    const other = groups.find((g) => g.id !== tile.group)!;
    return (
      <section key={tile.id} className="tile" data-size={tile.size} data-tone={tile.tone} aria-label={name}
        style={{ '--hue': categoryColor(tile.metric) } as React.CSSProperties}
        draggable={editing} data-dragging={dragging === tile.id || undefined}
        onDragStart={() => setDragging(tile.id)} onDragEnd={() => setDragging(null)}
        onDrop={(e) => { e.stopPropagation(); if (dragging && dragging !== tile.id) place(dragging, tile.group, i); }}>
        <div className="tile-body" inert={editing}>
          <Component tile={tile} snapshot={snapshot} moduleCount={`${layout.length} / ${libraryCount}`} onCustomize={() => setEditing(true)} />
        </div>
        {editing && (
          <div className="tile-tools" role="group" aria-label={`Edit ${name}`}>
            <button onClick={() => place(tile.id, tile.group, i - 1)} disabled={i === 0} aria-label={`Move ${name} earlier`}>←</button>
            <button onClick={() => place(tile.id, tile.group, i + 1)} disabled={i === siblings.length - 1} aria-label={`Move ${name} later`}>→</button>
            <button onClick={() => place(tile.id, other.id, Infinity)} aria-label={`Move ${name} to ${other.label}`} title={`Move to ${other.label}`}>⇄</button>
            {sizes.length > 1 && <button onClick={() => change(tile.id, { size: cycle<Size>(sizes, tile.size) })}>Size</button>}
            <button onClick={() => change(tile.id, { tone: cycle(tones, tile.tone) })}>Color</button>
            <button onClick={() => save(layout.filter((t) => t.id !== tile.id))} aria-label={`Remove ${name}`}>×</button>
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <main className="groups" data-editing={editing || undefined}>
        {groups.map((group) => (
          <section key={group.id} className="group" aria-labelledby={`group-${group.id}`}
            onDragOver={(e) => dragging && e.preventDefault()} onDrop={() => dragging && place(dragging, group.id, Infinity)}>
            <h2 id={`group-${group.id}`}>{group.label}</h2>
            <div className="grid">{layout.filter((t) => t.group === group.id).map(renderTile)}</div>
          </section>
        ))}
      </main>
      {!editing && !layout.some((t) => t.view === 'customize') && <button className="edit-fallback" onClick={() => setEditing(true)}>Customize</button>}
      {editing && <Library onAdd={(tile) => save([...layout, tile])} onReset={() => store('DELETE')} onDone={() => setEditing(false)} />}
      {error && <p className="toast" role="alert">{error}</p>}
    </>
  );
}
