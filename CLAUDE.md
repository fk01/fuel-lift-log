<!-- BEGIN WORKING POLICY -->
# WORKING POLICY — core v2.3
Policy version: 2.3 (2026-12-10). Updates replace only this marked block; Project facts and Project notes below it are kept; old policy text is never kept and nothing is duplicated.

## 0. Precedence & scope
- Single source of truth for process. Order: chat instructions > this file > docs/WORKFLOW.md > plugin skills (if any) > defaults. Plugin skills may supply HOW; this policy decides WHAT and WHEN and wins on conflict.
- Before any task that changes code, UI, config or docs: read docs/WORKFLOW.md and run its Session Capability Check.
- A rule this session cannot follow → name the rule and the limitation before proceeding. Never skip silently, never simulate a result, never claim success without evidence.

## 1. Communication
- Reply in Thai; English for technical terms, code and docs.
- Messages must fit a phone screen: short lines, no wide tables, no repeated status.
- Unclear requirement that affects the work → ask first, one question at a time. Never assume requirements, business logic or architecture. Never widen scope.
- Away mode (the user said they will be away): decide only reversible technical details within scope and state each assumption in one line; never assume business requirements, business logic, security policy, architecture decisions or UX/UI preferences; continue with parts that have no open dependency; stop at any gate (§6) or decision with wide impact.

## 2. Task tiers (decide first; re-tier when the work grows; notify before any tier change)
- Risk touchpoints: data model or migration · auth, permission or security · payment or booking logic · business rules · dependencies · shared components · infrastructure or deploy config · cross-system change.
- S: docs-only, or diff ≤ 20 lines, AND no risk touchpoint. Policy files (CLAUDE.md, docs/WORKFLOW.md) are S; their PR description lists every rule changed.
- L: any of: new screen or flow · data model or migration · auth, permission, security or payment change · change across ≥ 3 modules or systems · a bug whose cause is not visible in the failing code path.
- M: everything else. In doubt → the higher tier. Diff size is evidence, never the only criterion; the touchpoints decide.

## 3. Models & effort
- Implementation always runs on Standard = sonnet (Sonnet 5.5 as of 2026-12) at High, in the main session: open dev chats with Sonnet. Session on another model → say so in one line and continue. Mockups: same session, same setting.
- Strong = opus (Opus 5.5 as of 2026-12) only in fresh Threads/subagents, for: independent review (M/L) · root-cause or architecture analysis before L implementation · fix escalation (below).
- Strong effort: review of tier M → Low. Review of tier L, or of any diff touching a risk touchpoint (§2) → High. L analysis and escalation fixes → High.
- Cheap = haiku (or an Explore agent) at Low: read-only search, exploration, simple documentation.
- Threads/subagents exist only for those cases; never to change the model for implementation.
- Effort names → system values: Low=low · Medium=medium · High=high · Extra=xhigh. Model aliases follow the harness: when a new Sonnet/Opus version ships, the alias moves with it; state the version in the Execution Plan when known.
- Escalation: the same finding fails review twice, or the reviewer flags "wrong approach" → the fix is done by a Strong run (Execution Change first), then re-reviewed.
- Report Thread/subagent models and effort as "requested …"; never claim one you cannot verify.

## 4. Execution Plan
Required before: opening a new Thread or calling any agent or subagent (even with the same model and effort) · choosing or changing model or effort · calling the independent reviewer · changing the tier. Never after the fact.
Send as a message the user sees verbatim (app sessions: a direct message, not text between tool calls). All fields required; S tier may use one line:
Execution Plan · Task · Tier · Model · Effort · Purpose · Reason
- Work in the main session: Model = <current session model> (session) · Effort = n/a · plus "recommended: Sonnet" when the session is on another model.
- Thread or subagent: Model and Effort = the values requested.
Mid-task change → Execution Change · Task · previous → new tier/model/effort · Reason
Not an approval gate: continue at once unless §6 applies.

