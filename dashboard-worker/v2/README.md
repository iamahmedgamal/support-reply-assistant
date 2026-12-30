# Dashboard v2

- `worker.js`: the Cloudflare Worker `bolt-support-templates`. Same login, cookie and `/api/library.json` as v1, so the desktop app keeps working.
- `ui/`: the page (index.html, app.js, app.css) and `rules.js` (reply frame, spelling and team-voice rules, lint, search, complaint counter). The worker serves these from GitHub raw at the commit in `UI_REF`.
- New APIs: `PUT /api/reply` (edit or add a reply, needs the current `rev`, backs up to `library:prev:<time>`, keeps 30), `GET /api/backups`, `POST /api/restore`, `GET|PUT /api/prefs` (favorites, recent), `POST /api/translate` (Workers AI, Arabic body → feminine Arabic + English).
- Deploy: Workers Builds has no git trigger, so a push does not deploy. Upload `worker.js` through the Cloudflare API (keep bindings STORE, AI, RATE_LIMITER and the secrets) and set `UI_REF` to the pushed commit.
- Tests: `node dashboard-worker/v2/test/rules.test.mjs`.
- Library migrations that were run on KV: `tools/library/`.
