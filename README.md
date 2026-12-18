# Raptors Claim It

Claim It is the Chippewa Valley Raptors' sign-up app. Admins build **Claim Boards** (training programs, volunteer
shifts, events); families and volunteers **claim** spots; coaches **check in** who came; admins see **reports**.

Stack: Node.js + Express, PostgreSQL, Resend (email). Hosted on Railway. No front-end build step: pages are rendered on
the server; `public/` holds the stylesheet, images and two small browser scripts.

---

## 1. Running it

### On Railway (production)

| Setting | What it's for |
|---|---|
| `DATABASE_URL` | The Railway Postgres database (reference it from the database service). |
| `APP_URL` | The app's address with `https://`, e.g. `https://claimit.chippewavalleyraptors.com`. Every emailed link, public link and QR code uses it. |
| `RESEND_API_KEY` | Sends email. Without it, emails are only written to the server log. |
| `EMAIL_FROM` | The sender, on your **verified** Resend domain, e.g. `Raptors Claim It <claimit@chippewavalleyraptors.com>`. The sender *name* can be changed in Communication → Branding. |
| `ADMIN_EMAILS` | Comma-separated emails that are always administrators (more can be added in App Settings). |
| `NODE_ENV` | `production` (secure cookies). |
| `DEV_SHOW_LINK` | **Must be `false` (or unset) in production.** When `true`, sign-in links are shown on screen (local testing only). |
| `GOOGLE_MAPS_API_KEY` | Optional: address suggestions when adding Locations (Places API New). |
| `NO_REMINDERS` | Optional: `1` turns off the reminder checker (local testing). |
| `ENV_LABEL` | **Staging only**, e.g. `STAGING`: a striped bar on every page, a faint watermark, `[STAGING]` in the tab title and in every email subject. Leave it unset in production. |

The database sets itself up on every start (tables and columns are added as needed). Railway runs `npm start`.

### On your computer

1. A `.env` file with `DATABASE_URL`, `APP_URL=http://localhost:3000`, `ADMIN_EMAILS`, `DEV_SHOW_LINK=true`.
2. `npm install`, then **`Start Claim It.bat`** or `npm run local` (restarts on code changes).
3. A local database: `npm run db` starts one in Docker (`docker-compose.yml`).

### Checking it

- **`npm run check`**: starts its own copy of the app (port 3999) on your `.env` database, signs in as the first
  `ADMIN_EMAILS` admin, loads every main page, and prints ok / FAIL for each. Read-only. Run it after any change.
  (The admin must have signed in to that database at least once.)
- **`npm test`**: the engine tests (claiming, limits, waitlists, check-in rules). **These create test boards**, so point
  `.env` at a throwaway database first.

### Deploying a new version

1. **Back up the database** in Railway (Database → Backups) before any deploy that mentions database changes.
2. Replace `src/` and `public/` (and `package.json`, `README.md`, `test/`) with the new ones. **Delete `src/` first**
   when a version removes files, so old files don't linger. Keep `.git`, `.env`, `node_modules`.
3. `git status` to review, then commit and push. Railway deploys on push.

---

## 2. Go-live checklist

