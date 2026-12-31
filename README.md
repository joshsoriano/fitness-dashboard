# Fitness dashboard

A modular, local-first dashboard for COROS data. It shows sample data until you connect your account.

## Run it

Needs Node 24 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3210. Other commands: `npm test`, `npm run typecheck`, `npm run build`.

## Connect your data

**COROS** (sleep, recovery, HRV, load, race predictions, daily activity, workouts). Uses the official [COROS MCP service](https://coros.com/stories/coros-metrics/c/mcp-testing), so there are no keys. Open Sources, press Connect COROS and sign in. Each sync reads the last 13 months. COROS replies in plain text, which `src/sources/coros/parse.ts` turns into metrics. Only read-only COROS tools are ever called.

COROS gives race predictions as current values only, so their history builds up from one sync to the next.

Syncing is manual for now, with the Sync now button on the Sources page.

## How it fits together

```
source (COROS)  ->  samples: { metric, date, value }  ->  SQLite  ->  snapshot  ->  widgets
```

Widgets only know about metrics. Sources only know how to produce them. Neither knows about the other.

| To change | Edit |
| --- | --- |
| Name, units, week start, goals | `src/config/user.ts` |
| Running and Health sides, starting layout, top bar | `src/config/layout.ts` |
| Colors | the variables at the top of `src/app/globals.css` |

**Add a category or metric:** add it to `src/core/metrics.ts`, plus a color variable with the category's id in `globals.css`. It then appears in the module library, the Data page and every compatible widget. Fill it from a source, and add a line to `src/sources/sample.ts` for sample data.

New training metrics land on the Running side and everything else on the Health side (`homeGroup` in `src/widgets/registry.ts`). Tiles can be moved across in the app. On narrow screens Running comes first, then Health.

**Add a widget type:** create a component in `src/widgets/`, add its id to `viewIds` in `src/core/types.ts`, and list it in `src/widgets/registry.ts`.

**Add a source:** implement `DataSource` from `src/sources/types.ts`, add its id to `SourceId`, list it in `src/sources/index.ts`, and name it on the metrics it can supply.

## No double counting

The same run can exist in several services, because watches upload to more than one. Each metric lists its sources in order (`sources` in `src/core/metrics.ts`), and the first one with data supplies the whole series. Sources are never added together. COROS is the only source today; the rule in `src/core/select.ts` is there so adding another can't double your miles.

## Data rules

- Labels such as "Normal" or "Decreasing" are COROS's own words, shown only beside a value from the same day. The app never makes up its own.
- Tokens and health data live in `data/`, which git ignores, along with `.env.local`.
- The app has no login. It answers only on localhost. Add authentication before hosting it anywhere.
- Workout locations and coordinates in COROS reports are never saved.
