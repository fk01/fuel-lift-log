# WORKFLOW v3.5 — read before any task that changes code, UI, config or docs

## 1. Session capability check (first step; result in one line of the Execution Plan)
Check: repo + shell (edit files, run commands) · Thread/subagent tool · custom agents (.claude/agents/reviewer.md usable) · artifact tool (mockups) · browser or Playwright (UI checks) · preview access (PR preview URL) · git push, PR creation and merge.
- Automated tests (M/L; S when tests exist) — mandatory. No shell → Blocked at that step; fallback: the user runs the Tests command and pastes the output, which counts as the run.
- Independent review (M/L) — mandatory. No custom agent and no Thread/subagent tool → fallback: the user opens a review chat with the Review Brief (§7); it counts when the findings come back.
- Mockup artifact (any visible UI change) — mandatory. No artifact tool → Blocked at gate 1; the mockup must be made in an app session.
- Preview (visible UI change) — mandatory. No preview possible → Blocked at gate 2; fallback: the user tests the branch build on their device and answers "approve".
- impeccable skill — the design skill (§5, §6). Missing → design by hand against design/base.DESIGN.md and the §6 fallback checklist; report "impeccable not available".
- layout-grid skill — the measuring tool (§6). Missing → run the §6 fallback checklist by DOM/Playwright; report "layout-grid not available".
- Playwright (MCP or library) — mandatory for a change to logic or to a screen (automatic check, §6). No browser → fallback: the user tries the listed steps on the test site, which counts as the check. Other browser checks are optional; missing → report "not verified" per skipped check.
- Git push / PR / merge — mandatory for hand-off. Missing → Blocked at that step with the commits ready.
Missing optional capability → continue and report the limitation. Missing mandatory capability → status Blocked when that step is reached. Never skip mandatory testing, review or human approval because the tool is missing; a manual fallback must meet the same conditions as the original step; never simulate output.

## 2. Topology
- Main session = Coordinator + Developer. All implementation, search and exploration happen here.
- Thread = a background run the agent opens (the app's Threads); same rules as a subagent: Execution Plan first, never `fork` for a review; model and effort per the app's Models settings. Threads/subagents only for review, L analysis and escalation (core §3).
- Reviewer = the `reviewer` agent (tools Read, Grep, Glob — it cannot edit files or run commands) when custom agents are supported; else a fresh Thread or subagent. Without either: Review Brief (§7) + the user opens a new chat with it.

## 3. Workflow by tier
Standard order for every tier: mockup tab → gate 1 (visible UI change) → implement → self-validation → automated tests → independent review (M/L) → resolve blocking findings → commit & push → open PR → deploy & verify preview or test site (automatic check, §6) → UX/UI approval (visible UI change) → merge (core §6 conditions) → verify production → Completed.

### S
1. Execution Plan in one line, all fields.
2. Visible UI change → mockup tab (§5) → gate 1.
3. Implement; reuse existing components, functions and patterns; follow project conventions.
4. Run the relevant tests, lint and typecheck (no shell → §1 fallback). Visible UI change → UX check (§6).
5. Commit, push, open PR.
6. Visible UI change → verify preview → gate 2. Merge (core §6) → verify production → Completion Report ≤ 3 lines. No independent review.

### M
1. Execution Plan.
2. Requirement unclear → ask, one question at a time. Visible UI change → mockup tab (§5) → gate 1 before implementation.
3. Plan inline in ≤ 10 lines (files, steps, tests). No plan file.
4. Implement. Add or update tests for the changed behaviour; write the failing test first when a test harness exists.
5. Self-validation: relevant unit/integration tests, build, lint, typecheck; UI → §6 technical checks and UX check.
6. Execution Plan for the reviewer → independent review (§7) via the reviewer (§2).
7. Fix Critical and High findings; re-run affected tests; the reviewer re-checks only the fixed findings and related regression risk. Same finding fails twice, or "wrong approach" → escalation (core §3).
8. Commit, push, open PR.
9. Visible UI change → verify preview → gate 2.
10. Merge (core §6) → verify production → Completion Report → Completed.

### L
As M, plus:
- Before implementing: an analysis Thread does root-cause (bug) or architecture (feature) analysis, ≤ 15 lines + plan; implementation then follows that plan in the main session. A plan file (docs/plans/<YYYY-MM-DD>-<name>.md) only when the user asks or the work spans more than one session.
- Full relevant test suite before review. Review via the reviewer (§2).
- Preview and human validation for every user-facing change.

## 4. Scope & implementation
- Build only the approved scope and the approved mockup tab. Out-of-scope bugs or debt → one line under Known issues; do not fix.
- No new dependency, architecture change or unrelated refactor without permission.
- Keep backward compatibility; protect against regression; follow the project's coding standards.

## 5. Mockups & artifacts
- Every visible UI change (new screen, flow, layout, copy, colour, spacing, single component) gets a mockup tab first; the user approves the tab; implementation follows it exactly.
- UI design loop (every mockup tab and every visible UI change; the user never has to name a skill or command):
  1) impeccable — the agent lets impeccable route to the command(s) the request needs (e.g. critique, layout/arrange, distill for clutter and repeated information, clarify for copy, adapt for mobile, audit for accessibility) and applies them within the base.
  2) look — design critique from screenshots (§6); fix what it finds.
  3) measure — layout-grid `check_layout.py` at 375/768/1200 until PASS (§6 UX check).
  4) gate 1.
  Copy-only or colour-only tweaks may skip step 1. Implementation follows the approved tab exactly; steps 2–3 run again on the real screens before the PR. Nothing may change scope or override an approved tab: such findings are reported, not applied.
