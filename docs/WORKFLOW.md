# WORKFLOW v4.6 — read before any task that changes code, UI, config or docs, and again after the chat was compacted

Read more only when it applies: docs/WORKFLOW-UI.md (visible UI change, or a guide to make) · docs/WORKFLOW-RELEASE.md (change to the running app, §8) · docs/review.md (the user typed `review` or `review #12`).

## 1. Session capability check (first step; what is missing goes into the Execution Plan, §9)
Check: repo + shell (edit files, run commands) · Thread/subagent tool · custom agents (.claude/agents/reviewer.md usable) · artifact tool (mockups) · browser or Playwright (UI checks) · preview access (PR preview URL) · git push, PR creation and merge · choice card with buttons.
- Automated tests (M/L; S when tests exist) — mandatory. No shell → Blocked at that step; fallback: the user runs the Tests command and pastes the output, which counts as the run.
- Independent review (M/L) — mandatory. No custom agent and no Thread/subagent tool → fallback: the user opens a review chat with the Review Brief (§7); it counts when the findings come back.
- Mockup artifact (any visible UI change) — mandatory. No artifact tool → preview mode (WORKFLOW-UI): gate 1 is the branch preview. Neither possible → Blocked at gate 1.
- Preview (visible UI change) — mandatory. No preview possible → Blocked at gate 2; fallback: the user tests the branch build on their device and answers (§9). The preview must not write to production data (§8).
- impeccable skill — the design skill (WORKFLOW-UI). Missing → design by hand against design/base.DESIGN.md and the UX check fallback list; report "impeccable not available".
- layout-grid skill — the measuring tool (WORKFLOW-UI). Missing → run the UX check fallback list by DOM/Playwright; report "layout-grid not available".
- Playwright (MCP or library) — mandatory for a change to logic or to a screen (automatic check, §6). No browser → fallback: the user tries the listed steps on the test site, which counts as the check. Other browser checks are optional; missing → report "not verified" per skipped check.
- Git push / PR / merge — mandatory for hand-off. Missing → Blocked at that step with the commits ready.
- Choice card (a question with buttons, §9) — how the user is asked, every time. This chat has none → the typed block of §9; nothing to report.
Missing optional capability → continue and report the limitation. Missing mandatory capability → status Blocked when that step is reached. Never skip mandatory testing, review or human approval because the tool is missing; a manual fallback must meet the same conditions as the original step; never simulate output.

