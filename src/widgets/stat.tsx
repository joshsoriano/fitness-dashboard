import { Figure, Head, viewMetric, type WidgetProps } from './shared';

/** One number. The tall size adds the recent average underneath. */
export function Stat({ tile, snapshot }: WidgetProps) {
  const view = viewMetric(tile.metric!, snapshot);
  return (
    <>
      <Head title={view.title} />
      <Figure view={view} />
      {tile.size !== '1x1' && <footer className="foot"><span>4-week average</span><span>{view.average} {view.unit}</span></footer>}
    </>
  );
}
