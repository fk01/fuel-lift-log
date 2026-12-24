# WORKFLOW-RELEASE v4.3 — read before a change to the running app, except S without a visible UI change

Part of docs/WORKFLOW.md; "§" numbers point there, "core §" to CLAUDE.md.

- Two sites — every app has both from its first version, whatever its size, no exception: production and a lasting test site. Nobody weighs whether one is needed, and branch previews alone are not one.
  - Each is its own Worker (another platform: its own service), made from the same repo and the same code; only the config differs. The test one carries the app's name with `-test` at the end, and its address never changes.
  - Apart from production: own database, own file storage, own secrets; an app without a database has none here either. Customers and orders are made up, never a copy of real ones; public data (products, prices, photos) may be copied. Never one URL that switches between the real and the test database.
  - It reaches no real people and no real money: stand-ins answer for mail, messages and payment, so those steps are tried too. Closed to outsiders and hidden from search engines; the agent has its own way in (test login, test keys for bot checks), kept out of the repo.
  - What runs where: the lasting address runs `main`, so it is the real site with made-up data. Every other branch gets an address of its own, made from the test Worker and with test data; a job is tried there before it goes live. Scheduled jobs run on the lasting address only (platform previews often run none). The production Worker builds `main` and nothing else: its branch builds are switched off once the test site is up.
  - Cloudflare Workers:
    - The test Worker has its own config file, `wrangler.test.jsonc`, and builds with `npx wrangler deploy --config wrangler.test.jsonc` on `main` and `npx wrangler preview --config wrangler.test.jsonc` on the other branches (Wrangler 4.135.0 or later). Without `--config` it takes production's file, database included. After its first build, read on the platform what it is bound to before anybody opens it.
    - The `previews` block of that file names the test database and storage for the branches. Secrets go in the test Worker and again in its previews base settings, so every new branch has them; never production's values. A service binding always calls a deployed Worker, so point it at a test one. Durable Objects are separate by themselves, and each branch starts empty.
    - A test in the repo fails when the two config files name the same database, storage or namespace.
    - Never use a Version URL (`wrangler versions upload`, the older "preview URL") of the production Worker: it runs on production's resources.
  - Railway: a second service with its own variables. A PR environment copies the variables: make sure none of them points at a production database, storage, mail or payment account.
  - Free plan only: check the platform's limits, which count for the whole account, and tell the user the cost before creating it; anything that can bill → ask first.
  - One line in Project facts: `Test site: <lasting address> · <how to get in: where the code is kept, never the code itself>`. The branch addresses go in the Preview line, with "own data: yes".
  - Existing app without one → tell the user once what is missing and offer it as a task of its own. Never build it unasked inside another task, and never hold another task back for it. Until it is there, a branch preview with its own data takes its place; not even that → try it locally with made-up data, release new features switched off, and write "not tried on a test site" in the report. Never use production data to try things out.
- Using the test site:
  - A change to the running app is tried there before merge; S without a visible UI change may skip it.
  - A switch does not replace it: the switch hides a feature on production, the test site is where it is tried switched on, with other data.
  - A migration runs on the test database first; on production only after "deploy", before the merge that needs it (restore point below).
  - Easy to tell apart: every page of a test site or preview, back office included, shows a strip with the words "เว็บทดสอบ", and its browser tab title starts with "[ทดสอบ]". Same look in every project: a thin strip along the top, amber (#F5B301) with dark text (#1D1D1F), 12px or larger, always visible while scrolling, not closable; the page, a sticky header included, moves down by its height so it covers nothing.
    - It is switched on by the test or preview config, or by matching the test addresses; never by "not the production address", so a new real domain can never show it to customers.
    - The automatic check (§6) confirms it is there on the test page; the look after a release confirms it is not on the real site. On the real site = High.
    - Approved by the user for all projects on 2026-12-23: no mockup or gate 1 for the strip itself. Missing → add it in the same PR as the next change the user is asked to try. A project with a mark of its own → replace it with this strip in that same way, so all projects look alike.
- Admin page — every app has one, whatever its size. There is no "not needed yet": a project that wants none does not install this policy.
  - It lets the user run the app without calling an agent. At least: see and correct the data the app keeps, and turn each new feature on and off (the switches under Safe release). What else it holds is agreed in its mockup.
  - Sign-in comes first, and the server checks it on every request, for the page and for every address behind it. A hidden link is not a lock; the automatic check tries to get in without signing in (§6).
  - New app → part of its first version, mockup first like any other screen.
  - Existing app without one, or whose admin page cannot correct data or has no switches → tell the user once what is missing and offer it as a task of its own (L). Never build it unasked inside another task, and never hold another task back for it.
  - One line in Project facts, written in the PR of the app's next task, never by a policy update: `Admin page: <address> · <how to sign in, never the password> · missing: <what, or nothing>`, or `Admin page: none yet, offered <date>`.
- Safe release — update during the day without closing the system. Scale it to the change:
  - Every release: know the way back before merge (which version, by which step). A plain revert is enough for S and for repos with no real users yet; no extra work or PR text needed.
  - New user-facing feature, or risky change (tier L, or any risk touchpoint in core §2) that real users will meet: add one `Release:` line to the PR: who tries it on the test site before it opens · what is watched after · the way back. Use both, each for its own job; one that does not fit → say which and why in the `Release:` line:
    1) Feature flag — every new feature gets its own switch, so only the broken one is turned off and the rest keeps working. New features start off. Not for bug or security fixes, copy or styling. The switch sits in the admin page (none yet → a setting on the platform until there is one), works in production without a new deploy, and the server enforces it, not only the screen. When off, users see in plain words that it is unavailable and what to do instead.
    2) Blue-green — the old version stays ready beside the new one, so users can be moved back at once. A platform's rollback to the previous version counts.
  - Use what the platform and the app already have. A new service, dependency or paid plan for this → ask first (§4). Neither fits → release at the quietest time.
  - Everyone on production sees the same version: never split visitors between an old and a new one, by percentage or by group. The first try belongs to the user and their team, on the test site.
  - Order for a change behind a switch — the user approves twice, the mockup and "deploy":
    1) Mockup approved (gate 1, visible UI only).
    2) Automatic check on the test site (§6), switch on and off.
    3) The user and their team try it once on the test site with the switch on, on a real phone when a screen changed. This is gate 2; there is no separate approval for the preview.
    4) The user says "deploy" → the agent merges with the switch off, verifies production, then turns it on for everyone and checks the main flow. One word covers merge and opening. Stop and report if any step fails.
    "approve" instead of "deploy" → nothing goes live yet. "deploy" with "not open yet" → merge with the switch off and leave it off until the user says to open it.
    A change without a switch → everyone gets it the moment it goes live: say so in the message that asks for "deploy".
  - Data: going back restores code, never data. Migrations only add while the previous version may still return; removing or renaming what it uses is a later, separate release. Both versions must run on the same data.
  - Restore point — before a migration or any script that changes or deletes data on production: confirm that the database can be put back to the moment before, and write how in the `Release:` line. D1: Time Travel is always on (7 days on the free plan, 30 on paid); note the time or bookmark just before. Any other database: a fresh backup or export that is known to have finished. No restore point → do not run it; say so. Restoring also removes everything written since, so it needs the user's yes, unlike switching off or going back to old code.
  - After each release that changes the running app, check the main user flow on the real site, without creating real orders, payments or messages.
  - Remove a temporary switch, and its old path, once the feature is open to everyone and stable; until then list it under Known issues.
