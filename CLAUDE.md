# Fitness dashboard

See README.md for the architecture and how to add metrics, widgets and sources.

- Never print or commit `.env.local` or anything in `data/`.
- COROS reports hold personal health data and workout locations. Test fixtures must be made up.
- Never call a COROS tool that writes. `ReadTool` in `src/sources/coros/index.ts` lists the allowed ones.
- Never blend sources within a metric, or sample data with real data.
- Missing data is `null` and shows as `--`. It is never zero.
- Category colors in `globals.css` were checked together for color-blind separation. Recheck when adding one.
- Before finishing: `npm run typecheck && npm test && npm run build`.
