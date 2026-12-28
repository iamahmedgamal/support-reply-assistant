# Employee name parity and display-only identity safety — 2026-12-28

Review base `de6966c1ffdd13c7fdbd468ff2eb5904c4bd0778` (public-reply-evidence review branch, not production).

## Confirmed issue
The existing suite failed 1 of 54 tests because the renderer supported an employee-only placeholder (`{{اسم الموظف}}`) but the matching Node helper did not. Both implementations also used broad bare-name suffix patterns ("from" / "من فريق") that could rewrite unrelated people in a reply, including a synthetic customer who happened to share the employee's name. JavaScript string replacement metacharacters in an employee name could leave the marker unresolved.

## Source-only fix
- Keep the Node and renderer helpers identical; fill the explicit employee-only marker even when the library's old employee name is absent or unchanged, including surrounding whitespace, using a callback to preserve literal input.
- Replace legacy names only in a recognizable support-team introduction (Arabic معك/معاك/أنا with the known support team frame, or English I am/I'm/This is/My name is with Bolt/Safety/Support). Leave bare names, unrelated team and location references untouched. Unknown or ambiguous frames deliberately remain unmodified; do not guess transliteration or a different employee.
- Detect a legacy agent name only from matching known introduction frames rather than a generic English location.
- Existing template strings, customer identity and operational wording stay untouched. No template library data, dashboard Worker, settings persistence or package/version changes. The explicit employee marker is not treated as a general optional field when a configured employee name is available.

## Proof (local synthetic fixtures only)
- Baseline exact review commit: 53/54 (existing parity failure).
- Three added fixture tests intentionally failed on base (0/3): placeholder parity/literal replacement; unrelated customer name protection and greeting recognition; actual renderer `compose` behavior (source string unchanged). They now live inside the existing Windows CI `screen.test.cjs` entry point.
- `node --test app/test/*.test.cjs`: 57/57 passing.
- Exact workflow test command, from repository root: `node --test app/test/screen.test.cjs app/test/offline-library-regression.test.cjs`: 43/43 passing.
- `git diff --check`: clean.

No actual customer communications, live case data, service calls, deployment, release or installer build. The renderer's actual composition path was tested locally in a VM with synthetic state; a Windows Electron GUI/installer run has not been performed. Merge/release remains with the owner/maintainer after review.
