# Fitness dashboard

A modular, local-first dashboard for COROS and Strava data. It shows sample data until a source is connected.

## Run it

Needs Node 24 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3210. Other commands: `npm test`, `npm run typecheck`, `npm run build`.

## Connect your data

**COROS** (sleep, recovery, HRV, load, daily activity, workouts). Uses the official [COROS MCP service](https://coros.com/stories/coros-metrics/c/mcp-testing), so there are no keys. Open Sources, press Connect COROS and sign in. The first sync saves the list of tools COROS offers to `data/coros-tools.json`. That list is needed to fill in `src/sources/coros/mapping.ts`, which turns COROS responses into metrics. Until then COROS connects but supplies no numbers.

**Strava** (activities, distance, time, elevation, route shapes). Strava requires an active subscription to create an API app.

1. Create an app at https://www.strava.com/settings/api with `localhost` as the Authorization Callback Domain.
2. Copy `.env.example` to `.env.local` and add the client ID and secret.
3. Restart, open Sources and press Connect Strava.

Syncing is manual for now, with the Sync now button on the Sources page.

## How it fits together

```
source (COROS, Strava)  ->  samples: { metric, date, value }  ->  SQLite  ->  snapshot  ->  widgets
```

Widgets only know about metrics. Sources only know how to produce them. Neither knows about the other.

| To change | Edit |
| --- | --- |
| Name, units, week start, goals | `src/config/user.ts` |
| Starting layout and top bar | `src/config/layout.ts` |
| Colors | the variables at the top of `src/app/globals.css` |

**Add a category or metric:** add it to `src/core/metrics.ts`, plus a color variable with the category's id in `globals.css`. It then appears in the module library, the Data page and every compatible widget. Fill it from a source's mapping, and add a line to `src/sources/sample.ts` for sample data.

**Add a widget type:** create a component in `src/widgets/`, add its id to `ViewId` in `src/core/types.ts`, and list it in `src/widgets/registry.ts` and `src/server/layout.ts`.

**Add a source:** implement `DataSource` from `src/sources/types.ts`, add its id to `SourceId`, list it in `src/sources/index.ts`, and name it on the metrics it can supply.

## Data rules

- Tokens and health data live in `data/`, which git ignores, along with `.env.local`.
- The app has no login. It answers only on localhost. Add authentication before hosting it anywhere.
- [Strava's API policy](https://www.strava.com/legal/api_policy) limits caching to 7 days, so older Strava rows are deleted and need a fresh sync.
- The policy also restricts combining Strava data with other data and using it with AI. Each metric therefore comes from one source at a time, and Strava data should not be sent to an AI model.
- Route coordinates are reduced to a small shape before saving. The real location is not stored.
