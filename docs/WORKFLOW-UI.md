# WORKFLOW-UI v4.6 — read for every visible UI change, before the mockup, and before making a guide

Part of docs/WORKFLOW.md; "§" numbers point there, "core §" to CLAUDE.md.

## Mockups & artifacts
- Every visible UI change (new screen, flow, layout, copy, colour, spacing, single component) gets a mockup tab first; the user approves the tab; implementation follows it exactly.
- UI design loop (every mockup tab and every visible UI change; the user never has to name a skill or command):
  1) impeccable — the agent lets impeccable route to the command(s) the request needs (e.g. critique, layout/arrange, distill for clutter and repeated information, clarify for copy, adapt for mobile, audit for accessibility) and applies them within the base.
  2) look — design critique from screenshots (below); fix what it finds.
  3) measure — layout-grid `check_layout.py` at 375/768/1200 until PASS (UX check, below).
  4) gate 1.
  Copy-only or colour-only tweaks may skip step 1. Implementation follows the approved tab exactly; steps 2–3 run again on the real screens before the PR. Nothing may change scope or override an approved tab: such findings are reported, not applied.
- One artifact per project, always the same ID and URL (in CLAUDE.md). None yet → ask before creating it. Mockup = an interactive HTML page; never a screenshot, photo or generated image.
- Design baseline — `design/base.DESIGN.md` (installed and replaced by the policy; never edit it in a project) is the default for every UI decision: color roles, Thai-aware type scale, spacing, shape, depth, components and Do/Don't. The project's `DESIGN.md` records only its brand (accent and other color values, fonts, light/dark theme, imagery) and deliberate deviations, each with one line of why. No project DESIGN.md yet → create one that states the brand values and says "everything else: design/base.DESIGN.md". Precedence: layout-grid numbers and accessibility > project DESIGN.md > base > impeccable's defaults. impeccable works within the base; a skill suggestion that contradicts it → report, do not apply. Never copy Apple's fonts, logos, imagery or copy.
- Real-app mockups — every mockup tab must look like the real app, never a from-scratch imitation:
  - Existing screen: open the real page (dev server or production), capture its rendered HTML with the computed/linked CSS, real fonts and the data shown, put that capture in the tab, then apply only the proposed changes on top. Make it clickable for the changed flow with small scoped JS; app JS is not copied.
  - New screen: build it inside the real app's shell (real header, nav, footer captured as above) using the app's own CSS and tokens, with realistic data taken from the app (no lorem ipsum, no invented brand).
  - web-artifacts-builder tabs follow the same rule: import the captured CSS and tokens, reuse the app's real markup structure, and match the captured screen before changing anything.
  - Before showing the tab: screenshot the real screen and the tab's unchanged parts side by side; any visible difference that is not part of the proposal → fix it.
- How to use it — every new mockup tab tells the user what to do with it. A mockup that only looks like the app leaves them guessing what changed:
  - A picture guide (form and making: "Picture guide" below) on top of the tab, outside the app's own screen. Its first line also says "ของใหม่ N จุด". Its pictures are the tab's own screens, or small copies of them; the screen to press stands below it and stays interactive.
  - Something to type → the step says what: a value that works, then one that must be refused.
  - What is new carries the number of its step on the screen to press too, so nobody has to scroll and search.
  - The guide and the numbers belong to the mockup: they are never implemented, and do not count as a difference when the tab is compared with the real screen.
  - A small change with a single press, or with nothing to press → one picture with the same marks.
  - The message that sends the tab says what is new and how many screens there are to follow (§9, mockup form).
  - Preview mode → nothing on the page, because it is the real app; the guide stands where the one for a change to try stands (below).
- Preview mode (user says "preview" for the task, the change needs real data, real JS or real performance to judge, or the session has no artifact tool): skip the artifact tab; implement on the task branch, deploy the branch preview, and gate 1 = the user's approval of that preview on a real device. Nothing merges before that approval; rejected → revise on the branch or close it without merging. Gate 2 is then the same preview after review fixes.
- Tabs are numbered in order and appended at the end; a new tab carries a "ใหม่" badge until approved; the tab name says what it shows or changes (e.g. `9 ลงชื่อ v2 · จำนวนรับ/สำรอง`).
- Each tab is wrapped in `<section id="t<n>">`; every CSS selector of that tab starts with `#t<n>`; its JS is an IIFE that touches only `#t<n>`. Shared code = the tab switcher only; never change shared CSS or JS in a way that alters an earlier tab.
- Existing tabs are immutable; only a tab that holds nothing but a guide is updated in place, when its pictures are taken again. Keep the anchor comment `<!-- APPEND_TAB -->` at the end of the tab container so a later session appends without reading the whole file.
- web-artifacts-builder exception: a tab that needs heavy state, routing or many components may be built with the web-artifacts-builder skill (React + Tailwind + shadcn). Build that tab alone; save its bundle as its own file in the same artifact (e.g. `t<n>-<name>.html`) and embed it inside `<section id="t<n>">` as `<iframe sandbox="allow-scripts" src="t<n>-<name>.html">` (no `allow-same-origin`) so its CSS/JS cannot touch other tabs. Fallback when the src iframe renders blank: `srcdoc` (HTML-escaped bundle). The user confirms the tab renders on a real device before gate 1. Never rebuild, re-bundle or change an earlier tab; the source stays out of the artifact. Same numbering, badge and gate 1 as any tab. Use it only when plain HTML would be clearly worse; say why in the Execution Plan. Standalone artifacts outside the project mockup (tools, dashboards) may use the skill freely.
- Mockup tabs exist only in app sessions. A session without an artifact tool (terminal Claude Code) uses preview mode, unless the user prefers to make the tab in the app first.
- Cannot keep the same artifact or URL → stop and tell the user before anything else.