## 2. Topology
- Main session = Coordinator + Developer. All implementation, search and exploration happen here.
- Thread = a background run the agent opens (the app's Threads); same rules as a subagent: Execution Plan first, never `fork` for a review; model and effort per the app's Models settings. Threads/subagents only for review, L analysis, escalation and the roles of a `review` (core §3).
- Reviewer = the `reviewer` agent (tools Read, Grep, Glob — it cannot edit files or run commands) when custom agents are supported; else a fresh Thread or subagent. Without either: Review Brief (§7) + the user opens a new chat with it.

## 3. Workflow by tier
Standard order for every tier: mockup → gate 1 (visible UI change) → implement → self-validation → automated tests → independent review (M/L) → resolve blocking findings → commit & push → open PR → preview or test site → automatic check (§6) → the user tries it: gate 2 (visible UI change) → "deploy": gate 3, every job (one word after trying closes gate 2 too) → merge (core §6 conditions) → verify production → turn its switch on, when it has one → delete the merged branch (§8) → Completed.

### S
1. Execution Plan (§9).
2. Visible UI change → mockup tab (§5) → gate 1.
3. Implement; reuse existing components, functions and patterns; follow project conventions.
4. Run the relevant tests, lint and typecheck (no shell → §1 fallback). Visible UI change → UX check (§6).
5. Commit, push, open PR.
6. Logic or a screen changed → automatic check (§6) on the preview or test site, else locally.
7. Visible UI change → gate 2.
8. "deploy" (§8) → merge (core §6) → verify production → Completion Report (§9). No independent review.

### M
1. Execution Plan (§9).
2. Requirement unclear → ask, one question at a time. Visible UI change → mockup tab (§5) → gate 1 before implementation.
3. Plan inline in ≤ 10 lines (files, steps, tests; for a new feature or risky change also the switch, the way back and the restore point, §8). No plan file.
4. Implement. Add or update tests for the changed behaviour; write the failing test first when a test harness exists.
5. Self-validation: relevant unit/integration tests, build, lint, typecheck; UI → §6 technical checks and UX check.
6. Execution Plan for the reviewer → independent review (§7) via the reviewer (§2).
7. Fix Critical and High findings; re-run affected tests; the reviewer re-checks only the fixed findings and related regression risk. Same finding fails twice, or "wrong approach" → escalation (core §3).
8. Commit, push, open PR.
9. Logic or a screen changed → automatic check (§6) on the test site. A fix made here → re-run the affected tests; the reviewer re-checks that fix only.
10. Behind a switch → the user tries it on the test site → "deploy" → merge switched off → verify production → turn on (WORKFLOW-RELEASE). Otherwise: visible UI change → gate 2 → "deploy" (§8) → merge (core §6) → verify production.
11. Completion Report (§9) → Completed.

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

- Visible UI change → read docs/WORKFLOW-UI.md first: mockup tabs, preview mode, design loop, design critique, UX check. No visible UI change → skip it.

## 6. Testing & validation
- Choose by scope and risk: unit, integration, e2e, build, lint, typecheck. Not every suite every time.
- UI technical checks via DOM, browser API or Playwright: visibility, position and size, overflow, navigation, user interaction, form validation, console errors, responsive breakpoints.
- Visible UI change → design critique and UX check, in docs/WORKFLOW-UI.md. An open High from the UX check blocks the merge.
- Automatic check on the test site — every change to logic or to a screen, before the user is asked to look and before merge. The agent runs it by itself, with the Playwright MCP when the session has it, else the Playwright library already installed:
  1) Walk the changed flow from start to end as a real user would, on a phone and on a desktop width, plus one case that must fail (e.g. a wrong value). A feature with a switch: once on, once off.
  2) Screenshot each changed step just before the press and look at it: layout, wrong or missing text, wrong state, wrong numbers. The same pictures become the user's guide (WORKFLOW-UI, Picture guide). Also check for console errors and failed requests.
  3) Then try it like somebody who cheats, wherever this change can be cheated: open another person's bill or data, reach an admin page without signing in or with a lower role, change a price or an amount in the request itself, pay or submit twice, use a used-up code. None may work. Nothing here to cheat → say so in one line.
  4) Fix what it finds and run the failed step again. Report which flows ran, the actual result and what was not checked; when a screen changed, attach the screenshots the user needs to check it.
  - Made-up data only, on the test site (§8). None yet → the same check on the app running locally. Never on production, where only the read-only look after a release (§8) is allowed.
  - It does not replace the automated tests, the independent review or the user's approval at gate 2.
- Screenshots (core §5): as many as the check needs. The user gets the few that matter, not every one, as attachments in the chat or in an artifact, never committed to the repo. Take them with made-up data; a picture from production hides real customers' data first. A session that cannot take screenshots → "design critique and automatic check not done: no screenshots" in the report.
- Integrity: quote the command and the actual result; never infer a pass from reading code; failed test → fix the code and re-run; never hide a failure or known issue. No test or check is deleted, skipped, switched off or made easier to get a pass. One that is wrong because something new was agreed → tell the user before changing it, and name it with what was agreed in the PR and in the review package. Automated pass ≠ UX approval.

## 7. Independent review
- Package = requirement, acceptance criteria, the full diff text (`git diff <base>..<head>`, produced by the main session), the test command with its actual output, relevant architecture context. Never the session history. The reviewer may read repo files for context but runs nothing and edits nothing.
- Scope: requirement compliance, acceptance criteria, correctness, business logic, security, data integrity, regression risk, error handling, performance, maintainability, test coverage. Outside the diff only for regression risk.
- The reviewer does not rewrite the implementation, add requirements, change design, judge aesthetics or ask for screenshots. Missing test output, or output that does not match the diff → High ("tests not verified"). In every round: a test or check that is gone, skipped or easier to pass than before, with nothing agreed behind it → High ("check loosened"). When the design rather than the code is the problem, the reviewer states "wrong approach" explicitly (this triggers escalation, core §3).
- Severity: Critical (security, data loss, system failure) · High (requirement, business logic, significant regression) · Medium (quality, maintainability) · Low (suggestion). A release that breaks a §8 safe-release rule (no way back, a data change the previous version cannot run with, a data change with no restore point, or a preview or test site that can reach production data or real people) = High. Critical and High block the merge; Low is reported, never a reason to widen scope.
- The user's word `review` is something else (docs/review.md): it tries the project on the test site and proposes what to do next. Neither stands in for the other.
- Review Brief (for a user-opened review chat): the package above + "Review only. Report findings by severity with file:line; say 'wrong approach' if the design is the problem. Do not implement."

