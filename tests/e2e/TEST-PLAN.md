# E2E test plan (Playwright)

First time: `npm i && npx playwright install chromium`.
Run: `npm run test:e2e` (separate from `npm test`). No backend: `public/` is served by
`tests/e2e/static-server.mjs`, `/api/*` is mocked with `page.route` (default = 401 logged-out).
Viewport 390×844 (iPhone), Chromium, clock pinned to Thu 2026-11-26 10:00, lang `th`.

| Area | Flow | Spec |
|---|---|---|
| Today | hero % + 8 rows lowest-first; new user = 100%; front/back toggle; next program CTA; tab navigation | today.spec.js |
| Log workout | start from Today · tap a set number → Log set sheet, kg/reps via number pad, Save updates sets/volume · finish with nothing ticked warns · finish saves + share card + Today recovery drops | workout.spec.js |
| Rest | tick opens rest screen (time, next set) · ±15s · countdown → "Go!" · Skip | rest.spec.js |
| History | list newest-first with volume · expand shows sets · chart/list modes · new workout appears · empty state | history.spec.js |
| Auth | 401 backend → login dialog | login.spec.js |

Not covered (needs real backend / device): sync, Google/passkey login, push, share image render,
visual design (judged on a real phone).