- One artifact per project, always the same ID and URL (in CLAUDE.md). None yet → ask before creating it. Mockup = an interactive HTML page; never a screenshot, photo or generated image.
- Design baseline — `design/base.DESIGN.md` (installed and replaced by the policy; never edit it in a project) is the default for every UI decision: color roles, Thai-aware type scale, spacing, shape, depth, components and Do/Don't. The project's `DESIGN.md` records only its brand (accent and other color values, fonts, light/dark theme, imagery) and deliberate deviations, each with one line of why. No project DESIGN.md yet → create one that states the brand values and says "everything else: design/base.DESIGN.md". Precedence: layout-grid numbers and accessibility > project DESIGN.md > base > impeccable's defaults. impeccable works within the base; a skill suggestion that contradicts it → report, do not apply. Never copy Apple's fonts, logos, imagery or copy.
- Real-app mockups — every mockup tab must look like the real app, never a from-scratch imitation:
  - Existing screen: open the real page (dev server or production), capture its rendered HTML with the computed/linked CSS, real fonts and the data shown, put that capture in the tab, then apply only the proposed changes on top. Make it clickable for the changed flow with small scoped JS; app JS is not copied.
  - New screen: build it inside the real app's shell (real header, nav, footer captured as above) using the app's own CSS and tokens, with realistic data taken from the app (no lorem ipsum, no invented brand).
  - web-artifacts-builder tabs follow the same rule: import the captured CSS and tokens, reuse the app's real markup structure, and match the captured screen before changing anything.
  - Before showing the tab: screenshot the real screen and the tab's unchanged parts side by side; any visible difference that is not part of the proposal → fix it.
- Preview mode (user says "preview" for the task, or the change needs real data, real JS or real performance to judge): skip the artifact tab; implement on the task branch, deploy the branch preview, and gate 1 = the user's approval of that preview on a real device. Nothing merges before that approval; rejected → revise on the branch or close it without merging. Gate 2 is then the same preview after review fixes.
- Tabs are numbered in order and appended at the end; a new tab carries a "ใหม่" badge until approved; the tab name says what it shows or changes (e.g. `9 ลงชื่อ v2 · จำนวนรับ/สำรอง`).
- Each tab is wrapped in `<section id="t<n>">`; every CSS selector of that tab starts with `#t<n>`; its JS is an IIFE that touches only `#t<n>`. Shared code = the tab switcher only; never change shared CSS or JS in a way that alters an earlier tab.
- Existing tabs are immutable. Keep the anchor comment `<!-- APPEND_TAB -->` at the end of the tab container so a later session appends without reading the whole file.
- web-artifacts-builder exception: a tab that needs heavy state, routing or many components may be built with the web-artifacts-builder skill (React + Tailwind + shadcn). Build that tab alone; save its bundle as its own file in the same artifact (e.g. `t<n>-<name>.html`) and embed it inside `<section id="t<n>">` as `<iframe sandbox="allow-scripts" src="t<n>-<name>.html">` (no `allow-same-origin`) so its CSS/JS cannot touch other tabs. Fallback when the src iframe renders blank: `srcdoc` (HTML-escaped bundle). The user confirms the tab renders on a real device before gate 1. Never rebuild, re-bundle or change an earlier tab; the source stays out of the artifact. Same numbering, badge and gate 1 as any tab. Use it only when plain HTML would be clearly worse; say why in the Execution Plan. Standalone artifacts outside the project mockup (tools, dashboards) may use the skill freely.
- Mockups exist only in app sessions (terminal Claude Code has no artifact tool): make the mockup in the app, implement in the repo session.
- Cannot keep the same artifact or URL → stop and tell the user before anything else.

