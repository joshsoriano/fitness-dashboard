import { TopBar } from '@/components/top-bar';
import { metricIds, metrics } from '@/core/metrics';
import type { SourceId, SourceStatus } from '@/core/types';
import { snapshot } from '@/server/snapshot';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sources | Fitness dashboard' };

const help: Record<SourceId, string> = {
  coros: 'Sleep, recovery, HRV, training load, daily activity and workouts, read from your COROS account. No keys needed.',
  strava: 'Activities, distance, workout time, elevation and route shapes. Needs a Strava subscription and an API app. Data is kept for 7 days, then fetched again.',
};

const Action = ({ source, action, label, primary }: { source: SourceStatus; action: string; label: string; primary?: boolean }) => (
  <form method="post" action={`/api/sources/${source.id}/${action}`}><button className={primary ? 'primary' : undefined}>{label}</button></form>
);

export default function SourcesPage() {
  const data = snapshot();
  return (
    <div className="frame">
      <TopBar snapshot={data} />
      <main className="page">
        <h1>Sources</h1>
        <div className="sources">
          {data.sources.map((source) => (
            <section key={source.id}>
              <header><h2>{source.name}</h2><span className="chip" data-on={source.connected || undefined}>{source.connected ? 'Connected' : source.configured ? 'Not connected' : 'Needs keys'}</span></header>
              <p>{help[source.id]}</p>
              <p className="muted">Can supply: {metricIds.filter((id) => metrics[id].sources.includes(source.id)).map((id) => metrics[id].label).join(', ')}</p>
              {source.note && <p className="note" role="status">{source.note}</p>}
              {source.lastSync && <p className="muted">Last synced {new Date(source.lastSync).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
              {!source.configured && <p className="note">Add STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET to .env.local, then restart the app.</p>}
              <footer>
                {source.connected
                  ? <><Action source={source} action="sync" label="Sync now" primary /><Action source={source} action="disconnect" label="Disconnect" /></>
                  : source.configured && <Action source={source} action="connect" label={`Connect ${source.name}`} primary />}
              </footer>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
