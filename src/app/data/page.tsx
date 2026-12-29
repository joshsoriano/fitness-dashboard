import { TopBar } from '@/components/top-bar';
import { user } from '@/config/user';
import { combine } from '@/core/aggregate';
import { addDays, formatDay } from '@/core/dates';
import { formatValue, unitLabel } from '@/core/format';
import { categories, metricIds, metrics } from '@/core/metrics';
import { snapshot } from '@/server/snapshot';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Data | Fitness dashboard' };

/** Every number on the dashboard as plain tables. */
export default function DataPage() {
  const data = snapshot();
  const days = Array.from({ length: 7 }, (_, i) => addDays(data.today, i - 6));
  const sourceName = (id?: string) => data.sources.find((s) => s.id === id)?.name ?? (data.mode === 'sample' ? 'Sample' : 'No data');
  return (
    <div className="frame">
      <TopBar snapshot={data} />
      <main className="page">
        <h1>Data</h1>
        {Object.entries(categories).map(([category, label]) => (
          <div className="scroll" key={category}>
            <table>
              <caption>{label}</caption>
              <thead><tr><th>Metric</th>{days.map((d) => <th key={d}>{formatDay(d)}</th>)}<th>30-day avg</th><th>Source</th></tr></thead>
              <tbody>
                {metricIds.filter((id) => metrics[id].category === category).map((id) => {
                  const metric = metrics[id], series = data.series[id] ?? [];
                  const recent = series.filter((p) => p.date > addDays(data.today, -30));
                  return (
                    <tr key={id}>
                      <th>{metric.label} <small>{unitLabel(metric, user.units)}</small></th>
                      {days.map((d) => <td key={d}>{formatValue(series.find((p) => p.date === d)?.value ?? null, metric, user.units)}</td>)}
                      <td>{formatValue(combine(recent, 'avg'), metric, user.units)}</td>
                      <td>{sourceName(data.origin[id])}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
        <div className="scroll">
          <table>
            <caption>Latest activities</caption>
            <thead><tr><th>Name</th><th>Sport</th><th>Date</th><th>Distance ({unitLabel(metrics.distance, user.units)})</th><th>Minutes</th></tr></thead>
            <tbody>
              {data.activities.slice(0, 20).map((a) => (
                <tr key={a.id}><th>{a.name}</th><td>{a.sport}</td><td>{formatDay(a.date)}</td><td>{formatValue(a.distanceKm, metrics.distance, user.units)}</td><td>{a.minutes}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
