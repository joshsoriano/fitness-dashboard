import { difference } from '@/core/aggregate';
import { formatTime } from '@/core/format';
import type { MetricId } from '@/core/metrics';
import { Head, type WidgetProps } from './shared';

const races: [MetricId, string][] = [['race_5k', '5K'], ['race_10k', '10K'], ['race_half', 'Half marathon'], ['race_marathon', 'Marathon']];

/** Predicted finish times, each with how it moved over four weeks. */
export function Races({ snapshot }: WidgetProps) {
  // COROS gives no history for these, so changes appear once four weeks of syncs have been saved.
  const compared = races.some(([id]) => difference(snapshot.series[id] ?? [], 28) !== null);
  return (
    <>
      <Head title="Running fitness"><span className="muted">{compared ? 'vs 4 wks ago' : 'Predicted'}</span></Head>
      <table className="races">
        <thead className="sr-only"><tr><th>Race</th><th>Predicted time</th>{compared && <th>Change over 4 weeks</th>}</tr></thead>
        <tbody>
          {races.map(([id, name]) => {
            const series = snapshot.series[id] ?? [], latest = series.at(-1), moved = difference(series, 28);
            const seconds = moved === null ? null : Math.round(moved);
            return (
              <tr key={id}>
                <th>{name}</th>
                <td>{latest ? formatTime(latest.value) : '--'}</td>
                {compared && <td data-trend={!seconds ? undefined : seconds < 0 ? 'good' : 'bad'}>
                  {seconds === null ? '--' : seconds === 0 ? 'Same' : `${seconds < 0 ? '↓' : '↑'} ${formatTime(Math.abs(seconds))}`}
                  {!!seconds && <span className="sr-only">{seconds < 0 ? ' faster' : ' slower'}</span>}
                </td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
