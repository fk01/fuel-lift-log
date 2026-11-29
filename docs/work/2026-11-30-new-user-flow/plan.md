# Plan
1. onboarding.js: 3 steps + ready screen, finishOnboarding(…, go) resets day plan + applies rotation, optional start.
2. getting-started.js (new): checklist (wraps renderHome), tips (wraps startPlanItem), Stats empty state; openShare marks "shared".
3. train-week.js: no done-mark when the rotation is empty.
4. CSS v=116. tests/new-user.cjs + smoke onboarding step updated. `npm test`.
