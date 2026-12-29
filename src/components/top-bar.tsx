import Link from 'next/link';
import { ticker } from '@/config/layout';
import { user } from '@/config/user';
import { change } from '@/core/aggregate';
import { formatChange } from '@/core/format';
import { metricOf } from '@/core/metrics';
import type { Snapshot } from '@/core/types';
import { viewMetric } from '@/widgets/shared';

const Item = ({ label, value }: { label: string; value: string }) => <div><dt>{label}</dt><dd>{value}</dd></div>;

export function TopBar({ snapshot }: { snapshot: Snapshot }) {
  const trend = viewMetric(ticker.trend, snapshot);
  const metric = metricOf(ticker.trend);
  const connected = snapshot.sources.filter((s) => s.connected).map((s) => s.name);
  return (
    <header className="top">
      <Link href="/" className="logo" aria-label="Dashboard">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</Link>
      <dl>
        {ticker.latest.map((id) => {
          const view = viewMetric(id, snapshot);
          return <Item key={id} label={view.metric.label} value={`${view.value} ${view.unit}`} />;
        })}
      </dl>
      <dl className="trend">
        <Item label={`${metric.label} / wk`} value={`${trend.value} ${trend.unit}`} />
        <Item label="7d change" value={formatChange(change(trend.series, metric, 7, snapshot.today))} />
        <Item label="28d change" value={formatChange(change(trend.series, metric, 28, snapshot.today))} />
      </dl>
      {snapshot.mode === 'sample' && <span className="chip">Sample data</span>}
      <Link href="/sources" className="profile">
        <i aria-hidden="true">{user.name.slice(0, 1)}</i>
        <span>{user.name}<small>{connected.length ? connected.join(' + ') : 'Connect sources'}</small></span>
      </Link>
    </header>
  );
}