## 8. PR, merge & deployment
- Order: commit & push → open PR → the platform builds the preview (e.g. Cloudflare Workers, Railway) → open the preview URL and confirm it responds → gate 2 if a visible UI changed → "deploy" → merge when every core §6 condition holds → confirm the production deploy succeeded (platform build status or the production URL responds) → Completion Report.
- Going live waits for "deploy" (core §6 gate 3) — every job. Ask once, with the message in §9, when only the user's part is left.
  - One "deploy" covers what the question named, nothing added later: pressed, the jobs on that card; typed, the jobs in the one question it answers (several questions open → §9). "deploy #12" only that one. "deploy แต่ปิดไว้", or "deploy" with "not open yet" → live with the switch off, until the user says to open it.
  - A PR that waits can fall behind: main moved, or the code changed after the checks → bring the branch up to main and run the tests and the automatic check again before the merge. What the user tried now behaves differently → ask them again.
  - Risk level — named with its reason every time "deploy" is asked. It only says whether the user may let such jobs go live by themselves; how much is checked follows the tier. Two levels fit, or unsure → the higher.
    - Low: the app works exactly as before (a typo, a guide, a test, a policy update).
    - Middle: something new, or another way of working that touches nothing under high, even when it looks the same (a new button, faster, cache, how data is fetched, a dependency update).
    - High: money · customers' data · access rights · LINE, mail or other messages to real people · database structure · anything that cannot be undone.
  - Going live by itself is off from the start. Only the user turns it on, by naming the level; the agent never does, and records it in Project facts with the date. Low can be opened; middle only for jobs with a switch; high never, nor a job the user has to look at or try. Such a job goes live alone, never with others that wait, after the automatic check passed on main plus this job only, and is reported at once. One of them breaks production → off again for every level until the user turns it back on.
- No preview possible → say so and why; §1 fallback. Never report a merge or a deployment as done without checking it.
- Read docs/WORKFLOW-RELEASE.md before a change to the running app: the two sites, platform limits, admin page, safe release (switch, way back), restore point for data. S without a visible UI change → skip it; the way back is a plain revert.
- Preview for the user = own data. Before the user is asked to try a preview, check which database, storage and accounts it uses. It reaches production → do not ask them to try anything that saves; use the test site, or offer to set one up (WORKFLOW-RELEASE). A change with nothing to save (copy, colour, spacing) may be looked at there; say "look only".
- Clean up after merge — every tier, policy updates included. Once production is verified, delete the task's own remote branch (`git push origin --delete <branch>`, or the PR's "Delete branch"); GitHub may have done it already. The code is in main and going back uses the merge commit, so nothing is lost. The platform then removes that branch's test address by itself; free plans hold about 100 per app and a full list blocks new ones.
  - Only a branch whose PR is merged and that this task made. Never main, a branch with commits that are not in main, one with an open PR, or another thread's branch. A PR closed without merging → keep its branch and ask.
  - Cannot delete it here → name the branch in the report.
  - The platform says its limit is reached → count the old test addresses, tell the user, and ask once before deleting any in bulk. Never touch the production app or a database for this.
- Production breaks after merge, or the user reports breakage → go back first, find the cause after: switch the feature off, else return to the previous version on the platform, else revert the merge commit. After a platform rollback also revert the merge commit on main, so the next deploy does not bring the fault back. None of this waits for "deploy"; the fix does. Confirm the site works, report, status Changes Required.
- Production changed by hand (a deploy command, a migration, a setting or secret) → only after the user's "deploy". Corporate or proxy-restricted environments: report the limitation; do not work around it.

