# bolt-ai

Routes:
- `POST /api/suggest` — pick a reply from the library (unchanged).
- `POST /api/name` — transliterate a Latin first name to Arabic (`{"name":"Nazli"}` →
  `{"ar":"نازلي"}`). Arabic letters only; returns `ar:""` for anything that is not a
  person's name. Same `x-bolt-password` gate. The app sends only the first name.
- `GET /health` — version and model.



Cloudflare Worker behind the BeehiveReply suggestion endpoint (`/api/suggest`).

- `worker.js` — the worker. Model and prompt live here; `MODEL` comes from the `vars` binding.
- `wrangler.toml` — bindings: `AI` (Workers AI) and `MODEL` (plain text var).
- `PASSWORD_SHA256` is a secret set in Cloudflare, never in this repo.

## Deploy

Uploaded with the Cloudflare API as a module:

    PUT /accounts/<account_id>/workers/scripts/bolt-ai
      metadata: {"main_module":"worker.js","compatibility_date":"2026-11-01",
                 "bindings":[{"type":"ai","name":"AI"},
                             {"type":"plain_text","name":"MODEL","text":"<model>"}],
                 "keep_bindings":["secret_text"]}
      worker.js: the file, type application/javascript+module

`/health` reports the `version` string in `worker.js` and the configured model, so a deploy can be
confirmed from outside without the customer password.
