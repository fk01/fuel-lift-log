# WORKFLOW v2.2 — read before any task that changes code, UI, config or docs

## 1. Session capability check (first step; result in one line of the Execution Plan)
Check: repo + shell (edit files, run commands) · Thread/subagent tool · artifact tool (mockups) · browser or Playwright (UI checks) · preview access (PR preview URL) · git push and PR creation.
- Automated tests (M/L; S when tests exist) — mandatory. No shell → Blocked at that step; fallback: the user runs the Tests command and pastes the output, which counts as the run.
- Independent review (M/L) — mandatory. No Thread/subagent tool → fallback: the user opens a review chat with the Review Brief (§7); it counts when the findings come back.
- Mockup artifact (any visible UI change) — mandatory. No artifact tool → Blocked at gate 1; the mockup must be made in an app session.
- Preview (visible UI change) — mandatory. No preview possible → Blocked at gate 2; fallback: the user tests the branch build on their device and answers "approve".
- Browser/Playwright checks — optional. Missing → report "not verified" per skipped check.
- Git push / PR — mandatory for hand-off. Missing → Blocked at "Open PR" with the commits ready.
Missing optional capability → continue and report the limitation. Missing mandatory capability → status Blocked when that step is reached. Never skip mandatory testing, review or human approval because the tool is missing; a manual fallback must meet the same conditions as the original step; never simulate output.