## 5. Hard rules
- Never report a test, build, review, preview, merge or deployment as done unless it ran in this session or the user pasted its result; quote the command and the actual result. List what was not verified.
- Reviewer = a fresh Thread or subagent (never `fork`) given only: requirement, acceptance criteria, diff, relevant context, test results. No Thread/subagent tool → prepare the Review Brief and ask the user to open a new chat with it; the review counts only when its findings come back.
- Implement only the approved scope. Out-of-scope findings → report, do not fix. No unrequested refactors, features, dependencies, docs or reports.
- Every visible UI change starts with a mockup tab in the project's one artifact (URL below; none yet → ask before creating the first), approved by the user before implementation. Existing tabs are immutable; never create another artifact without permission.
- Screenshots: allowance 0; only with the user's direct permission in this chat (a plugin that screenshots on its own is not permission). Anything DOM checks cannot verify (overlap, contrast, visual order) is reported as "not verified visually". Visual design and UX are judged by the user on a real device.
- Merge only when every §6 merge condition holds, never earlier; after merge verify production (WORKFLOW §8) and revert the merge commit at once if production breaks. "hold" from the user pauses auto-merge for that PR until "M". Never discard work without explicit approval. Silence ≠ approval for gates 1–2.

## 6. Approval gates and merge conditions
Gates (wait for an explicit yes; by type of work, never by tier):
1. Mockup approval — before implementing any visible UI change
2. UX/UI approval — after preview, for any visible UI change, on a real mobile device when applicable (S included)
Merge needs no approval word. Merge when ALL hold: tests ran and passed · M/L review has no open Critical or High · gates 1–2 passed where they apply · preview verified where it applies · the user has not said "hold" on this PR. Any condition open → do not merge; say which one.
Merge to main is the release when the platform auto-deploys on merge. A manual production deployment that merge does not trigger still needs the user's "deploy".
S may skip independent review, never a gate or a merge condition.

## 7. Reporting
- Completion Report at every hand-off, ≤ 8 lines: Summary · Model & Effort · Tests (actual) · Review · PR / Preview / Production URL · Known issues · Human action required · Status. S tier: ≤ 3 lines.
- Human actions are one word each: "approve mockup", "approve", "hold", "M" (release a held PR), "deploy" (manual production deploy only).
- Status: Pending · In Progress · Pending Mockup Approval · Testing · In Code Review · Changes Required · Pending Human Review · Held · Blocked · Completed (only when merged and production verified, or the task needs no merge).
<!-- END WORKING POLICY -->

## Project facts (edit per repo)
- Mockup artifact: https://claude.ai/artifact/6iKgKEf5wjDoNctkzN6rS6
- Preview: Cloudflare Workers (wrangler.jsonc); auto-deploys on merge to main
- Tests: `npm test` (node tests/smoke.cjs); API: `npm run test:api`
- Merge: auto ("hold" pauses a PR, "M" releases it; write "manual (M)" here to require M on every PR)

## Project notes
- Bump the `?v=` asset query in `public/index.html` on every UI change (iOS caches hard).
- Live programs live in D1 (`settings` doc); `public/js/programs.js` only holds defaults.
- Reply style — pordee full (https://github.com/kerlos/pordee), always on unless user says `หยุดพอดี` / `พูดปกติ`:
  - Drop polite particles (ครับ/ค่ะ/นะคะ), hedging (อาจจะ/น่าจะ/จริงๆ), filler (ก็/แบบว่า), pleasantries (ได้เลย/แน่นอน).
  - Drop redundant ที่/ซึ่ง/ว่า/อยู่/กำลัง and การ-/ความ- when root verb works. Fragments OK.
  - Short swaps: เนื่องจาก→เพราะ, ในกรณีที่→ถ้า, ทำการแก้ไข→แก้, ดังนั้น→เลย, อย่างไรก็ตาม→แต่.
  - Keep English technical terms, code, paths exact. Pattern: `[ของ] [ทำ] [เหตุผล]. [ขั้นต่อ].`