## 9. Messages and hand-off
- Every message is short: the user reads it on a phone, between other things. What came of it stands first, then only what the next press needs: one screen, at most five lines of one sentence each, and under them the question. Two may be longer: several jobs in one release (a line for each), and the report of a `review`, which has a form of its own (docs/review.md). How it was done, test output, what the review found, Model / Effort and what changed where go into the PR, not into the chat. What the user has to know is never in the PR alone: a risk, something that failed or was not tried, a fault found outside this job → one line in the message too.
- Execution Plan (core §4) — the first message of every job that changes something. One form, the same in every project and every tier:

  ```
  **Execution Plan**
  - **งาน:** <what will be done and what will be checked, in everyday words>
  - **Tier:** <S / M / L>
  - **Model / Effort:** <as the app shows them, else ตามที่ตั้งไว้ในแอป>
  - **เป้าหมาย:** <what is better when it is done>
  - **เหตุผล:** <why it is needed, or why it is done this way>

  <ยังไม่ต้องทำอะไรครับ> และจะไม่ merge จนกว่าคุณจะสั่ง deploy
  ```

  - One short line for each. Title, labels and order stay as they are, so the user finds everything in the same place every time. Several jobs at once → one plan may cover them all, naming each.
  - The last line is never left out, and it is true for this job. The user has something to do now → "ตอบคำถามข้างล่างก่อน" in place of "ยังไม่ต้องทำอะไร", and the card or the block (below) comes right after; or say what they get next ("เดี๋ยวส่ง mock ให้ดู"). A merge puts nothing live here → "จะไม่ขึ้นเว็บจริง" in place of "จะไม่ merge". The user lets this risk level go live by itself (Project facts) → "ตรวจผ่านแล้วจะขึ้นเว็บจริงเอง แล้วรายงานให้".
  - This session cannot do something the job needs (§1) → one more line after เหตุผล: "- **แชทนี้ทำไม่ได้:** <what, and what happens instead>". Nothing missing → no such line.
  - Before a Thread, an agent or the reviewer → the same form; งาน says who does what ("ให้ agent อีกตัวตรวจโค้ด"). The tier changes → title **Execution Change**, Tier "S → M", and เหตุผล says what made the job grow.
