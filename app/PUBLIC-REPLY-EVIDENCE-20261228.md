# BeehiveReply — public reply evidence (desktop review)

Base main: `f67146b487804868795122c766d7d73583f0e52e` (version 3.0.37). Source only; no package/release or production deployment.

## Problem and correction

1. In the screenshot-only OCR path, role classification used arbitrary body-text mentions of the customer's name or employee/team name to override explicit side/marker evidence. A customer who complained about Bolt's team could be misclassified and disappear; an actual reply greeting the customer could be mistaken for another customer message.
2. The optional punctuation in the bot-label regex treated an ordinary customer message beginning with "Bolt" or "بولت" as a bot line.

The OCR path now uses the taught customer side, explicit public reply marker on the opposite side, and existing internal-note/bot flags. It does not infer authorship from body-text names or team references. An unverified opposite-side line still leaves the customer turn pending and flagged uncertain; a verified public reply closes it; a later customer message reopens it. A bot prefix now needs an explicit separator instead of automatically consuming a bare brand word. Legacy non-screen classification is retained unchanged.

No authoritative reply templates, match thresholds, employee/customer greeting logic, suggestions provider, OCR permissions, installer or dashboard data were changed. No real conversation, new real case fixture, email, system installation, or network classification was used.

## Verification

Node v24.24.0, no dependency installs: `node --test --test-reporter=tap test/public-reply-evidence.test.cjs` — **8/8** synthetic screenshot-OCR-to-reply-verdict tests passed. Covers Arabic and English brand-first complaint, team/agent name mentions, unconfirmed team-side panel text, positively confirmed greeting reply, later complaint reopening, bot/private note exclusion, and reversed taught side.

Existing screen, identity, employee-voice and offline-library suites plus those tests: **53/54** passed. The only failure is the pre-existing employee-name rendering source-parity test, reproduced on an independently archived exact base (45/46 baseline passed). Consequently there are no new failures in the tested matrix; the whole suite is not all green. That unrelated template-rendering parity mismatch was intentionally left untouched in this isolated change. `git diff --check` clean.

Real Windows Beehive UI / image capture, installer update/rollback and signed release are not claimed. Future device QA should explicitly confirm how the current interface presents positive public reply markers before changing the classification rules again. Workflows on this base push-trigger on main and review/screen-only-replies only; this new dedicated source branch is not a build/release trigger.