1. Railway settings above, especially `DEV_SHOW_LINK=false`, `APP_URL`, a verified `EMAIL_FROM` domain.
2. Back up the database.
3. **App Settings → Accounts & sign-in**: new-account approval, password policy.
4. **App Settings → People → Requests**: the email that gets request notices.
5. **App Settings → People → Communication → Branding**: logo, sender name, reply-to, footer. Reread the
   **Invitation** email (every parent/guardian's first email). Use **Test** to see emails in a real inbox.
6. **App Settings → Organization**: Locations, Wording (club and app names). **Old data**: download, then remove (§6).
7. No test boards or claims left on published boards (reminders send on their own).
8. Dry run: invite 2–3 families, a coach, and try the public link as an outsider. **Sign in as** helps here (§4.8).

---

## 3. How it's organized

- **Board** (a Claim Board): a program, volunteer event, etc. Has up to 3 **levels** (e.g. Round › Age group ›
  Activity, or Area › Shift), then **sessions** (the spots people claim, with times, places and spot counts).
- **Claim**: a person holding a spot (or on its waitlist). Claims belong to the **person**, not to whoever clicked, so a
  family and an athlete who signs in see and share the same claims and limits.
- **Board defaults**: who can claim (anyone with the link · anyone with an account · only people on the board), who's
  going (shown or not), limits, timing (when claiming opens, cancel deadline), a question, attendance, check-in lock.
  Any level can override any of them.
- **People**: everyone in the app. **Athletes** (claimed for by their parents/guardians, or signing in themselves) and
  **adults** (parents/guardians, coaches, volunteers). Adults with an email sign in with it. One record per person.
- **Access & people** (per board): who's on the board, their group (e.g. 10U) and tags (e.g. Catcher). Levels and
  sessions can be limited to groups or tags.
- **Sign-in**: an emailed link, a password, or a one-time code from an admin. The first sign-in goes through a short
  Welcome step (name, password, phone), filled in from People when known. **Passwords: Optional** (App Settings →
  Accounts & sign-in): links or passwords, either way. **Passwords: Required**: everyone sets a password on their first
  sign-in (which uses a link); after that a link request is refused ("Your account uses a password") and email is only
  for Forgot password. Admins too.

---

## 4. Admin guide

### 4.1 Boards
- **All Boards** (dashboard): tabs All · Published · Draft · Archived; search, sort; each card shows the next date and
  claims. **+ Create Board** is a three-step wizard (Details · Structure · Settings). **Duplicate** copies a board's
  setup (optionally sessions moved to a new first day, people, coaches; never claims).
- A board's tabs: **Board setup** (the tree of levels and sessions: add, rename, duplicate, delete). **Add session** can
  **Split into time slots** (e.g. 3:00 to 7:00, a slot every 30 minutes, the same spots each) and make them on **Just this
  date**, **Repeat weekly**, or **Pick dates on a calendar** (200 sessions at most at once). **Copy a day** copies every
  session on one day (this level or the whole board) onto days picked on a calendar, skipping any already there; each session's **People** page to add or remove someone directly) · **Board details** · **Access &
  people** · **Board defaults** · **Notifications**.
- **Preview** shows the sign-up page as any person on the board. **Publish** opens it to families.
- **Archive**, then **Delete permanently** (type the board's name) when it's truly done.

### 4.1b Moving setup between copies (staging → production)
- **A board:** its header → **Export** (tick People on the board / Coaches) downloads a `.claimit.json` file with its
  setup, look, wording, Board defaults, Notifications, every level with its settings, and every session. Never claims or
  check-ins. In the other copy: All Boards → **Import a board** → the file → a summary → **Create the board** (always a
  new, unpublished board; same name gets "(imported)").
- **A level:** its ⋯ menu in Board setup → **Export** (the level with everything inside it). In the other copy, open the
  level it belongs inside (or the board itself, for a top level) → **Import a level**. It has to go where the same kind
  of level goes on a board with the same number of levels; otherwise the summary says where it goes.
- **People:** People → **Export** downloads everyone as a spreadsheet the People **Import** reads as is.
- People on an imported board are found here by email, or name + birth year (a parent's email breaks ties); anyone not
  found is listed in the summary (import People first, then add them). Coaches travel by email. (src/transfer.js)

### 4.1a RSVP boards
Create Board → type **RSVP** (or Board details → Type & look). For events where athletes just say whether they're coming
(team events, meetings, games). Only people on the board answer (set on creation), and what they answer for is called an
Event. Families see each event with **Going / Can't make it** and an optional note, changeable until it starts; no spots.
Who can answer is always only the people on the board: Create Board doesn't ask, Board defaults shows it fixed, and the
server enforces it (also when a board's type is switched to RSVP). Board → Notifications → **Remind those who haven't
answered, 2 days before** (on by default): the reminder checker emails Please RSVP once per person per event (rsvp_nudges).
Board Setup shows "N going"; an event's People page shows Going · Can't make it · No answer yet (with notes) and
**Remind them** (emails only those who haven't answered: "Please RSVP" in Communication). Going is a regular claim, so My
Claims, day-before reminders, check-in and reports include it; Can't make it is stored as a canceled claim marked
`rsvp='no'` (src/rsvp.js). RSVP boards have no public link.

### 4.1c Show families only the next one
A level's settings (or Board defaults → Timing) → **Show families**: All upcoming (default) · Only the next one · The next
2 · The next 3. Families then see only the next N sessions/events in that level that haven't ended; each later one appears
when the one N before it ends (e.g. 16 Monday nights, one at a time). Board Setup still lists everything, each with
"Showing to families now" or "Families see this after …". Claiming or answering one that isn't showing is refused; the
automatic RSVP reminder only goes for ones that are showing. (engine rollingMap; settings key show_next.)
On RSVP boards the level settings panel hides what doesn't apply (limits, cancel deadline, leftover spots, waitlist).

### 4.2 Notifications (per board)
Reminder timing (off · 2 h · 12 h · 1 day · 2 days · 3 days before; default 1 day) and switches for the claim emails
(claimed, waitlisted, canceled, moved off the waitlist). Public-link confirmations always send (they carry the cancel
link). Reminders are checked every 15 minutes and sent once per claim.

### 4.3 Check-in and Reports
- **Check-in**: a day's sessions (folder tabs per board when several), then a session's list with ✓ Here / ✗ No-show,
  **Mark the rest here**, **+ Add walk-in**. Built for phones. Coaches can change it until the board's **check-in lock**
  (Board defaults → Attendance; default the end of the next day); admins always can.
- **Reports**: Board (or All boards) and date range at the top, then filters under the tabs: Level (any level of the board,
  with everything inside it), Team, Location, days of the week, and Search (any name, session, note or email). Active
  filters show as chips to remove. **PDF** and **CSV** on every report (PDFs are built on the server, src/reportPdf.js,
  with pdfmake; landscape when wide). The Week sheet adds Waitlist show/hide and blank lines for walk-ins.
  Overview (key numbers, each linking to its report) · Claims (By person · All claims) · Attendance (Athletes · No-shows,
  repeat = 3+ · Check-ins not done) · Sessions (Fill · Busiest times grid · Waitlists · Locations) · RSVP (Events · Athletes)
  · Families (Engagement · Not signed up · Volunteer hours, with a per-family requirement) · Emails (bounced / failed
  addresses) · Week sheet (printable rosters for a week). (src/reportsData.js; people limited to certain teams see Claims.)

### 4.4 People
- **Import** (CSV or Excel): choose Athletes / Adults / Mixed; match the columns (up to 4 parents/guardians; remembered
  for the next file with the same columns); then the **review pop-up**: every row's status and what will happen, fix
  or untick anything, resolve possible matches. Nothing is saved until **Import**. Lists can be set separately for the
  athletes and their parents/guardians. After: invite the new adults, view who was imported, **Undo** (24 hours).
  - An import **updates and adds; it never removes or erases** (blank cells change nothing; parents/guardians and
    lists not in the file stay).
  - **Not in this file** (on the result page): compare with last season's list and archive, or list, who didn't return.
  - **Yearly routine**: import the new roster onto e.g. *2027 Athletes*, compare with *2026 Athletes*, archive or list
    the rest; then on the new board, Access & people → Add from People → that list.
- **A person's page**: details, family, boards, claims; **Merge a duplicate into …**; **Sign in as …**.
- **Clean up**: sign-ins unused for a year (admins never listed). Keep (hidden a year) or Delete (anyone with past claims
  is archived instead, so Reports keeps their history).
- **Requests**: new-account, add-a-family-member and change requests from My Account.

### 4.5 Communication (App Settings → People)
All 20 emails the app sends, grouped (Sign-in & accounts · Claims · Requests · Notices to admins). **Edit**: subject,
heading, message (blank line = paragraph, `**bold**`, `[text](link)`), button label, with clickable **variables** and a
live preview; **Reset to default**. **Test** beside each sends it (as saved, with sample details) to any address.
**Branding**: your logo (+ the Claim It logo), colors, sender name, reply-to, footer, and your own variables
(e.g. `{{season}}`). A line whose variables are all empty is left out of the email.

### 4.6 Families and athletes (what they see)
- **My Claims**: upcoming claims (filter by person and time) and boards open to sign up. **My Account**: Account
  (Profile rows with Change; Access) and Family (members with Change, + Add a family member; Sharing for athletes who sign
  in; My requests).
- **Add to calendar**: on each upcoming claim in My Claims and on claimed sessions on the sign-up page (and RSVP Going):
  Apple Calendar or desktop Outlook (a calendar file), Google Calendar, Outlook.com, Microsoft 365. `/claims/<id>/calendar`
  (only your own or your family's claims).
- **Sign-up page**: who's signing up (picked automatically when there's only one person), list or calendar, claim and
  cancel, remaining spots.
- **Public link** (`/s/<code>`): claim with a name and email, no account; the confirmation has a private cancel link.

### 4.7 Athletes who sign in themselves
On the athlete's People page: their own email, Send invite, and two switches: family can see/manage claims, family gets
the emails (both on by default). Athletes 18+ can change these in My Account → Family → Sharing.

### 4.7a Activity (App Settings → Accounts & sign-in → Activity)
Who did what, for whom, where and when: claims, cancels, waitlist moves, RSVP answers, check-in taps, board and People
changes, requests, account and family changes, settings, imports, and sign-ins, each with how (App, Admin, Public link,
Sign in as, a sign-in method). Errors people ran into show as **Problem** (Only problems filter). Filters: search, board,
kind, dates; Download CSV. Kept a year. How it works: every change ends in a confirmation or error message, and
src/activity.js records each one (plus check-in taps, which have no message) with the board, person and session it was
about; claims and cancels from before it existed are filled in once at startup.

### 4.7 Report tests
`npm run test:reports` checks every report for every role without a browser. Add to `.env`:
`TEST_DATABASE_URL=postgres://…/claimit_test`, an empty database used only for this (create it once, e.g. `createdb
claimit_test`). The test refuses to run on a database with real data; re-running clears and rebuilds only its own test
data. Run it with `npm run test` (engine), `npm run test:questions` (claim questions and helper spots, same test database), `npm run test:roles` (roles and permissions, 67 checks, same test database) and `npm run check` (pages) before a deploy.

### 4.7a Reports: access and metric definitions
**Who sees what.** Admins: every board. Coaches: the boards they coach, automatically. Team managers (People → a
person → Team manager; table board_managers): the boards they manage, optionally limited per board to some teams (none
ticked = all teams); reports only, no check-in or setup. With a team limit, every report counts only those teams'
athletes and claims (session totals included), checked inside the queries. Others: the boards granted under
People → Reports access (optionally limited to teams). One check (people.reportScope) decides the boards, and every
report, chart, alert, search, CSV and PDF is computed only from them; board ids outside them are ignored. Emails is
admin-only. Non-admins get no links into admin pages and no contact details (in the page, CSV and PDF). Assessment
reports only include athletes on the user's boards.
**Definitions** (within the active filters: boards, dates, level, team, location, weekdays):
- Active claim = status confirmed. Seats taken = every active claim, including extra spots (claimed past a reached
  limit) and walk-ins: the same count the sign-up page uses for "Full". "Counts" only decides whether a claim counts
  toward the person's limit.
- Waitlist entry = status waitlisted (position = order added). Canceled = status canceled, not an RSVP "no"
  (an RSVP "Can't make it" is stored as a canceled claim with rsvp='no').
- Attended / No-show / Unrecorded = attended true / false / empty, past sessions only.
- Attendance rate = attended ÷ (attended + no-shows); unrecorded and future sessions don't count.
- Unique participants = distinct athlete ids (no double counting across boards).
- Available spots = Σ max(capacity − spots taken, 0) over upcoming sessions. RSVP boards are left out of claim and
  capacity numbers.
**Needs attention** (Overview): always flags over capacity, open spots while people wait, attendance not recorded,
volunteer shifts not covered, repeated no-shows (3+). Low enrollment (under X% within N days) and nearly full (X%+) use
each board's thresholds: Board → Notifications → Needs attention (no defaults).
**Layout** (Reports & Analytics): a slim navy header; the **Report Filters** panel applies to every report: Boards (one,
several or all) · Level (one board) · Team · Location · Session Type (board type: Programs / Volunteer / RSVP), and Dates
(Today · This week · This month · Custom with typed From–To; nothing picked = all dates). (Saved views remain in the code, report_views, but have no button.) Each report has its own
filter bar: Claims (claim status, attendance status, search) · Sessions (when, capacity, search) · Attendance
(attendance status, search) · Volunteers (when, coverage, search) · Families (status, search) · Communications
(problem, search) · RSVP Answers (answer, search) · Assessments (assessment, testing day, drill, count, top, born,
search) · Weekly Rosters (week of, waitlist, blank lines); others have search. Report filters reset when switching to
another section and stay within a section; the top filters carry everywhere. Tabs: Overview · Claims · Sessions ·
Attendance · Teams · Volunteers (volunteer boards) · Waitlists · Families · Assessments · Communications (admins) ·
RSVP (RSVP boards) · Weekly Rosters. Phones: the top filters fold behind "Filters"; tabs scroll.

### 4.7b Email log, On now, and who's engaged on a board
- **Email log** (App Settings → People → Email log): every email the app tried to send: to whom, which email, the subject,
  and the result: Sent, Failed (with Resend's reason in plain words), Held (Sign in as), or Not sent (no email service).
  **Check delivery** (one, or all shown) asks Resend what happened next: Delivered, Bounced, Marked as spam, Delayed.
  Filters, Download CSV. Kept a year. (src/emailLog.js; email.js logs every outcome.)
- **On now** (App Settings → Accounts & sign-in → On now): who's used the app in the last 15 minutes, their role, the page
  they're on, and their device; updates itself every 30 seconds. Sign in as sessions aren't counted.
- **Engagement** (a board's Access & people): for each athlete, whether they or any parent/guardian Claimed, Opened the
  board, Signed in but hasn't opened it, Never signed in, or has No account; totals and a filter for each. "Opened" counts
  from v0.37. (src/presence.js: users.last_seen_*, board_views.)

### 4.7c Assessments (performance testing)
App Settings → People → **Assessments**: an assessment (e.g. Speed & Agility) with its drills (unit, lower or higher
is better, number of tries) and testing days (date; Baseline / Midpoint / Final / Other; optionally the program whose
athletes are tested). **Enter scores** (phone/tablet, saves as you type): By athlete (all drills, Next athlete) or By drill
(station: every athlete's tries). Every try is kept; reports choose Best or Average. Results belong to the athlete, so
they build a history year over year (People → the athlete → Assessments). Each testing day is **Hidden** from families
until shared; shared days appear in My Account → Family members → Assessment results (their own athletes only).
Coaches of a testing day's program can enter its scores. Reports → Assessments: Improvement · vs attendance (sessions
attended on the program between the two days) · Team averages. (src/assess.js, src/routes/assess.js)
Editing never rewrites the past: each testing day keeps its own copy of the drills, locked once it has scores (days
without scores follow your edits); a drill with scores is retired (kept, restorable) rather than deleted; the assessment
can be renamed, its drills reordered (↑ ↓), and it can be retired / restored (hidden from entry and Reports, kept on
profiles). Lowering a drill's tries below scores already entered asks first. Every edit is listed in Change history.
Each drill records how it's measured ("Measured with": stopwatch, timing gates, jump mat, radar gun… grouped by kind of
test, or Other; plus an optional "How it's measured" note). It's kept with each testing day, shown on score entry and in
history, and the Improvement report flags "Method changed" when the two days were measured differently.

### 4.8 Sign in as (shadow mode)
App Settings → Accounts & sign-in → **Sign in as** (or a person's page). Use the app exactly as someone else: a person
with a sign-in (from their sign-in screen, "Continue as … (admin, no password)"), someone who used a public link (their
board with their name filled in, plus **Their links**), or a visitor. A striped banner shows who you are.
**Changes are real; emails are held**, not sent (open "N emails held" to read them, Send to me, or Send to them).
Their last sign-in time isn't touched. Logged in Sign-in activity. Ends after 4 hours or **Exit shadow mode**.

---

## 5. Code map

```
server.js                 starts the app
src/app.js                Express setup, routes, startup (database setup, reminders)
src/db.js                 database connection + the startup setup script (core, then old tables only if present)
src/engine/               the board engine: index.js (levels, settings, who can claim, limits, claiming),
                          schema.js (board_nodes, board_items, board_claims), notify.js (claim emails), copy.js (Duplicate)
src/auth.js, accounts.js  sessions, sign-in (links, passwords, codes), invites, sign-in activity
src/people.js             People: records, family links, lists, status, merge, clean up
src/peopleImport.js       the import (columns, matching, review analysis, commit, undo, not in this file)
src/emailTemplates.js     every email: defaults, variables, branding, rendering, send
src/email.js              sending (Resend); holds emails in shadow mode
src/shadow.js             shadow mode (Sign in as)
src/reminders.js          reminder checker (every 15 minutes)
src/calendar.js           Add to calendar (.ics + Google)
src/oldData.js            Old data: summary, download (.zip of CSVs), remove
src/schedules.js, groups.js, catalog.js, rounds.js   board helpers, groups/tags, app catalog, labels
src/routes/               one file per area (setup, board, members, claim, publicBoard, people, settings, account,
                          requests, checkin2, reports2, auth, shadow, signins)
src/views/                the pages (layout.js = shell; admin.js = admin page wrapper; apphead.js = App Settings
                          header and tabs; setup2.js = Board Setup + the board header; one file per area otherwise)
public/styles.css         all styles (one rule per line, in the order they apply)
public/import-review.js   the import review pop-up
public/app-ui.js          sortable table headings, and keeping your place after a change (loaded on every page)
test/engine.test.js       engine tests (npm test)
test/check.js             page health check (npm run check)
```

### Layout standard (keep new pages to it)
- **Page top:** the same space below the top bar on every page (28px; 16px on phones).
- **Back button:** always **above** the header, in a `<nav class="back-row"><a class="back-btn" href="…">(arrow svg)Label</a></nav>`.
  Nothing else goes above the header (page-wide status banners, like Preview and shadow mode, are the only exception).
- **Header:** the navy `bh2` band (or the App Settings header), then tabs / folder sub-tabs, then the white sheet.
- **Form buttons:** a `q-actions` (or `a-act`) row at the end of the form: right-aligned, **Cancel first, then the main
  action**, 16px below the last field. The main button is lime (`btn-small` or `sb-btn primary`); Cancel is outlined
  (`btn-ghost` / `link-dark`); Delete / Remove / Decline is a red outline (`btn-ghost danger`). All buttons in a row are
  the same height and line up.
- **One-line rows** (add, rename, filter, bulk actions) keep their button beside the field (`inline-add`, `inline-edit`).
- **Tables:** every table heading sorts on click (▲/▼, remembered per table for the session) via `public/app-ui.js`.
  Editing grids where row order is saved opt out: `levels`, `limits`, the import review, or add `data-nosort`. Put a
  `data-sort="…"` on a cell to sort it by a different value than its text.
- **While scrolling:** what stays on screen is chosen per screen in `public/app-ui.js` (`SCREENS`: a path pattern and the
  pieces that stick, top to bottom; "band" = the navy title band, "head" = the tables' column headings). Everything else
  scrolls behind them. Phones: only the slim top bar stays; everything else scrolls as one page. The logo tucks into the top bar
  once scrolled; "↑ Top" appears far down a long page. Current choices: All Boards band+tabs · Board setup band+board tabs ·
  other board screens band+board tabs+sub-tabs · People band+main tabs+filters · other App Settings band+main tabs+sub-tabs+
  headings · Reports band+bar+sub-tabs+headings · Check-in day band+day bar · session check-in band+counts+Signed up ·
  My Claims band+Who/When · My Account band+tabs+sub-tabs · Create Board band+steps · Duplicate band+bar · sign-up page
  unchanged (only the sessions scroll).
- **After a change** (any POST form), the page returns to the same scroll spot (and scrolling lists), unless it redirects
  to an anchor that exists on the page.
- **Phones:** every tab row (board tabs, App Settings tabs and folder tabs, My Account, Board details and Access &
  people sub-tabs, Check-in boards) becomes one "Section ▾" button with the list of sections, when it has 3+ tabs or
  wouldn't fit (app-ui.js `TABROWS`). Each item clicks the original tab. Day bars, pickers and wizard steps stay as they are.
- **Phones:** nothing wider than the screen; tab bars scroll sideways; long text and toolbars wrap.
- The rules live at the end of `public/styles.css` ("CONSISTENCY STANDARD"), so most pages follow them without extra work.

Conventions: pages are template strings built on the server (`esc()` every value); forms post and redirect with a flash
message (`go(res, url, { ok | err })`); every database change is additive and runs at startup, so deploying is just a push.

---

## 6. Database

- Main tables: `schedules` (boards), `board_nodes` (levels), `board_items` (sessions), `board_claims`, `athletes`
  (everyone in People), `users` (sign-ins), `parent_athletes` (family links), `schedule_members` (who's on a board),
  `people_lists` / `people_list_members`, `email_templates`, `app_kv` (branding and other settings), `import_batches`,
  `shadow_sessions` / `shadow_outbox`, `login_events` (sign-in activity), `sessions` (sign-in sessions).
- **Old data**: the system before the rebuild used `seasons`, `rounds`, `programs`, `training_sessions` and
  `reservations`. Nothing uses them now. **App Settings → Organization → Old data** shows what's there, downloads it all
  as a .zip of CSVs, then removes it (tick the box, type REMOVE OLD DATA). A new database never creates them, and the app
  runs the same with or without them. Back up the database first.

---

## 7. Version history (short)

- **v0.76.1** 👀 Preview is also in a role's edit form (under Save role), previewing the role as saved.
- **v0.85** Setup: **Edit selected** next to Delete selected changes several sessions at once (location, or "use the
  location from above"; spots; name; start and end time, each keeping its date). Only what you turn on changes; spots
  aren't lowered below who's already in. A level's location now reaches emails, calendar invites, My Claims, check-in
  and reports (they used to skip from the session straight to the board's main location). New database function
  `claimit_item_location`, created on start.
- **v0.84.1** People → "N people have no app role yet · Show them" now lists them (the status filter was also reading
  "norole" and hid everyone).
- **v0.84** Running safely with real families: Express 4.22.3 (fixes body-parser and qs advisories; npm audit clean;
  package-lock.json changed). Security headers (no framing by other sites, nosniff, referrer policy, permissions policy,
  HSTS on HTTPS). Server errors (pages and background jobs) email the administrators, at most once per 30 minutes per
  error (template "Server error alert"; staging only logs). Privacy page (public) and Send feedback (emails the
  administrators; template "Feedback from a user"), both in the footer. Account → Emails: turn open spots and helper spot
  emails off or on (users.optional_emails); those emails skip accounts that turned them off and say how to turn them off.
- **v0.83** Layout and scrolling pass (audited every page for admin, coach, team manager, parent, athlete and a view-only
  role, on phone and desktop). Phones: no page scrolls sideways (was 18 admin / 10 coach / 15 manager pages); "is this a
  phone?" uses the device's real width, so report tables reliably become cards; touchscreens (phones, tablets, foldables)
  always scroll the whole page: Check-in rosters and the sign-up list no longer use a fixed-height inner box there (the
  "swipe on the right edge" problem); fixed-height lists (Needs attention, sign-in history, Sign in as) grow on phones.
  Desktop: wide tables scroll inside their own box (pinned headers only when a table fits); html/body/main clip sideways
  overflow. Polish: report categories swipe as one strip; Needs-attention chips wrap; My Claims header button under the
  text; sign-up filters in an even grid; Group by options on one line; one "Board structure" title; parent/guardian rows
  and Link parent box; Send a message drop-downs fit; Make list pop-up width; bigger tap targets on phones; Sessions
  report note corrected. Access: Send a message no longer shows coaches the Claim Boards and App Settings links; People
  pages hide Import, Clean up, Export, Merge, Assessments and Board setup links from roles that can't open them.
- **v0.82** Reports → Participation → Claims: "Type: All claims / Extra spots only" (extra spots = active claims made
  past a reached limit when leftover spots opened; helper spots aren't extras). Group by Person shows each athlete's
  extra spots used; Group by Claim lists each extra session. New columns: Extra spots (by person) and Extra spot (by
  claim), in CSV and PDF too. Report tests: 398.
- **v0.81** Board setup: select several sessions (a checkbox on each, Select all) and Delete selected; sessions with
  claims are skipped and named (cancel them, or remove the people, first); one Activity entry.
- **v0.80.1** Sign-up page: "When: upcoming / all dates" filter (shown when a board has past sessions); upcoming is the
  default on every visit and leaves out sessions that have ended; undated sessions always show; kept when switching views.
- **v0.80** My Claims → "Coming soon": levels still hidden (Visible from: "appears …") and levels or boards whose
  claiming hasn't opened ("claiming opens …"), on boards the family can use; soonest five, each gone once its date
  passes; no note when nothing is pending.
- **v0.79.3** Sign-up page → List → By activity: one heading per activity name, with every round's sessions together;
  when a heading mixes rounds, each session shows its round and the heading shows each round's own limit (in Board
  setup order).
- **v0.79.2** Sign-up page: the "what's left" line groups limits by round (the top level each limit is under), one line
  per round in Board setup order, after any board-wide limit; rounds with no upcoming sessions are left out (all show
  when none have any).
- **v0.79.1** The attendance roster's 🖨 Print sits next to "Mark the rest here" in the session bar (the Sign-ups only
  roster keeps it at the top).
- **v0.79** Check-in → a session's roster (attendance or sign-ups only) → 🖨 Print: a printer-friendly sheet with the
  session, board, date, time and place; a numbered list of everyone signed up with a Here box, team, up to three claim
  answers shown on rosters, and notes; blank rows for walk-ins; the waitlist below. Opens the print dialog (Save as PDF
  works). Same access as opening that roster. Role tests: 67.
- **v0.78** Cancel a session (session's People page → Cancel this session): a reason (in the email), and "Email
  everyone signed up or waitlisted" (on by default). Releases every claim and waitlist spot (no promotions; doesn't
  count against limits), closes helper spots it opened, leaves sign-up, Check-in and reports, emails "Session canceled"
  (template, with the reason), and is recorded in Activity. The People page then shows when and why, with Reopen session
  (released claims stay released). Board setup lists canceled sessions to find and reopen. New role function "Cancel a
  session" (administrators to start). Fixed: the sign-up page's "who are you signing up?" picker (a family with two or
  more athletes, none picked) failed to open since v0.68. Role tests: 65.
- **v0.77.1** Seats: reports and the open-spot, helper and role emails now count every confirmed claim as a seat,
  including extra spots claimed past a reached limit (and walk-ins), the same as the sign-up page's "Full"; before, they
  left extra spots out. Report tests: 397. Adds .gitattributes (LF line endings; .bat stays CRLF).
- **v0.77** Communication → Send a message (src/messages.js): to a board (everyone on its list, or only people signed
  up for upcoming sessions, optionally one team), a session, picked people, or a People list; subject and message in the
  club's email style (template "A message"), replies to the club's address; for athletes, parents/guardians and their own
  sign-in. Preview shows people, email addresses and the email before sending. Send an automated email now: open
  leftover spots (all or today), helper spots, an RSVP reminder, a claim reminder, an invitation or a welcome email,
  with a preview first. New role functions "Send messages" (Coach gets it for their boards and teams) and "Send
  automated emails now" (administrators). Every send is in the Email log and Activity. Role tests: 59.
- **v0.76.1** Preview is also in a role's edit form (it previews the role as saved). Role summaries say "Add family
  members (request it / add directly)" instead of "(view only)".
- **v0.76** More role controls. Record of changes: role edits (with each function's old → new level), role
  assignments and roles given when adding a person or approving a request go in Activity (new kind "Roles &
  permissions"). Preview a role (👀 Preview on each role card; per-board roles pick a board): see the app as that role,
  with a banner and nothing saved, until Stop previewing. Reach "All boards of a type" (Program, Volunteer or RSVP,
  including new boards). Assessment results by team: Coach assignments can carry teams; without "See every team's
  assessment results" (Coach starts without it), assessment reports show only the teams on their role (all teams when
  none are set). "Manage the waitlist" to remove people who are waiting. "Add family members": Can't / Request it (the
  default, as before) / Add directly. Emails by role (Notifications on each role): someone claims or joins the
  waitlist, releases a spot, a session fills up, spots open up on a full session; sent to people whose role covers
  that board and team (template "Role alert"). Role tests: 55.
- **v0.75** Roles, release 2 of 2: Claim Boards and App settings, function by function (69 functions in 9 areas).
  Claim Boards: create and import boards; per board: Board setup, Board details, Access & people, Board defaults,
  Notifications, Questions (each view or full), publish, export / QR, copy, archive and delete, a session's People page
  (view or full), override the rules. People: lists, bulk, import, export, merge, clean up. Assessments: setup (view or
  full), enter scores (view or full, per board: Coach keeps it), share. Communication: templates and branding (view or
  full), test emails, email log. Accounts: settings, administrators, roles, on now, activity, sign-in activity, sign in
  as (never as an administrator unless you are one). Organization: locations, wording, pictures, old data. One gate in
  front of every admin page (src/gate.js) maps each address to its function, level and board; a board page without a
  board allows Everywhere roles only; anything not mapped stays administrator-only. View only opens pages with a
  banner and forms off; saves are refused. Claim Boards in the menu, the boards list and each board's tabs follow
  the roles. New functions start as administrator-only (Coach also gets Enter scores, as before). Role tests: 43.
- **v0.74** Roles, function by function (release 1 of 2). The role editor lists every function with No access / View
  only / Full (or No / Yes), with All full / All view only / None per area: Family (sign up, release spots, change
  answers, My Family), Check-in (Attendance tab view or record, Sign-ups only tab, Mark everyone here, walk-ins, change
  after check-in closes), Reports (each of the 19 reports, download CSV/PDF, contact details), People (list and person
  pages view or edit, invite and approve, assign roles), App settings (Roles view or edit). Role kinds: Everywhere, Per
  board (given for chosen boards and maybe teams: on the person's page, or Board → Access & people → Roles on this
  board; Coach = the board's coaches list, Team manager = Team manager cards, other roles in role_boards), Own family
  or self (new Athlete role for athletes with their own sign-in; Family for parents and guardians). The upgrade keeps
  everyone's access as it was (roles_v2): levels from the old permissions; custom coaching roles become per-board roles
  on the boards they coached (and come off the coaches list); athletes move from Family to Athlete. Report boards
  narrow to the roles that grant that report. Tests: `npm run test:roles` (26 checks).
- **v0.73** Roles, phase 1 (src/roles.js; App Settings → Accounts & sign-in → Roles). A role is a set of permissions
  with a reach: Everything, Boards they coach (board → Access & people), Boards and teams they manage (Team manager card),
  or Their own family. People can have several roles; abilities add up. Permissions (server-enforced): Family (sign up
  their family, My Family reports), Check-in (open / view rosters, record attendance), Reports (each category,
  download CSV/PDF, contact details, email log), People (view incl. contact details, edit, invite and approve requests,
  assign roles), App settings (create and edit roles). Built-in roles match the access before roles: Administrator
  (locked; mirrored to Administrators; the last one can't be removed; ADMIN_EMAILS always admins), Coach, Team manager,
  Family. First start assigns everyone (older Reports access grants become Team manager assignments); coaching a board
  or managing teams brings Coach / Team manager unless a role already reaches those boards; a new sign-in linked to
  athletes gets Family. App roles are required when adding a person with an email and when approving an account
  request; each person's page has an App roles card; People shows role chips and "No app role". Without Record
  attendance a roster is view only; without Edit people, People is view only. Board setup, sessions, assessments
  setup, communication and app settings stay administrator-only (phase 2). Tests: `npm run test:roles` (19 checks).
- **v0.72.1** Check-in has two tabs that always show, with counts: Attendance (sessions you check in, the default) and
  Sign-ups only (sessions without attendance, opening the view-only roster). The choice is remembered; the header
  counts follow the tab. Replaces the show/hide button.
- **v0.72** Who's signed up, for sessions that don't take attendance. Check-in keeps listing only sessions with
  attendance (and RSVP events); when a day also has sessions without attendance, a "Show sign-up-only sessions (N)"
  button opens a Sign-ups only section (count signed up of capacity), and each opens a view-only roster (numbered names,
  team, answers, waitlist; no Here / No-show). Reports → Sessions → Sign-ups: a card per session with who's signed up
  and the waitlist, When (Today / Next 7 days / Dates in Filters) and Show (All / Without attendance only); CSV and PDF
  one row per person; scoped like every report. Report tests: 396 checks.
- **v0.71** Assessment context. Drills get "What it measures" (assess_drills.description; shown to families). Admins
  and coaches, on an athlete's assessment view in Reports: next testing day; per drill, on their latest testing day,
  rank and share beaten in their age group, age-group and team averages, and the age group's top-quarter mark (or "in
  the top quarter"); also in the CSV. Families (My Family → Assessments): next testing day for their programs, what each
  drill measures, Personal best badges and a PB tag on their best-ever try; no ranks or other athletes' scores.
- **v0.70** Assessments: new Reports → Assessments → Testing day (one testing day, the latest by default): summary cards
  (athletes tested, drills, tries) and a card per drill with the best score and who set it, a bar chart of the top 10
  (scaled from the weakest shown to the best) and average / median / tested; table for CSV and PDF. Group by Everyone /
  Team / Age group on Testing day and Leaderboard (age group = the athlete's age group, or their age that year from the
  birth year). My Family → Assessments shows every try per testing day under each drill, best try highlighted. Report
  tests: 374 checks.
- **v0.69.4** Two more helper-spot emails. "Helper requested": when an answer opens a helper spot, the person helped
  (or their family) hears the request went out and that they'll be emailed when someone signs up. "Helper spot still
  open": 24 hours before a helper spot's session, if no one has taken it, the board's coaches (or its organizer contact
  when it has none) get the list of open spots with a link to Reports; once per spot, batched per coach, not 9 PM–7 AM.
- **v0.69.3** Question answers line up: each radio or checkbox sits on the same line as its label, stacked and
  left-aligned, with no box around the question and follow-ups indented (the app's general form styles no longer
  stretch them), in the Claim window, Change answers and admin Add someone.
- **v0.69.2** Questions are asked when someone taps Claim: a session with questions shows just a Claim button, which
  opens a "Claim this spot" window for that session with its questions (and follow-ups), Cancel and Claim (or Join
  waitlist). Sessions without questions still claim in one tap. A person's own helper spots no longer show on their
  sign-up page.
- **v0.69.1** Questions page clean-up: a "How questions work" guide at the top, Add a question first, then Your
  questions grouped by "Asked on: …" with each card tagged Question or Follow-up question and labeled Answers and Rules;
  help text under every field ("Ask on" is now "Where to ask it", with an example); rules read "When someone answers
  … → …"; Edit and Remove sit side by side on every screen size.
- **v0.69** Follow-up questions (cascading rules). New rule action "Ask a follow-up question" on Pick one, Pick any and
  Yes / No answers: a question of any type asked right under its question only when that answer is picked; follow-ups can
  have their own rules and follow-ups (up to 6 levels). Required follow-ups are required only when showing; hidden ones
  are ignored; changing an answer clears follow-ups that no longer apply (and their rules' effects, e.g. a helper spot
  closes). Works on the sign-up page, the public link, admin Add someone and Change answers (public/app-ui.js shows and
  hides them). Questions tab nests follow-ups under the answer that asks them; moving a question moves its follow-ups;
  removing a question or one of its answers removes the follow-ups below. Questions test: 17 checks.
- **v0.68.1** One place for questions: at startup, each board's original question (Board defaults → Question) moves to
  its Questions tab as a Short answer question with the same settings and every past answer (copied from the claim note;
  the original is kept in settings.legacy_question). Board defaults now points to the Questions tab (RSVP boards keep
  the original question). New option per question: Show answers to other families (in a session's Details; families
  always see their own). The weekly roster no longer repeats a moved answer.
- **v0.68** Claim questions and answer rules (src/questions.js; Board → Questions tab). Questions on the whole board or a
  level (that level's sessions and below): Pick one, Pick any, Yes / No, Short answer, Number; required or optional; shown
  on rosters/Check-in and the weekly roster. Asked on the sign-up page, the public link and admin Add someone (admins
  answer required ones too; Override keeps whatever was answered). Answers per claim (claim_answers); families change them
  on My Claims. Rules on Pick-one and Yes/No answers: Open a helper spot (a linked one-session spot in another level at the
  same time and place, claimable by whoever that level allows, outside limits, not for the person it helps; closes when
  the claim is canceled or the answer changes; whoever can take it is emailed, batched, held 9 PM–7 AM), Email someone
  (coaches, organizer, an address), Add a tag. New emails: Helper spots open, Helper found, Still looking, Helper spot no
  longer needed, An answer to know about. Reports → Participation → Answers (with counts per answer); Needs attention
  "Helper still needed" within 3 days; helper spots kept out of low-enrollment and nearly-full alerts. The board's
  original question (Board defaults → Question) is unchanged. Tests: `npm run test:questions` (17 checks).
- **v0.67.1** Open leftover spots emails are per family: a family sees only sessions where at least one of their athletes
  could still sign up (not already claimed or waitlisted, and allowed on that board); a parent's own adult record counts
  only on volunteer boards. Nothing left for a family = no email. Accounts with no athletes (admins, coaches) get the
  whole list. The spot count in the subject matches what's listed.
- **v0.67** Open leftover spots now sends twice per session, each only while spots are open: "Spots open" when the
  session's leftover window opens (checked every 15 minutes, held from 9 PM to 7 AM), and "Today" at 7 AM the morning of
  the session. Same-day openings fold into that morning's email (one email, not two); several sessions are batched per
  family. Board → Notifications: the main switch plus "Also send the morning of the session" (both on by default). New
  template "Open leftover spots (morning of the session)".
- **v0.66** Two automatic emails (src/notices.js, run by the 15-minute reminders job). Welcome: every new account gets
  "New: sign up for Raptors training in Claim It" once (sign-in steps, signing up, releasing a spot, View My Reports);
  admin invites send the Invitation instead, which now carries the same welcome plus Set up my account. Accounts that
  existed before v0.66 are marked as welcomed (users.welcome_emailed_at). Open leftover spots: a morning summary (from
  7 AM Chicago) to everyone with an account listing sessions whose "open leftover spots" time has come and that still
  have open spots (claimable past a reached limit); only sessions with that setting; nothing when no spots are open; each
  session announced once (leftover_notices); per-board switch under Board → Notifications (on by default). New templates
  "Welcome (new account)" and "Open leftover spots (morning summary)" are editable with the others.
- **v0.65** Report tests in the project: `npm run test:reports` (test/reports.test.js + test/seed-reports.js) builds its own
  test data in an empty database (TEST_DATABASE_URL in .env; it refuses any database with real data) and checks every
  report for admin, coach, team manager and parent (loads, layout, no broken values), CSV headings vs the page, no emails
  for non-admins, what each role may see, every old report address, and key numbers against the database (398 checks).
  Fixes it found: the Limits report now applies level limits on boards open to signed-in families (it showed only the
  board-wide limit there); Attendance → Not recorded shows a coach's email only to admins. RSVP eligibility for past
  events is judged as of just before the event. My Family: "My Progress" renamed "Assessments".
- **v0.64** "More Reports" becomes RSVP (shown only with RSVP boards in view): one report, Group by Event | Athlete | Answer
  (Answer filter in the Answer view). Shift coverage joins Volunteer hours as Families → Volunteers: Group by Family (hours
  toward the requirement) | Shift (needed, claimed, open, coverage). Old addresses (rsvpAnswers, rsvpAthletes, coverage)
  redirect. Categories: Overview · Participation · Sessions · Families · Assessments · RSVP.
- **v0.63** Assessments simplified to Results · Progress · Leaderboard · Teams. Progress: Compare First → latest (adds
  sessions attended on the linked program between each athlete's first and latest test) or Two testing days (From / To,
  sessions attended, association note). Leaderboard: Rank by Best score / Most improved / Records. Teams: Show Best &
  averages / Improvement (first → latest or two days). Old addresses (assessImprove, assessAttend, assessRecords,
  assessTeamBest, assessTeamProgress, assessTeams) redirect to the matching view.
- **v0.62.1** Families → Volunteer hours always shows (it used to hide when no volunteer board was in view), with a note
  explaining when there's nothing to count.
- **v0.62** Families simplified to Families · Volunteer hours · Communication issues. Families: Group by Athlete | Family
  (siblings who share the same linked parent account(s) are one family, named by the parent in People, otherwise "Family
  of …"), Show (never signed in, no claims, active, inactive, no account) applied per athlete or per family; family
  summary cards; emails only in the admin CSV. Volunteer hours moved here from More Reports. Old addresses (notSignedIn,
  notSignedUp) redirect to the matching Show option.
- **v0.61** Sessions simplified to Sessions · Weekly Rosters. Sessions: Group by Session | Location | Day & time, with Show
  (Upcoming, Past, Low enrollment, Nearly full, Full, Over capacity, Waitlisted, Attendance pending) applied before grouping;
  opens on All sessions. Location adds capacity, claimed, % full and waitlisted. Old addresses (fill, upcoming, busiest,
  locations) redirect to the matching view.
- **v0.60** Participation simplified to Claims · Attendance · Teams · Limits · Waitlists. Claims: Group by Person | Claim,
  a Person filter (anyone with claims in view), claim status, attendance status, search; names open the person's history.
  Attendance: Group by Athlete | Session and Show: all / No-shows (with no-show dates) / Repeat no-shows (3+) / Not recorded
  (sessions to check in, with coaches and Record attendance). Old report addresses (person, all, attendance, attSessions,
  noshows, unchecked) redirect to the matching view, exports included.
- **v0.59** Reports layout like the board screens: navy band (title, what's in view, Filters · PDF · CSV · Print,
  Management / My Family switch); categories in the attached gray bar; reports as folder tabs; the Filters panel (board,
  team, dates, level, location, session type, Clear all, Done) is closed until opened, slides down under the gray bar and
  stays open while you change filters (remembered per tab); each report's own filters are the card's first row. My Family
  uses the same layout. Phones: categories and reports become the usual dropdowns.
- **v0.58** Reports → Participation → Limits: each athlete against every per-person limit that applies to them (board
  and levels): limit, used (claimed + waitlisted, not canceled), left, extras (past a full limit via a last-minute open
  spot; don't count) and status (At limit / n left / Not started / Over limit). Uses the engine's own per-person view,
  so the numbers match what families see when signing up. Show filter, team filter and team-manager limits, CSV/PDF.
- **v0.57.1** Report tables: numbers, percentages and their headings centered (text stays left); the sort arrow no longer
  shifts number headings; PDFs center number columns too.
- **v0.57** Reports steps 10–13: My Schedule calendar (List | Calendar, month grid with ‹ ›, chips by status, dots on
  phones); signed change columns (+8% / −10.1%, +0.39; green better, red worse; plain numbers in CSV); readable testing-day
  headings on Improvement; blank number cells aligned; person view tables full width; phone fixes (assessment filters,
  12px minimum text, fingertip-size buttons, tabs, chips, dropdowns, toggles). Audited: all 34 reports × one board / all
  boards × admin, coach, team manager (no bad values, every row matches its headings, CSV columns match the page, every
  PDF opens); 86-screen phone audit (no zoom inputs, tiny text, sideways scrolling, overlaps or errors).
  Known limits: emails before v0.53 have no related board; "Released" needs an activity record (older cancellations show
  "Canceled"); parents filter by athlete and program (no date range).
- **v0.56** Reports step 9, My Family: parents, guardians and athletes get Reports (menu item for anyone with a linked
  family or management reports). My Family: Overview (upcoming, claims, attendance, progress cards; upcoming sessions;
  recent activity from real records), My Claims (Upcoming / Past / Waitlisted / Released / All; Release uses the existing
  cancel action and its deadlines), My Attendance (attended, no-shows, not recorded, % once recorded, by month, history),
  My Progress (shared testing days only; direction-aware; plain summary), My Schedule (upcoming / past by day, link to
  Claim Boards); athlete and program filters; CSV. Family = the person's linked athletes with family access plus their
  own record (same rule as My Claims), re-read on every request. People with both views get a Management / My Family
  switch; the last one used is remembered (app_kv report_view:<user>). My Claims has "View My Reports".
- **v0.55** Reports step 8, RSVP: Events with on the list, answered, response rate, going, can't make it, no answer
  (outstanding), came, follow-through (came ÷ (came + recorded no-shows) of those who said Going) and said going but
  didn't come, only after the event ("—" for upcoming events and when attendance isn't recorded); Answers with the
  answer date and attendance (Came / Didn't come / Not recorded) for Going answers after the event; Athletes with
  response rate and follow-through. Actions: Attendance (check-in) for admins and the board's coaches, Event for admins.
- **v0.54** Reports step 7, Assessments: Progress (per athlete and drill: initial, latest, best with "Personal best",
  change in units and % where + is always better, number of tests, "More testing needed" with one test); an athlete
  progress view (a chart per drill, better direction and method, a plain progress sentence); Team progress (athletes
  tested, with 2+ tests, average change and %, share improved); Leaderboard "Rank by: Most improved"; vs attendance
  worded as an association. All limited to athletes on the viewer's boards (and teams).
- **v0.53** Reports step 6, Families and Communications: Family engagement with summary cards (total athletes, active
  accounts, never signed in, with / without claims, signed in in the last 30 days), a Show filter (never signed in, no
  claims, active participants, inactive, no account) and a table without email lists (emails in the admin CSV only);
  sign-in counts the athlete's own account or any linked parent/guardian's. Communication issues: person, address,
  problem, times, last occurrence, related board, status (Open / Later email delivered), Fix address and View log.
  email_log gains board_id and item_id (claim emails, waitlist and reminders, RSVP reminders; from this version on).
- **v0.52** Reports step 5, Sessions: Fill & capacity / Upcoming as a capacity table (date, session, board, location,
  capacity, claimed, available, % full bar, status from each board's thresholds or 50% / 90%, waitlist, attendance
  status Complete / Pending (n not recorded) / Upcoming / No claims, and an action: Manage for admins, Record attendance
  for admins and that board's coaches; exports leave actions out) with a Show filter (Upcoming, Past, Low enrollment,
  Nearly full, Full, Over capacity, Waitlisted, Attendance pending). Weekly roster: a table per session (☐ · athlete ·
  team · notes) with blank sign-in rows, capacity line, waitlist; the same layout in the PDF; prints one session block
  per piece.
- **v0.51** Reports step 4, Participation: Claims by person (total, upcoming, attended, no-shows, attendance %, waitlisted,
  last and next session); claim statuses Active / Past / Waitlisted / Released (canceled by the family) / Canceled by admin
  (from the activity log; older cancellations with no record stay "Canceled"); Attendance by session (expected, attended,
  no-shows, not recorded, recorded %, attendance %; date opens check-in for admins and the board's coaches); Teams against
  the roster (participation, claims per participant, attendance, upcoming participation); Waitlists (capacity, claimed,
  waitlisted, available; "Open spots while people wait" first).
- **v0.50** Reports step 3, Overview: six KPI cards that open their report filtered (Active claims + unique
  participants · Upcoming sessions + next date · Capacity % + claimed/available · Attendance % + sessions awaiting
  check-in · Waitlists + sessions with waitlists · Needs attention + high priority; "—" with a reason instead of a
  misleading 0); Needs attention with High / Medium / Info and an action per item (Record attendance, View session,
  Review waitlist, View person, View families, Review issues, View claims), role-aware (coaches: check-in on their
  boards; team managers: report links); new alerts: email problems (admins), families never signed in, new waitlist
  activity and released claims (7 days); team participation against the roster; compact upcoming-sessions table;
  charts only when they have data.
- **v0.49** Reports step 2: compact filter toolbar (Board · Team · Session dates: Today / This week / This month /
  Custom / All dates · More filters: Level, Location, Session type · Reset); active filters as removable chips (top and
  report filters); filters a report doesn't use are neither shown nor applied; the last report and top filters are
  remembered per person (app_kv report_prefs:<user>, re-checked against permissions; Reset clears them); on phones
  the toolbar and the report filters fold behind a button with a count. npm run check opens /reports?r=overview.
- **v0.48** Reports step 1: Team Manager role (boards and optional teams, enforced in every report query); navigation
  in six areas (Overview · Participation · Sessions · Families · Assessments · More Reports) with report chips and the
  Upcoming and Not signed in shortcuts; old report addresses still work; Reports access limited to teams now gets the
  full reports with the same team protection.
- **v0.47** Reports → Claims: By person (level, active, waitlisted, attended, no-shows, attendance %, last attended,
  next scheduled); All claims (board, level & session, claimed on, canceled on; Claim status → Canceled lists
  cancellations); a person view from any name (their numbers, attendance by month, upcoming, attendance history,
  cancellations, waitlist activity, boards; limited to the viewer's boards; PDF/CSV). Bar charts show their values.
- **v0.46.2** Reports: the header sticks under the top bar like other screens, with the tabs and table headings
  below it (computers; phones keep one plain scroll).
- **v0.46.1** Reports: filter panel at the app's standard sizes; Reset Filters and Save View buttons removed.
- **v0.46** Reports: slim header; top filters (boards, level, team, location, session type, dates: today / this week /
  this month / custom; default all dates) and a filter bar per report (statuses, when, capacity, coverage, family
  status, email problem, RSVP answer, search); new RSVP Answers report.
- **v0.45** Reports & Analytics redesign: navy header with logo, period and boards; Report Filters panel (three rows,
  Reset, Save View); icon tabs incl. new Teams, Volunteers (Shift coverage) and Waitlists; Session Type, Claim Status
  and Attendance Status filters.
- **v0.44** Reports, phase 1: coaches get Reports for their boards automatically; Emails admin-only; assessments,
  links and contact details scoped by permission; capacity counts only spots taken; toolbar with several boards and
  quick dates; new Overview (KPI cards that drill down, claims over time, capacity, attendance trend, team
  participation, upcoming sessions, board utilization, Needs attention with per-board thresholds).
- **v0.43** Assessment reports: Results (every try), Leaderboard (best by drill, top 5/10/25/all), Best by team (team
  best, average, median), Records (record holder, and the average by kind of day), plus Improvement / vs attendance /
  Team improvement. Filters: assessment, testing day (all / all of a kind / one), drill, best or average, top, born
  from–to, team, search. Each athlete counts once per drill (their best across the chosen days).
- **v0.42.11** "📏 Add assessment data" on People (each athlete), a board's Access & people (each athlete) and an
  athlete's page: only the testing days that apply to them (a program they're on, no program, or where they have
  scores); one day opens score entry on that athlete with their scores filled in, several show a short list; Back
  returns to where you started.
- **v0.42.10** Assessments moved to App Settings → People (next to People).
- **v0.42.9** Assessment testing days: right under the name, formatted like drills (Day · Kind · Program · Tested ·
  Families · Enter scores / Delete), + Testing day on top with a note that it uses the current drills (disabled until
  there are drills); each day shows "Drills locked (has scores)" or "Follows drill changes".
- **v0.42.8** Assessment drills: column headings, one line per drill (▲▼ · drill · unit · better · tries · measured with
  · how · Save / Retire), + Add drill on top with new drills added at the bottom; labeled cards on phones.
- **v0.42.7** People → a person → Kind: change between athlete and adult (an adult who is someone's parent/guardian
  can't become an athlete; an athlete keeps any parent links, with a note).
- **v0.42.6** Account requests: the form asks "I am…" (athlete / parent or guardian / other adult; athletes add a birth
  year); Requests suggests people already in People with the same email or name ("This is …"), and approving links the
  sign-in to that record (it keeps its kind) instead of creating a new adult; a new athlete is created as an athlete.
  Merge works across kinds (the record you keep decides). Fixed: merging a duplicate whose sign-in moves to the kept
  record failed ("duplicate key").
- **v0.42.5** Assessments: "Measured with" and "How it's measured" on each drill; "Method changed" flag in reports.
- **v0.42.4** Phones, part 3: filters fold behind one "Filters · N on" button (Activity, Email log, People, Reports);
  cards are compact (fields side by side, empty ones hidden) and long lists show 20 at a time (Show 20 more); with a
  level open, Board setup folds the tree and the level settings so the sessions come first.
- **v0.42.3** Phones, part 2: every wide table shows each row as a card ("label: value", from its own headings; app-ui.js
  cardify, opt out with data-nocards); 44px buttons, bigger checkboxes and roomier links; the sign-up page's filters get
  their own row (Calendar view squeezed them); taller tree rows in Board setup.
- **v0.42.2** Phones, part 1: sign-up rows stack the answer box and a full-width Claim (Claim was cut off); 16px text in
  every box (no iPhone zoom); slim messages that close sooner or on tap; no floating ↑ Top; Add session fields stack;
  no mid-word breaks; nothing under 12px; step bars fit; panel header buttons wrap.
- **v0.42.1** Assessments: rename, reorder drills, retire/restore assessments and drills, testing days keep the drills as
  they were (locked once scored), tries warning, change history.
- **v0.42** Assessments: drills and testing days, score entry on phone/tablet, athlete history, family sharing per day,
  reports (improvement, vs attendance, team averages).
- **v0.41.5** Phones: title bands put the icon beside the title (details wrap under the title); bands are 30–40% shorter.
- **v0.41.4** Phones: no gap between a claim's description and its buttons (the card fits its content).
- **v0.41.3** Phones: My Claims' upcoming claims show the date down the left and the buttons under the session (they
  overlapped the date).
- **v0.41.2** Phones: one plain page scroll. Nothing sticks or shrinks except the top bar (the band used to shrink while
  scrolling, which made the browser jump back to the top), and lists no longer scroll inside their own box. Desktop unchanged.
- **v0.41.1** Board defaults → Question: "Show the question and answers on the Week sheet" (off by default).
- **v0.41** Reports: level / team / location / weekday / search filters on every report (Claims too), PDF export,
  Week sheet options. New dependency: pdfmake.
- **v0.40** Reports: Overview, Attendance, Sessions, RSVP, Families (incl. volunteer hours), Emails, printable Week sheet.
- **v0.39.4** Check-in for RSVP boards (always included, attendance tracked or not): day cards show going / can't make it
  / no answer; an event shows Going (with notes, to check in), Can't make it (with notes) and No answer yet.
- **v0.39.3** RSVP event People page (admin): Change anyone's answer (Going / Can't make it / Clear, with note), even
  after it starts; + Add someone (adds them to the board if needed); Remove from board. No emails; logged in Activity.
- **v0.39.2** Phones: tab rows become a "Section ▾" dropdown.
- **v0.39.1** Check-in: sessions grouped under a header per board; the board tab a coach picks is remembered; the board
  shows as a label on a session's check-in.
- **v0.39** Show families only the next one (or next 2 / 3) per level; RSVP level settings show only what applies.
- **v0.38** RSVP: always only people on the board (not asked, not changeable); automatic Please RSVP 2 days before.
- **v0.37.1** My Claims: Sign Up for Something buttons read Claim (programs, volunteer) or RSVP (RSVP boards).
- **v0.37** Email log with delivery checks; On now; engagement per athlete on a board's Access & people.
  Fix: the Activity log now starts on a database that never used RSVP or app settings (v0.36.0 recorded nothing there).
- **v0.36** Activity log (App Settings → Accounts & sign-in → Activity).
- **v0.35.1** Add to calendar in the app (My Claims, sign-up page, RSVP).
- **v0.35** Export / import a board or a level (e.g. staging → production); People → Export.
- **v0.34.3** `ENV_LABEL` marks a staging copy on every page, tab title and email subject.
- **v0.34.2** Messages ("Saved", errors) float bottom right (along the bottom on phones) instead of pushing the page down;
  success fades after 6 seconds (hover keeps it), errors stay until closed. Sign-in screens keep theirs in place.
- **v0.34.1** Board Setup: the tree's ⋯ menu floats above the page (it was cut off inside the tree box).
- **v0.34** Add session: split into time slots, pick dates on a calendar; Copy a day onto other days.
- **v0.33.3** What stays on screen while scrolling, chosen screen by screen.
- **v0.33.2** Only the title band stays put while scrolling; the logo tucks into the top bar once scrolled.
- **v0.33.1** Sticky title band, tabs, filters, Apply bar and column headings while scrolling; ↑ Top.
- **v0.33** Sortable table headings everywhere; pages keep their scroll position after a change.
- **v0.32.3** People table: long family (and contact) text wraps inside its column.
- **v0.32.2** Import: choosing a file goes to Match the columns first; the review opens with Next: Review & import.
- **v0.32.1** Sign-in help for people new to it: a "First time here?" box with numbered steps on the sign-in page (follows the
  password setting), plainer Check your email and Welcome pages, a "Need help?" contact (the Requests email) on each, and a
  printable /help page (also linked from the Invitation email).
- **v0.32** RSVP board type (Going / Can't make it with a note, no-answer list with Remind).
- **v0.31.1** People table: six columns (Person with kind and team · Contact · Family · Lists & boards · Status), fixed
  widths, chips wrap inside their column, cards on phones; adults with linked kids are tagged Parent/guardian.
- **v0.31** Consistency pass: headers in two spots (with / without a back button), back buttons always above the header,
  form buttons right-aligned Cancel · Save 16px below the last field with one lime main button, red Delete/Decline, nothing
  wider than a phone (27 pages were); My Account Change rows and Requests Decline match every other form.
- **v0.30.1** Passwords: Required now means password sign-in after the first time (email only for Forgot password).
- **v0.30** Cleanup: old-data tool; app independent of the old tables; dead code and unused styles removed (visually
  identical, checked with before/after screenshots); fixes found along the way (new 1–2-level boards couldn't be
  duplicated; renaming a group or tag didn't update level limits; Locations counted old data only); phone board tabs
  scroll; `npm run check`; this README.
- **v0.29** Reminders, board Notifications, Add to calendar, merge people, Communication Test buttons, import "Not in
  this file", People Clean up; Board defaults Edit fix; Welcome step fills in from People; one-person sign-up default.
- **v0.28** Sign in as (shadow mode), held emails with send, public-link visitors; 4 parents/guardians in import.
- **v0.27** Communication: every email editable, branding, variables.
- **v0.26** People import rebuilt (review pop-up, matching, undo, lists); "parent/guardian" wording.
- **v0.22–v0.25** My Account, Check-in, Reports, Create/Duplicate board, public cancel page redesigns; old system removed.
- **v0.13–v0.21** Dashboard and board page redesigns, App Settings, organizers, athletes who sign in, sign-up page.
- **v0.5–v0.12** My Claims, sign-up page, reports, accounts and sign-in, requests, public link, check-in, Board Setup.