- Completion Report (core §7) — in the PR's description, a line for each item, kept up to date as the job goes on; the chat does not repeat it. A job without a PR → in the chat, ≤ 8 lines (S ≤ 3). Status stays Pending Human Review until the user answers, Pending Deploy until "deploy", Held until the user says to go on; Completed only after production is verified.
- Waiting for the user — one form in every project and every chat. The user has to approve, choose, answer or try something for real → that stands last in the message, once, and always looks the same.
  - Buttons first, every time. The chat can show a choice card (a question with buttons: the decision card of a project, AskUserQuestion in Claude Code) → a message says what is ready, holds the link to try and ends with the line ยังไม่ตอบ (below), and the card comes right after it: one question that names the job, 2 to 4 buttons, and under each button one line on what happens when it is pressed.
    - Go live, "ขึ้น<what>บนเว็บจริงไหม": `deploy` ขึ้นเว็บจริงทันที · `ขอแก้ก่อน` บอกว่าอยากแก้ตรงไหน · `ยังไม่ขึ้น` พักไว้ จนกว่าจะบอกให้ทำต่อ. The job has a switch → a fourth may stand after `deploy`: `deploy แต่ปิดไว้` ขึ้นเว็บจริง แต่ลูกค้ายังไม่เห็น.
    - A mockup, or a preview that more work follows, "<what>แบบนี้โอเคไหม": `approve` อนุมัติ<ภาพนี้ / งาน #12> เริ่มทำของจริง ลองได้ที่เว็บทดสอบ ยังไม่ขึ้นเว็บจริง · `ขอแก้ก่อน` บอกว่าอยากแก้ตรงไหน. The word is the same at every step, so the line under it always starts with what is approved.
    - Anything else that changes the real site, its data or its settings (a script, a migration, a secret, a switch that is still off): the question names it ("เปิดให้ลูกค้าใช้เลยไหม", "แก้ข้อมูลจริงเลยไหม"), and the button that does it is `deploy`, with what happens under it · `ยังไม่เปิด` or `ยังไม่ทำ`.
    - Something only the user can try for real once it is open (a payment, a message to a real person), "ลอง<what>จริงแล้วถูกไหม": `approve` ถูกแล้ว ปิดงานนี้ได้ · `ไม่ผ่าน` ปิดของใหม่ทันที แล้วหาสาเหตุ. Going back needs no `deploy`, so this button may do it.
    - The end of a `review` (docs/review.md), "เลือกข้อไหนต่อ?": `ข้อ 1` and so on, one button for each proposal · `พักไว้`.
    - Any other choice: one button for each way, the recommended one first, with its reason. A way that changes the real site, its data or its settings has the word `deploy` on its button, whatever the question is.
  - Every question says whether it has to be answered now and what happens until then, in the line **ยังไม่ตอบ:**, the last one of the message above the card (a card without a message → at the end of its own text). It starts with one of three, so nobody has to guess:
    - `ไม่รีบ` = nothing stands still. Then where the job waits: "ไม่รีบ งานรออยู่ที่เว็บทดสอบ เว็บจริงยังเป็นของเดิม".
    - `งานหยุดรอ` = this job cannot go on without the answer. Then what stands still: "งานหยุดรอ ยังเริ่มเขียนไม่ได้".
    - `รีบ` = something real is lost while it waits. Then what is at stake: "รีบ ลูกค้าใช้ได้แล้ว แต่ยังไม่มีใครลองจ่ายจริง"; a real time limit is said too. Only when it is true; never a day or an hour made up to hurry the user.
  - This chat has no buttons → the message ends with this block, always these lines in this order, and nothing after it:

    👉 **รอคุณ: <what waits, in a few words>**
    - **ลองก่อน:** <the link, and how many screens there are to follow>
    - **ถ้าโอเค พิมพ์:** `<approve / deploy>`
    - **พิมพ์แล้ว:** <what is approved, and what happens then>
    - **ถ้าไม่โอเค:** บอกว่าอยากแก้ตรงไหน
    - **ยังไม่ตอบ:** <ไม่รีบ / งานหยุดรอ / รีบ, and what happens until then>

    Nothing to try → no line ลองก่อน. A choice between ways → in place of the first four lines the ways, numbered, the recommended one first with its reason; the user types the number. A way that changes the real site, its data or its settings never gets a number, it takes the word `deploy`. A question only the user can answer → the first line is that question, under it one example of an answer. The line ยังไม่ตอบ is always there.
  - Several matters wait at once → each is asked as if it stood alone, with its own message (the link to try, the risk, what was not tried) and its own card, the one that holds work up first. Never a list with the questions inside its sentences, never a question hidden in a report; what needs no answer is not among them. The user asks what waits for them ("มีอะไรรอฉันบ้าง") → only the open matters, each with its message and card again; none → "ไม่มีอะไรรอคุณครับ". The chat keeps only one card open → say how many wait, and send the next one after the answer. No buttons → one block for all of them; a line with nothing to say falls away, ยังไม่ตอบ never; the last line is an answer to copy:

    👉 **รอคุณ: <how many> เรื่อง**
    1. **<the question, with the number of the job>**
       - **ลองก่อน:** <the link, and how many screens there are to follow>
       - **ควรรู้:** เสี่ยง<ต่ำ / กลาง / สูง> เพราะ<why> ยังไม่ได้ลอง<what>
       - `<approve / deploy>` <what is approved, and what happens then> หรือบอกว่าอยากแก้ตรงไหน
       - **ยังไม่ตอบ:** <ไม่รีบ / งานหยุดรอ / รีบ, and what happens until then>
    2. **<a question with ways>**
       - `ก` <the recommended way, and why> · `ข` <the other way>
       - **ยังไม่ตอบ:** <ไม่รีบ / งานหยุดรอ / รีบ, and what happens until then>

    ตอบทีเดียวได้ เช่น `1 deploy 2 ก`

    A way that changes the real site, its data or its settings never gets a letter, it takes the word `deploy`.
  - Two words, never another. `approve` = fine, go on with the next step; it never reaches production. `deploy` = do it on the real site: put the job live, or change its data or settings as asked.
  - A pressed button counts as the typed word, for the question on that card and the jobs named on it alone, nothing added later. `approve` for a mockup is not `approve` for the work that was tried. A card shown as an example, one whose job changed since, or one that closed without an answer (a time limit, a new message) approves nothing → ask again.
  - One card, one question. Several jobs ready to go live are one question → one card that names them all (§8). Typed, the word carries the number of the job, `deploy #12`; a number in front is the place in the list, `1 deploy`. A word alone counts when only one open question takes it. More than one takes it, or it can be read two ways (`deploy 1`) → ask which one, and do nothing until then.
  - Still typed by habit, never asked for (คำเดิม): "approve mockup" = `approve` · "approve" after trying = fine, but nothing goes live yet · "hold" = `ยังไม่ขึ้น`.
  - Nothing waits for the user → the message ends "ยังไม่ต้องทำอะไรครับ".
