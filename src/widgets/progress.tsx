import { Figure, Head, viewMetric, type WidgetProps } from './shared';

export function Progress({ tile, snapshot }: WidgetProps) {
  const view = viewMetric(tile.metric!, snapshot);
  const percent = Math.round((view.ratio ?? 0) * 100);
  return (
    <>
      <Head title={view.title}>{view.corner && <span className="muted">{view.corner}</span>}</Head>
      <Figure view={view} />
      <div className="meter" role="img" aria-label={view.goal ? `${percent}% of goal` : 'No goal set'}>
        <i style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
    </>
  );
}