## 6. Testing & validation
- Choose by scope and risk: unit, integration, e2e, build, lint, typecheck. Not every suite every time.
- UI technical checks via DOM, browser API or Playwright: visibility, position and size, overflow, navigation, user interaction, form validation, console errors, responsive breakpoints.
- UX check — every visible UI change, before the PR: layout-grid `check_layout.py` on the changed screens at 375,768,1200 (overflow, off-scale spacing, crooked edges, uneven card heights, targets < 44px) plus impeccable `audit` for accessibility (contrast < 4.5:1, icon-only control without label, no visible focus). All of those = High: fix before merge. Everything else = Medium/Low in the report. Findings never widen scope or override the approved mockup; such a finding → report it, do not change it.
- UX check fallback (skill not available): verify by DOM/Playwright the same High list (contrast 4.5:1 text / 3:1 large text and UI parts, touch targets ≥ 44×44px with ≥ 8px spacing, labels on icon-only controls and inputs, visible focus, no horizontal scroll at 375px, body text ≥ 16px, errors next to their field, loading feedback on async actions, reduced-motion respected, no emoji as icons) and report which skill was not available.
- Automatic check on the test site — every change to logic or to a screen, before the user is asked to look and before merge. The agent runs it by itself, with the Playwright MCP when the session has it, else the Playwright library already installed:
  1) Walk the changed flow from start to end as a real user would, on a phone and on a desktop width, plus one case that must fail (e.g. a wrong value). A feature with a switch: once on, once off.
  2) Screenshot each changed step and look at it: layout, wrong or missing text, wrong state, wrong numbers. Also check for console errors and failed requests.
  3) Fix what it finds and run the failed step again. Report which flows ran, the actual result and what was not checked; when a screen changed, attach the screenshots the user needs to check it.
  - Made-up data only, on the test site (§8). None yet → the same check on the app running locally. Never on production, where only the read-only look after a release (§8) is allowed.
  - It does not replace the automated tests, the independent review or the user's approval at gate 2.
- Design critique (look before measuring) — every visible UI change and every mockup tab, before the UX check: screenshot each changed screen at 375px (plus 768 and 1200px when the layout changes) and critique it as a designer and as a first-time user: what looks wrong, crooked, muddy, cluttered or confusing; background bleeding through overlays; disabled states that look broken; placeholders styled like values; missing states (today, selected, empty, loading, error); dead space; content that tells the user nothing. List findings ordered by impact with a concrete fix each; fix them in the tab before the UX check. Findings that change scope or the approved design → report, do not change.
- Screenshots (core §5): as many as the check needs. The user gets the few that matter, not every one, as attachments in the chat or in an artifact, never committed to the repo. Take them with made-up data; a picture from production hides real customers' data first. A session that cannot take screenshots → "design critique and automatic check not done: no screenshots" in the report.
- Integrity: quote the command and the actual result; never infer a pass from reading code; failed test → fix and re-run; never hide a failure or known issue. Automated pass ≠ UX approval.

## 7. Independent review
- Package = requirement, acceptance criteria, the full diff text (`git diff <base>..<head>`, produced by the main session), the test command with its actual output, relevant architecture context. Never the session history. The reviewer may read repo files for context but runs nothing and edits nothing.
- Scope: requirement compliance, acceptance criteria, correctness, business logic, security, data integrity, regression risk, error handling, performance, maintainability, test coverage. Outside the diff only for regression risk.
- The reviewer does not rewrite the implementation, add requirements, change design, judge aesthetics or ask for screenshots. Missing test output, or output that does not match the diff → High ("tests not verified"). When the design rather than the code is the problem, the reviewer states "wrong approach" explicitly (this triggers escalation, core §3).
- Severity: Critical (security, data loss, system failure) · High (requirement, business logic, significant regression) · Medium (quality, maintainability) · Low (suggestion). A release that breaks a §8 safe-release rule (no way back, a data change the previous version cannot run with, or a test site that can reach production data or real people) = High. Critical and High block the merge; Low is reported, never a reason to widen scope.
- Review Brief (for a user-opened review chat): the package above + "Review only. Report findings by severity with file:line; say 'wrong approach' if the design is the problem. Do not implement."

## 8. PR, merge & deployment
- Order: commit & push → open PR → the platform builds the preview (e.g. Cloudflare Workers, Railway) → open the preview URL and confirm it responds → gate 2 if a visible UI changed → merge when every core §6 condition holds → confirm the production deploy succeeded (platform build status or the production URL responds) → Completion Report.
- No preview possible → say so and why; §1 fallback. Never report a merge or a deployment as done without checking it.
- Test site — a change to the running app is tried there before merge; S without a visible UI change may skip it.
  - Apart from production: own URL, own database, own file storage, own secrets. Customers and orders are made up, never a copy of real ones; public data (products, prices, photos) may be copied. It cannot send mail or messages to real people or take real payments. Closed to outsiders and hidden from search engines; the agent has its own way in (test login, test keys for bot checks), kept out of the repo. Never one URL that switches between the real and the test database.
  - A branch preview counts when it meets all of this. The URL goes in the Preview line of Project facts.
  - Free plan only: check the platform's limits and tell the user the cost before creating it; anything that can bill → ask first.
  - A migration runs on the test database first, then on production.
  - None yet → ask once whether to set one up, as its own task. Until then: try it locally with made-up data, release new features switched off, and write "not tried on a test site" in the report. Never use production data to try things out.
