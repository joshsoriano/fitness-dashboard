# Fitness dashboard

See README.md for the architecture and how to add metrics, widgets and sources.

- Do not read Strava data (rows with `source = 'strava'` in `data/fitness.db`, or live API responses) into an AI session. Strava's API policy forbids it. Use the fixtures in `tests/` instead.
- Never print or commit `.env.local` or anything in `data/`. `data/coros-tools.json` is safe to read: it holds tool descriptions only.
- Never blend sources within a metric, or sample data with real data.
- Missing data is `null` and shows as `--`. It is never zero.
- Category colors in `globals.css` were checked together for color-blind separation. Recheck when adding one.
- Before finishing: `npm run typecheck && npm test && npm run build`.
