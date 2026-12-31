import { Figure, Head, viewMetric, type WidgetProps } from './shared';

/** One number with the recent average underneath. */
export function Stat({ tile, snapshot }: WidgetProps) {
  const view = viewMetric(tile.metric!, snapshot);
  return (
    <>
      <Head title={view.title} />
      <Figure view={view} />
      <footer className="foot"><span>4-week average</span><span>{view.average} {view.unit}</span></footer>
    </>
  );
}
