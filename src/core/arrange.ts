import type { GroupId, Tile } from './types';

/** Moves a tile to a position within a group, counted among that group's other tiles. */
export function placeTile(layout: Tile[], id: string, group: GroupId, index: number): Tile[] {
  const tile = layout.find((t) => t.id === id);
  if (!tile) return layout;
  const rest = layout.filter((t) => t.id !== id);
  const next = rest.filter((t) => t.group === group)[Math.max(0, index)];
  const at = next ? rest.indexOf(next) : rest.length;
  return [...rest.slice(0, at), { ...tile, group }, ...rest.slice(at)];
}