- Safe release — update during the day without closing the system. Scale it to the change:
  - Every release: know the way back before merge (which version, by which step). A plain revert is enough for S and for repos with no real users yet; no extra work or PR text needed.
  - New user-facing feature, or risky change (tier L, or any risk touchpoint in core §2) that real users will meet: add one `Release:` line to the PR: who tries it on the test site before it opens · what is watched after · the way back. Use both, each for its own job; one that does not fit → say which and why in the `Release:` line:
    1) Feature flag — every new feature gets its own switch, so only the broken one is turned off and the rest keeps working. New features start off. Not for bug or security fixes, copy or styling. The switch works in production without a new deploy, and the server enforces it, not only the screen. When off, users see in plain words that it is unavailable and what to do instead.
    2) Blue-green — the old version stays ready beside the new one, so users can be moved back at once. A platform's rollback to the previous version counts.
  - Use what the platform and the app already have. A new service, dependency or paid plan for this → ask first (§4). Neither fits → release at the quietest time.
  - Everyone on production sees the same version: never split visitors between an old and a new one, by percentage or by group. The first try belongs to the user and their team, on the test site.
  - Order: automatic check on the test site (§6) → merge with the switch off → the user and their team try it on the test site with the switch on → the user says "deploy" → on for everyone; watch errors and the main flow after that.
  - Data: going back restores code, never data. Migrations only add while the previous version may still return; removing or renaming what it uses is a later, separate release. Both versions must run on the same data.
  - After each release that changes the running app, check the main user flow on the real site, without creating real orders, payments or messages.
  - Remove a temporary switch, and its old path, once the feature is open to everyone and stable; until then list it under Known issues.
- Production breaks after merge, or the user reports breakage → go back first, find the cause after: switch the feature off, else return to the previous version on the platform, else revert the merge commit. After a platform rollback also revert the merge commit on main, so the next deploy does not bring the fault back. Confirm the site works, report, status Changes Required.
- A manual production deployment that merge does not trigger → only after the user's "deploy". Corporate or proxy-restricted environments: report the limitation; do not work around it.

## 9. Hand-off
- Completion Report (core §7). Status stays Pending Human Review until the user answers, Held until "M"; Completed only after production is verified.
- Each human action is one word: "approve mockup", "approve", "hold", "M", "deploy".

## 10. Repo setup files (installed with the policy)
- `.claude/agents/reviewer.md` — read-only reviewer (tools Read, Grep, Glob; no Bash, no Edit, no Write). It has no `model` field, so it inherits the app's default for subagents. After the first review in a repo, check the model it reports: if it is the Coordinator's model rather than the Threads model, add `model: opus` to its frontmatter (S change).
- `.claude/settings.json` — pre-allowed safe commands (tests, typecheck, lint, build, git read, branch create, commit, push, revert, PR create/list/view/checks/merge, workflow runs) so work does not stall on permission prompts; force-push, hard reset, branch deletion and clean stay denied. Prefix matching cannot catch every flag order, so the real guard is GitHub branch protection on main (block force pushes and deletions, require a PR), enabled once per repo by the user. Adding a command to `allow` is an S change; its PR names the command and why.
- A permission prompt for a command not on the list → ask the user; never work around it. Pre-allowing a command never bypasses a gate or merge condition (core §6).
- Both files exist already → merge, never overwrite: keep the repo's own entries, add missing ones, no duplicates.

## 11. Policy updates
- Auto-update (core §0): fetch `https://raw.githubusercontent.com/fk01/working-policy/main/files/CLAUDE.policy-block.md` (or clone the repo) and compare `Policy version`. Newer → run INSTALL.md as its own S PR before the task's own branch, then re-read CLAUDE.md and this file. Same or older → continue silently. Fetch fails → "policy update check skipped: <reason>" in the report; never block the task on it. Never downgrade.
- A new version replaces only the block between `<!-- BEGIN WORKING POLICY -->` and `<!-- END WORKING POLICY -->` in CLAUDE.md and replaces this file whole. Project facts and Project notes are kept; old policy text is never kept; a repeated install must not duplicate anything. The PR description lists every rule changed.