## 2. Topology
- Main session = Coordinator + Developer, always on Standard (sonnet). All implementation happens here.
- Thread = a background run the agent opens (the app's Threads); same rules as a subagent: Execution Plan first, model and effort reported as requested, never `fork` for a review. Threads/subagents only for review, L analysis, escalation and search (core §3).
- Reviewer = fresh Strong Thread or subagent. Without that tool: Review Brief (§7) + the user opens a new chat with it.
- Search and exploration = Cheap run or inline; never a Strong model.

## 3. Workflow by tier
Standard order for every tier: mockup tab → gate 1 (visible UI change) → implement → self-validation → automated tests → independent review (M/L) → resolve blocking findings → commit & push → open PR → deploy & verify preview → UX/UI approval (visible UI change) → wait for M → merge → Completed.

### S
1. Execution Plan in one line, all fields.
2. Visible UI change → mockup tab (§5) → gate 1.
3. Implement; reuse existing components, functions and patterns; follow project conventions.
4. Run the relevant tests, lint and typecheck (no shell → §1 fallback).
5. Commit, push, open PR; Completion Report ≤ 3 lines.
6. Visible UI change → verify preview → gate 2. Then wait for M. No independent review.

### M
1. Execution Plan.
2. Requirement unclear → ask, one question at a time. Visible UI change → mockup tab (§5) → gate 1 before implementation.
3. Plan inline in ≤ 10 lines (files, steps, tests). No plan file.
4. Implement. Add or update tests for the changed behaviour; write the failing test first when a test harness exists.
5. Self-validation: relevant unit/integration tests, build, lint, typecheck; UI → §6 technical checks.
6. Execution Plan for the reviewer → independent review (§7) at Strong/Medium.
7. Fix Critical and High findings; re-run affected tests; the reviewer re-checks only the fixed findings and related regression risk. Same finding fails twice, or "wrong approach" → escalation (core §3).
8. Commit, push, open PR.
9. Visible UI change → verify preview → gate 2.
10. Completion Report → wait for M → merge → Completed.

### L
As M, plus:
- Before implementing: a Strong Thread does root-cause (bug) or architecture (feature) analysis, ≤ 15 lines + plan; implementation then follows that plan on Standard/Extra. A plan file (docs/plans/<YYYY-MM-DD>-<name>.md) only when the user asks or the work spans more than one session.
- Full relevant test suite before review. Review at Strong/High; Strong/Extra when security, data or ≥ 3 systems are touched.
- Preview and human validation for every user-facing change.

## 4. Scope & implementation
- Build only the approved scope and the approved mockup tab. Out-of-scope bugs or debt → one line under Known issues; do not fix.
- No new dependency, architecture change or unrelated refactor without permission.
- Keep backward compatibility; protect against regression; follow the project's coding standards.

## 5. Mockups & artifacts
- Every visible UI change (new screen, flow, layout, copy, colour, spacing, single component) gets a mockup tab first; the user approves the tab; implementation follows it exactly.
- One artifact per project, always the same ID and URL (in CLAUDE.md). None yet → ask before creating it. Mockup = an interactive HTML page; never a screenshot, photo or generated image.
- Tabs are numbered in order and appended at the end; a new tab carries a "ใหม่" badge until approved; the tab name says what it shows or changes (e.g. `9 ลงชื่อ v2 · จำนวนรับ/สำรอง`).
- Each tab is wrapped in `<section id="t<n>">`; every CSS selector of that tab starts with `#t<n>`; its JS is an IIFE that touches only `#t<n>`. Shared code = the tab switcher only; never change shared CSS or JS in a way that alters an earlier tab.
- Existing tabs are immutable. Keep the anchor comment `<!-- APPEND_TAB -->` at the end of the tab container so a later session appends without reading the whole file.
- Mockups exist only in app sessions (terminal Claude Code has no artifact tool): make the mockup in the app, implement in the repo session.
- Cannot keep the same artifact or URL → stop and tell the user before anything else.

## 6. Testing & validation
- Choose by scope and risk: unit, integration, e2e, build, lint, typecheck. Not every suite every time.
- UI technical checks via DOM, browser API or Playwright: visibility, position and size, overflow, navigation, user interaction, form validation, console errors, responsive breakpoints.
- Screenshots: allowance 0 unless the user permits it in this chat. A property only eyes can verify → "not verified visually" in the report.
- Integrity: quote the command and the actual result; never infer a pass from reading code; failed test → fix and re-run; never hide a failure or known issue. Automated pass ≠ UX approval.

## 7. Independent review
- Package = requirement, acceptance criteria, diff (base..head SHAs or the PR link), relevant architecture context, test results. Never the session history.
- Scope: requirement compliance, acceptance criteria, correctness, business logic, security, data integrity, regression risk, error handling, performance, maintainability, test coverage. Outside the diff only for regression risk.
- The reviewer does not rewrite the implementation, add requirements, change design, judge aesthetics or take screenshots. When the design rather than the code is the problem, the reviewer states "wrong approach" explicitly (this triggers escalation, core §3).
- Severity: Critical (security, data loss, system failure) · High (requirement, business logic, significant regression) · Medium (quality, maintainability) · Low (suggestion). Critical and High block the PR; Low is reported, never a reason to widen scope.
- Review Brief (for a user-opened review chat): the package above + "Review only. Report findings by severity with file:line; say 'wrong approach' if the design is the problem. Do not implement."

## 8. PR, preview & deployment
- Order: commit & push → open PR → the platform builds the preview (e.g. Cloudflare Workers, Railway) → open the preview URL and confirm it responds → report it. No preview possible → say so and why; §1 fallback.
- Merge only after every relevant gate has passed and the merge word was given. Production deployment only after gate 4; never report a deployment as done without checking it.
- Corporate or proxy-restricted environments: report the limitation; do not work around it.

## 9. Hand-off
- Completion Report (core §7). Status stays Pending Human Review or Pending Merge Approval until the user answers.
- Each human action is one word: "approve mockup", "approve", "M", "deploy".

## 10. Policy updates
- A new version replaces only the block between `<!-- BEGIN WORKING POLICY -->` and `<!-- END WORKING POLICY -->` in CLAUDE.md and replaces this file whole. Project facts and Project notes are kept; old policy text is never kept; a repeated install must not duplicate anything. The PR description lists every rule changed.