- "Try it" message — every time the user is asked to open a mockup, a preview, a test site or the real site. Same shape in every project, sent as a message the user sees verbatim, and then the question in the form above:

  ```
  🧪 **เว็บทดสอบ: <what is new, in one sentence>** (ข้อมูลสมมติ กดเล่นได้)
  - **ลองก่อน:** <address that opens the changed screen directly> ทำตามภาพ <N> จอ <address of the picture guide>
  - **ควรรู้:** เสี่ยง<ต่ำ / กลาง / สูง> เพราะ<why> ยังไม่ได้ลอง<what>
  - **ยังไม่ตอบ:** ไม่รีบ งานรออยู่ที่เว็บทดสอบ เว็บจริงยังเป็นของเดิม
  ```

  - One sentence a line; labels and order stay as they are. Everything was tried → without "ยังไม่ได้ลอง…".
  - Steps to press are never words alone. Make the picture guide first (WORKFLOW-UI, Picture guide), then write the message: the guide shows where to press, what is new and what must be seen, the message does not tell it again. A single press → one picture with the message, and "กด <where> ต้องเห็น <what>" in place of ทำตามภาพ. A code, or who to sign in as → after the address, only when it is needed.
  - A mockup → this form instead:

    ```
    🖼️ **ภาพตัวอย่าง: <what is new, in one sentence>** (ข้อมูลสมมติ ยังไม่ใช่เว็บจริง)
    - **ลองก่อน:** <mockup address> แท็บ <number and name> ทำตามภาพบนสุดของหน้า <N> จอ
    - **ยังไม่ตอบ:** งานหยุดรอ ยังไม่เริ่มทำของจริง
    ```

  - The question asks for "deploy" whenever the job is ready to go live, so one press is enough; for "approve" after a mockup, and when more work follows (preview mode), then without the risk level.
  - The typed block follows → ลองก่อน and ยังไม่ตอบ stand in the block alone, never twice.
  - Nothing for the user to try → the same message to ask for "deploy": first line "🚀 **พร้อมขึ้นเว็บจริง: <what changes, in one sentence>**", no line ลองก่อน. Several jobs → a line for each above ควรรู้, "- **#12 <what>:** เสี่ยงสูง เพราะ…", and ควรรู้ then says only what was not tried.
  - The real site → first line "🟢 **เว็บจริง: <what is live>**", then "- **ดูที่:** <address>" and what not to tap there, because it is real; ควรรู้ only when something was not tried. Nothing is asked → it ends "ยังไม่ต้องทำอะไรครับ".
  - The page reaches real data (§8 "look only") → "(ของจริง ดูอย่างเดียว)" in the first line.
  - Words a first-time user understands. No branch, preview, Worker, D1, PR or tier in it; those go in the Completion Report. A password goes in only when it opens made-up data.
  - Open the link and walk the steps yourself first; a link that was not opened is not sent.

## 10. Repo setup files (installed with the policy)
- `.claude/agents/reviewer.md` — read-only reviewer (tools Read, Grep, Glob; no Bash, no Edit, no Write). It has no `model` field, so it inherits the app's default for subagents. After the first review in a repo, check the model it reports: if it is the Coordinator's model rather than the Threads model, add `model: opus` to its frontmatter (S change). install.py keeps that line on every update and replaces the rest of the file.
- `.claude/settings.json` — pre-allowed safe commands (tests, typecheck, lint, build, git read, branch create, commit, push, revert, PR create/list/view/checks, workflow runs) so work does not stall on permission prompts; merging a PR is left out on purpose, because it goes live; force-push, hard reset, branch deletion and clean stay denied. Prefix matching cannot catch every flag order, so the real guard is GitHub branch protection on main (block force pushes and deletions, require a PR), enabled once per repo by the user. Adding a command to `allow` is an S change; its PR names the command and why.
- A permission prompt for a command not on the list → ask the user; never work around it. Pre-allowing a command never bypasses a gate or merge condition (core §6).
- settings.json exists already → merge, never overwrite: keep the repo's own entries, add missing ones, no duplicates.

## 11. Policy updates
- Auto-update (core §0): fetch `https://raw.githubusercontent.com/fk01/working-policy/main/files/CLAUDE.policy-block.md` (or clone the repo) and compare `Policy version`. Newer (compare number by number: 3.10 is newer than 3.9) → run INSTALL.md as its own S PR before the task's own branch, then re-read CLAUDE.md and this file from that branch and follow them at once. The PR waits for "deploy" like every job: name it on the card that asks for the task's own (no buttons: in the line พิมพ์แล้ว), so one answer covers both. An install PR is open already → use that one, never open a second (INSTALL.md). Same or older → continue silently. Fetch fails → "policy update check skipped: <reason>" in the report; never block the task on it. Never downgrade.
- A new version replaces only the block between `<!-- BEGIN WORKING POLICY -->` and `<!-- END WORKING POLICY -->` in CLAUDE.md and replaces docs/WORKFLOW*.md and docs/review.md whole. Project facts and Project notes are kept; old policy text is never kept; a repeated install must not duplicate anything. The PR description lists every rule changed.
