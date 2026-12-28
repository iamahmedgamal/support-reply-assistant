# BeehiveReply self-update reliability (source-only review) — 2026-12-28

Base: `8136cb3a9531140483dad47975324a6e83b57d5b`, the employee-name-parity review commit. This branch does not change package/version, installer ID, release repo metadata, workflow, reply templates or the dashboard.

## Concrete findings on the base
- If not installed or missing `resources/app-update.yml`, the GitHub latest-release check marked an update as idle/available. The renderer claimed background downloading, but the main Update action silently opened the external release page and produced an error. That cannot install an update; it matches the reported symptom but does not prove the user's older installed app is missing metadata.
- Manual-check errors were swallowed and a later no-update result did not clear stale state. Automatic check failures before a version was known could not be retried from the main update button.
- The ready path queued `quitAndInstall` without marking an in-progress install; a repeated click queued it again. A synchronous exception during installation incorrectly called `app.quit()`.
- Automatic update error events and rejected promises could increment failure count twice. Concurrent periodic/manual checks could overlap; separately returned automatic-download promise was not observed. Stale fallback buttons could remain visible while downloading or installing.

## Fix
- Distinct manual-only state and clearly labeled, separate manual release-page button. Neither automatic nor main update action opens a browser. Manual fallback is informational only; an actual installed app with metadata still uses Electron updater and installs on quit or explicit Install Now.
- Single in-flight check (through its returned download promise), correct retry action, clear stale success/failure state, show download progress, count one failed attempt once, ignore stale progress after failure, clear the failure counter after success.
- Install Now enters installing before queuing; a second click is a no-op. Failed installation reports the error in place without forcing app quit; a downloaded update remains available for explicit retry. No hidden restart during normal work.
- Existing packaging and trust model unchanged. A currently installed binary without valid updater metadata still requires **one correctly built manual installation** from the release page; this path is labeled honestly, not converted into an unsafe custom downloader. No release or install was made.

## Proof
- Nine synthetic regression tests executed against exact base code: 0/9, all reproduced.
- `node --test app/test/*.test.cjs`: **66/66** passing.
- Existing Windows workflow test command (repo root), `node --test app/test/screen.test.cjs app/test/offline-library-regression.test.cjs`: **52/52** passing; tests use mocked EventEmitter, timers, renderer elements and service calls. No network requests or real case/customer data.
- `node --check app/src/main.js`, `node --check app/src/renderer/app.js`, and `git diff --check`: clean.

## Before release
Windows Electron GUI/installer behavior is not yet verified. A correctly signed/compatible release must include the NSIS installer plus `latest.yml`/blockmap, packaged `resources/app-update.yml`, unchanged app ID, and upgrade/rollback tests on disposable Windows environment against a prior installed version. No installer was built, no update was installed, no publication/deployment, and no main change occurred.
