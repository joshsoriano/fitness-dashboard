import { Big, viewMetric, type WidgetProps } from './shared';

const R = 94, LENGTH = 2 * Math.PI * R;

export function Ring({ tile, snapshot }: WidgetProps) {
  const view = viewMetric(tile.metric!, snapshot);
  const share = Math.min(1, Math.max(0, view.ratio ?? 0));
  return (
    <div className="ring">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r={R} className="ring-track" />
        {share > 0 && <circle cx="100" cy="100" r={R} className="ring-fill" strokeDasharray={`${share * LENGTH} ${LENGTH}`} transform="rotate(-90 100 100)" />}
      </svg>
      <div>
        <strong><Big value={view.value} /><small>{view.unit}</small></strong>
        <h3>{view.title}</h3>
        {view.label && <span>{view.label}{view.stale && ', '}</span>}
        {(view.stale || (view.goal && !view.metric.outOf)) && <span>{view.stale ?? `Goal ${view.goal}`}</span>}
      </div>
    </div>
  );
}