## Picture guide
Every guide is told in pictures, screen by screen, never in words alone: the one on a mockup tab, the one for a change to try, and the app's own manual. Whoever follows it only looks, presses and goes on to the next picture.
- The form:
  - One picture for one press, in the order it happens (typing into a field counts as a press; a form filled in at one go is one picture, the frame around its fields): the app's own screen as it looks just before that press, with made-up data, at the size it is used at. Never a drawing of it, never two presses in one picture.
  - Above it, its number and the press in a few words, with the button's name exactly as on the screen: "2 กด ใส่ตะกร้า". One short line more only when it helps: what to type, "ไม่ต้องโอนจริง".
  - On it, a red frame around the one thing to press, and from that frame a red line with an arrow to the next picture. The line runs over no other button and no words: something stands beside the frame → it leaves under it. A crowded screen → everything but the thing to press is faded.
  - What is new, or must be seen → that step is green and says it: "ของใหม่: …", "ต้องเห็น …". Nothing to press there → "ดูอย่างเดียว".
  - Another person, page or device → a band across with its name, and a button that opens it: "ไปที่หน้าครัว".
  - The first line says how to follow it and how long it is: "กดตรงกรอบแดง แล้วตามเส้นไปจอถัดไป มี 6 จอ". The last box says "จบแล้ว" and what to do then: go back to the chat and answer there (`approve` or `deploy`), or say the number of the screen that was different.
  - Phone: pictures under each other. Computer: in rows, and the line goes on to the next row. Every step is seen without opening anything.
- How to make it:
  1) One guide shows one thing from start to end. It starts at the screen nearest to the change; opening the app and signing in are in it only when they changed.
  2) Walk it with Playwright on the test site (a mockup: on the tab itself). At every step read where the button is (its box), take the picture, then press. A step that does not work is fixed first, never left out.
  3) Draw frame, number and line over the pictures from those boxes, in HTML or SVG, so that nothing is placed by eye. The words of the step are the picture's alt text.
  4) Look at it at 375px and on a desktop width like somebody who has never seen the app, and follow it once.
  5) A screen changed → its pictures are taken again before the guide is sent or released. A picture that differs from the app is a bug.
- Where it stands:
  - Mockup → on its tab ("How to use it", above).
  - A change to try → a new tab of the project's artifact, "ทำตามทีละจอ · <what>"; no artifact tool → the pictures go with the message, in order and numbered. Somebody else has to follow it → check that they can open it, else give the user the pictures as files to pass on. Asking others whether a thing is easy to find → tell them the goal only, and send the guide when they are stuck.
  - The app's own manual, when it has one → in the app, with pictures from the test site. It opens with who is reading (customer, staff, owner), then a list "อยากทำอะไร"; each line opens the guide of that one thing. It says plainly what does not work yet. A manual in words gets this form topic by topic, when a topic is changed anyway; it is never rewritten unasked.

## Design critique and UX check
- Design critique (look before measuring) — every visible UI change and every mockup tab, before the UX check: screenshot each changed screen at 375px (plus 768 and 1200px when the layout changes) and critique it as a designer and as a first-time user: what looks wrong, crooked, muddy, cluttered or confusing; background bleeding through overlays; disabled states that look broken; placeholders styled like values; missing states (today, selected, empty, loading, error); dead space; content that tells the user nothing. List findings ordered by impact with a concrete fix each; fix them in the tab before the UX check. Findings that change scope or the approved design → report, do not change.
- UX check — every visible UI change, before the PR: layout-grid `check_layout.py` on the changed screens at 375,768,1200 (overflow, off-scale spacing, crooked edges, uneven card heights, targets < 44px) plus impeccable `audit` for accessibility (contrast < 4.5:1, icon-only control without label, no visible focus). All of those = High: fix before merge. Everything else = Medium/Low in the report. Findings never widen scope or override the approved mockup; such a finding → report it, do not change it.
- UX check fallback (skill not available): verify by DOM/Playwright the same High list (contrast 4.5:1 text / 3:1 large text and UI parts, touch targets ≥ 44×44px with ≥ 8px spacing, labels on icon-only controls and inputs, visible focus, no horizontal scroll at 375px, body text ≥ 16px, errors next to their field, loading feedback on async actions, reduced-motion respected, no emoji as icons) and report which skill was not available.
