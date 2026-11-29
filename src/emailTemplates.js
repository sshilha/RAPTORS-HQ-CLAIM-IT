// Every email the app sends, editable in App Settings → People → Communication.
// A template: subject + body (plain text: blank line = new paragraph, **bold**, [text](link)) + an optional button,
// with {{variables}}. A line whose variables are all empty is left out (so "Location: {{location}}" disappears when
// there's no location). Branding (logos, colors, sender, footer, custom variables) wraps every email.
const { query } = require("./db");

// ---------- variables every email can use ----------
const GLOBAL_VARS = [["org_name", "Your club's name"], ["app_name", "The app's name"], ["app_link", "Link to the app"]];
// ---------- the emails ----------
const V = (k, d) => [k, d];
const CLAIM_VARS = [V("person_first", "First name of the person the spot is for"), V("person_name", "Their full name"), V("board_name", "The board"),
  V("session", "The session: name, date and time"), V("location", "Where it is"), V("organizers", "Organizer name(s) and contact"), V("my_claims_link", "Link to My Claims"),
  V("calendar_link", "Add to calendar (Apple, Outlook, others)"), V("google_calendar_link", "Add to Google Calendar"), V("manage_link", "Where they view or cancel it (My Claims, or their cancel link)")];
const CAL = "[Add to calendar]({{calendar_link}}) · [Google Calendar]({{google_calendar_link}})";
const TEMPLATES = [
  // Sign-in & accounts
  { key: "signin_link", group: "Sign-in & accounts", name: "Sign-in link", when: "Someone asks for a sign-in link", to: "The person signing in",
    subject: "Your {{app_name}} sign-in link", heading: "Sign in to {{app_name}}",
    body: "This link works once and expires in {{minutes}} minutes. If you didn't request it, ignore this email.",
    button: { label: "Sign in", link: "sign_in_link" }, vars: [V("sign_in_link", "The sign-in link"), V("minutes", "Minutes until it expires")] },
  { key: "password_reset", group: "Sign-in & accounts", name: "Password reset", when: "Someone clicks Forgot password", to: "The person",
    subject: "Reset your {{app_name}} password", heading: "Reset your password",
    body: "This link works once and expires in 60 minutes. If you didn't ask for it, ignore this email.",
    button: { label: "Set a new password", link: "reset_link" }, vars: [V("reset_link", "The reset link")] },
  { key: "invite", group: "Sign-in & accounts", name: "Invitation (welcome for invited accounts)", when: "An admin sends an invite (from People, or after an import). It's the welcome email for that account.", to: "The person invited",
    subject: "New: sign up for Raptors training in {{app_name}}", heading: "Welcome to {{app_name}}",
    body: "{{org_name}} uses {{app_name}} for training sessions, team events, and volunteer shifts, and your athlete is already set up. Tap \"Set up my account\" below to make your password and get started. This link works for 7 days.\n\n**AFTER THAT**\nSign in at {{app_link}} (or click CLAIM-IT on chippewavalleyraptors.com) with your email and password. \"Forgot password?\" sends a new link anytime.\n\n**SIGNING UP**\nOpen \"Sign Up for Something,\" pick the board, choose your athlete at the top, and tap Claim on the sessions you want. You'll get a confirmation email and a reminder before each session. Can't make it? Release your spot from My Claims so someone else can have it.\n\n**SEE EVERYTHING IN ONE PLACE**\nOn My Claims, tap \"View My Reports\" for your family's schedule (list or calendar), claims, attendance, and assessment results.\n\n[Step-by-step help]({{app_link}}help) \u00b7 Questions? Email info@chippewavalleyraptors.com",
    button: { label: "Set up my account", link: "invite_link" }, vars: [V("first_name", "Their first name, when known"), V("invite_link", "The invitation link")] },
  { key: "welcome", group: "Sign-in & accounts", name: "Welcome (new account)", when: "An account is created (an approved request or a first sign-in), once per account. Invited accounts get the Invitation instead.", to: "The new account",
    subject: "New: sign up for Raptors training in {{app_name}}", heading: "Welcome to {{app_name}}",
    body: "Your athlete is already set up in {{app_name}}, the {{org_name}} sign-up app for training sessions, team events, and volunteer shifts. It works on any phone, tablet, or computer.\n\n**SIGNING IN THE FIRST TIME (about 2 minutes)**\n1. Go to {{app_link}} (or click CLAIM-IT on chippewavalleyraptors.com).\n2. Type this email address and tap \"First time here? Email me a sign-in link.\"\n3. Open the email from {{app_name}} and tap \"Sign in\". Check spam or junk (or Promotions, in Gmail) if you don't see it. The link works once, for 15 minutes.\n4. Make a password (at least 8 characters). Next time it's just your email and password; \"Forgot password?\" sends a new link.\n\n**SIGNING UP**\nOpen \"Sign Up for Something,\" pick the board, choose your athlete at the top, and tap Claim on the sessions you want. You'll get a confirmation email and a reminder before each session. Can't make it? Release your spot from My Claims so someone else can have it.\n\n**SEE EVERYTHING IN ONE PLACE**\nOn My Claims, tap \"View My Reports\" for your family's schedule (list or calendar), claims, attendance, and assessment results.\n\n[Step-by-step help]({{app_link}}help) \u00b7 Questions? Email info@chippewavalleyraptors.com",
    button: { label: "Sign in", link: "app_link" }, vars: [V("first_name", "Their first name, when known")] },
  { key: "email_confirm", group: "Sign-in & accounts", name: "Confirm a new email", when: "Someone changes their sign-in email in My Account", to: "The new email address",
    subject: "Confirm your new {{app_name}} email", heading: "Confirm your new email",
    body: "Click to make **{{new_email}}** the email you sign in with. This link expires in 60 minutes.",
    button: { label: "Confirm email", link: "confirm_link" }, vars: [V("new_email", "The new email"), V("confirm_link", "The confirmation link")] },
  { key: "email_changed", group: "Sign-in & accounts", name: "Email was changed", when: "A sign-in email change is confirmed", to: "The old email address",
    subject: "Your {{app_name}} email was changed", heading: "Your email was changed",
    body: "Your sign-in email is now **{{new_email}}**. If this wasn't you, contact the club right away.", vars: [V("new_email", "The new email")] },
  { key: "admin_added", group: "Sign-in & accounts", name: "Made an administrator", when: "Someone is added as an administrator", to: "The new administrator",
    subject: "You're an administrator for {{app_name}}", heading: "You're an administrator",
    body: "{{added_by}} added you as an administrator for {{app_name}}. Sign in with this email to manage Claim Boards, people, and reports.",
    button: { label: "Sign in", link: "app_link" }, vars: [V("added_by", "Who added them")] },
  // Claims
  { key: "claim_confirmed", group: "Claims", name: "Spot claimed", when: "Someone claims a spot (signed in)", to: "The person, and their parents/guardians if family sharing is on",
    subject: "Claimed: {{person_first}}, {{board_name}}: {{session}}", heading: "Spot claimed for {{person_first}}!",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\n" + CAL, button: { label: "My Claims", link: "my_claims_link" }, vars: CLAIM_VARS },
  { key: "claim_waitlisted", group: "Claims", name: "Put on the waitlist", when: "Someone joins a waitlist (signed in)", to: "The person, and their parents/guardians if family sharing is on",
    subject: "Waitlisted: {{person_first}}, {{board_name}}: {{session}}", heading: "{{person_first}} is on the waitlist",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\nWe'll email you if a spot opens up.", button: { label: "My Claims", link: "my_claims_link" }, vars: CLAIM_VARS },
  { key: "claim_public", group: "Claims", name: "Spot claimed (public link)", when: "A visitor claims through a public link, with no account", to: "The visitor's email",
    subject: "Claimed: {{person_first}}, {{board_name}}: {{session}}", heading: "Spot claimed for {{person_first}}!",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\n" + CAL + "\n\nCan't make it? Use the button below to cancel, so someone else can claim it.",
    button: { label: "Cancel my spot", link: "cancel_link" }, vars: [...CLAIM_VARS, V("cancel_link", "Their private cancel link")] },
  { key: "claim_public_waitlisted", group: "Claims", name: "Waitlisted (public link)", when: "A visitor joins a waitlist through a public link", to: "The visitor's email",
    subject: "Waitlisted: {{person_first}}, {{board_name}}: {{session}}", heading: "{{person_first}} is on the waitlist",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\nWe'll email you if a spot opens up.",
    button: { label: "Leave the waitlist", link: "cancel_link" }, vars: [...CLAIM_VARS, V("cancel_link", "Their private cancel link")] },
  { key: "claim_canceled", group: "Claims", name: "Spot canceled", when: "A claim is canceled (by them or an admin)", to: "The person, and their parents/guardians if family sharing is on",
    subject: "Canceled: {{person_first}}, {{board_name}}: {{session}}", heading: "{{person_first}}'s spot was canceled",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}", vars: CLAIM_VARS },
  { key: "waitlist_moved_up", group: "Claims", name: "Moved off the waitlist", when: "A spot opens and someone moves up from the waitlist", to: "The person, and their parents/guardians if family sharing is on",
    subject: "You're in: {{person_first}}, {{board_name}}: {{session}}", heading: "{{person_first}} moved off the waitlist",
    body: "A spot opened up.\n\n{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\n" + CAL, button: { label: "My Claims", link: "my_claims_link" }, vars: CLAIM_VARS },
  { key: "leftover_open", group: "Claims", name: "Open leftover spots (when they open)", when: "When sessions reach their \"open leftover spots\" time and still have open spots (checked every 15 minutes; held from 9 PM to 7 AM). Only boards with that setting; turn it off per board under Notifications.", to: "Everyone with an account",
    subject: "{{spots_text}}: claim even if you've reached your limit", heading: "Open spots you can claim",
    body: "These sessions still have open spots, and you can claim them even if you've already reached your limit:\n\n{{sessions}}\n\nSpots go to whoever claims first.",
    button: { label: "See open spots", link: "board_link" }, vars: [V("spots_text", "e.g. \"7 open spots\""), V("spots", "Total open spots"), V("session_count", "How many sessions"), V("sessions", "The sessions, by board, with open spots"), V("board_link", "Link to the board (or My Claims when several)")] },
  { key: "leftover_today", group: "Claims", name: "Open leftover spots (morning of the session)", when: "7 AM the day of a session whose leftover spots are open and still not filled. Turn it off per board under Notifications.", to: "Everyone with an account",
    subject: "Today: {{spots_text}}, claim even if you've reached your limit", heading: "Open spots today",
    body: "These sessions are today and still have open spots. You can claim them even if you've already reached your limit:\n\n{{sessions}}\n\nSpots go to whoever claims first.",
    button: { label: "See open spots", link: "board_link" }, vars: [V("spots_text", "e.g. \"3 open spots\""), V("spots", "Total open spots"), V("session_count", "How many sessions"), V("sessions", "Today's sessions, by board, with open spots"), V("board_link", "Link to the board (or My Claims when several)")] },
  { key: "server_error", group: "Admin", name: "Server error alert", when: "The app hits an error (at most once per 30 minutes for the same error)", to: "Administrators",
    subject: "Claim It error: {{error}}", heading: "The app hit an error", body: "**{{error}}**\n\nWhere: {{where}}\nWhen: {{when}}\n\n{{details}}\n\nIf families report trouble, this is the likely cause.", button: null,
    vars: [V("error", "The error"), V("where", "The page or job"), V("when", "When"), V("details", "Technical details")] },
  { key: "feedback", group: "Admin", name: "Feedback from a user", when: "Someone sends feedback from the app (Send feedback, in the footer)", to: "Administrators",
    subject: "Claim It feedback from {{from_name}}", heading: "Feedback from {{from_name}}", body: "{{message}}\n\nFrom: {{from_name}} ({{from_email}})\nPage: {{page}}", button: null,
    vars: [V("from_name", "Who"), V("from_email", "Their email (reply to them)"), V("message", "What they wrote"), V("page", "The page they were on")] },
  { key: "manual_message", group: "Messages", name: "A message", when: "Someone sends a message from Communication → Send a message", to: "The people picked (parents/guardians and athletes' own sign-ins)",
    subject: "{{subject}}", heading: "{{subject}}", body: "{{message}}", button: { label: "Open Claim It", link: "app_link" }, vars: [V("subject", "The subject"), V("message", "The message")] },
  { key: "role_alert", group: "Roles", name: "Role alert", when: "One of the moments a role is set to hear about (App Settings → Roles → Notifications)", to: "People whose role covers that board (and team)",
    subject: "{{person_name}} {{what}} {{session}}", heading: "{{event}}",
    body: "**{{person_name}}**{{team}} {{what}}\n\n{{session}}\n{{board_name}} · {{spots}}", button: { label: "Open the session", link: "session_link" },
    vars: [V("event", "What happened"), V("person_name", "Who"), V("what", "e.g. \"claimed\""), V("session", "The session"), V("board_name", "The board"), V("team", "Their team"), V("spots", "Spots open"), V("session_link", "The session's People page")] },
  { key: "helper_needed", group: "Claim questions", name: "Helper spots open", when: "Right after an answer opens helper spots (e.g. a pitcher needs a catcher); batched, held from 9 PM to 7 AM", to: "Families who could take the spot",
    subject: "{{count_text}} open: a teammate needs a hand", heading: "Can you help?",
    body: "A teammate asked for help, and you can take the spot. It's extra practice and doesn't count toward your limit:\n\n{{sessions}}\n\nFirst to claim it gets it.",
    button: { label: "See the spots", link: "board_link" }, vars: [V("count_text", "e.g. \"2 spots\""), V("sessions", "The helper spots: when, what, board"), V("board_link", "Link to the board (or My Claims when several)")] },
  { key: "helper_requested", group: "Claim questions", name: "Helper requested", when: "An answer opens a helper spot for this person (e.g. they need a catcher)", to: "The person helped (or their parents/guardians)",
    subject: "We're finding a helper for {{person_first}}", heading: "We've asked for help",
    body: "{{person_first}} asked for help, so we opened **{{helper_spot}}** and let the people who can take it know. You'll get an email as soon as someone signs up.\n\n{{session}}\n{{board_name}}", button: { label: "My Claims", link: "my_claims_link" }, vars: [...CLAIM_VARS, V("helper_spot", "The helper spot's name")] },
  { key: "helper_unfilled", group: "Claim questions", name: "Helper spot still open (to coaches)", when: "24 hours before a helper spot's session, if no one has taken it (once per spot; not overnight)", to: "The board's coaches (or its organizer contact when it has none)",
    subject: "Still open: {{first_spot}}", heading: "Helper spots still open",
    body: "No one has taken {{count_text}} yet, and the session is within a day:\n\n{{sessions}}\n\nYou may want to find someone or let the family know.", button: { label: "Open Reports", link: "reports_link" },
    vars: [V("count_text", "e.g. \"2 helper spots\""), V("first_spot", "The first spot's name"), V("sessions", "The open spots: when, what, board"), V("reports_link", "Link to Reports → Overview")] },
  { key: "helper_found", group: "Claim questions", name: "Helper found", when: "Someone claims a helper spot opened for this person", to: "The person helped (or their parents/guardians)",
    subject: "{{helper_name}} will help {{person_first}}", heading: "You've got help",
    body: "{{helper_name}} claimed the helper spot for {{person_first}}.\n\n{{session}}\n{{board_name}}\nLocation: {{location}}", button: { label: "My Claims", link: "my_claims_link" }, vars: [...CLAIM_VARS, V("helper_name", "Who's helping")] },
  { key: "helper_reopened", group: "Claim questions", name: "Still looking for help", when: "The person helping canceled, so the helper spot is open again", to: "The person helped (or their parents/guardians)",
    subject: "Still looking for help for {{person_first}}", heading: "We're still looking",
    body: "The person helping {{person_first}} canceled, so the helper spot is open again and we've let others know.\n\n{{session}}\n{{board_name}}", button: { label: "My Claims", link: "my_claims_link" }, vars: CLAIM_VARS },
  { key: "helper_closed", group: "Claim questions", name: "Helper spot no longer needed", when: "The person helped canceled or changed their answer, so the helper spot closed", to: "Whoever had taken the helper spot",
    subject: "{{helping_for}} doesn't need the help anymore", heading: "No longer needed",
    body: "{{helping_for}} doesn't need the helper spot anymore, so we released {{person_first}}'s spot. Thanks for offering!\n\n{{session}}\n{{board_name}}", button: { label: "Sign up for something else", link: "my_claims_link" }, vars: [...CLAIM_VARS, V("helping_for", "Who they were helping")] },
  { key: "answer_alert", group: "Claim questions", name: "An answer to know about", when: "A claim's answer matches an \"Email someone\" rule", to: "The board's coaches, its organizer contact, or the address in the rule",
    subject: "{{person_name}} answered: {{answer}}", heading: "An answer to know about",
    body: "**{{person_name}}** claimed a spot and answered:\n\n{{question}}: **{{answer}}**\n\n{{session}}\n{{board_name}}", button: { label: "My Claims", link: "my_claims_link" }, vars: [...CLAIM_VARS, V("question", "The question"), V("answer", "Their answer")] },
  { key: "session_canceled", group: "Claims", name: "Session canceled", when: "An organizer cancels a session (with a reason)", to: "Everyone signed up or waitlisted (or their parents/guardians)",
    subject: "Canceled: {{session}}", heading: "This session is canceled",
    body: "**{{session}}** on {{board_name}} is canceled.\n\n{{reason}}\n\n{{person_first}}'s spot has been released, and it doesn't count against any limit. Sorry for the change!",
    button: { label: "Sign up for something else", link: "my_claims_link" }, vars: [...CLAIM_VARS, V("reason", "Why it's canceled")] },
  { key: "claim_reminder", group: "Claims", name: "Reminder before a session", when: "Before each claimed session (the board's Notifications tab sets when; 1 day before unless changed)", to: "The person, and their parents/guardians if family sharing is on",
    subject: "Reminder: {{person_first}}, {{session}}", heading: "See you soon, {{person_first}}!",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\n" + CAL + "\n\nCan't make it? Cancel so someone else can have the spot.",
    button: { label: "View or cancel my spot", link: "manage_link" }, vars: CLAIM_VARS },
  // RSVP
  { key: "rsvp_reminder", group: "RSVP", name: "Please RSVP", when: "An admin clicks Remind on an RSVP event (to those who haven't answered)", to: "The athlete, and their parents/guardians if family emails are on",
    subject: "Please RSVP: {{person_first}}, {{session}}", heading: "Is {{person_first}} coming?",
    body: "{{session}}\n{{board_name}}\nLocation: {{location}}\nQuestions? {{organizers}}\n\nLet us know if {{person_first}} is going or can't make it.",
    button: { label: "Answer now", link: "answer_link" }, vars: [...CLAIM_VARS.filter(([k]) => !/calendar|manage|my_claims/.test(k)), V("answer_link", "Link to answer for this event")] },
  // Requests (answers to the person who asked)
  { key: "family_approved", group: "Requests", name: "Family member added", when: "An admin approves adding a family member", to: "The person who asked",
    subject: "Your request was approved", heading: "Your request was approved",
    body: "{{family_member}} is now linked to your account.", button: { label: "My Account", link: "account_link" }, vars: [V("family_member", "Who was added"), V("account_link", "Link to My Account")] },
  { key: "change_done", group: "Requests", name: "Change made", when: "An admin marks a change request done", to: "The person who asked",
    subject: "Your change request is done", heading: "Your change request is done",
    body: "We made the change you asked for. {{about}}\nNote: {{note}}", button: { label: "My Account", link: "account_link" }, vars: [V("about", "What it was about"), V("note", "The admin's note"), V("account_link", "Link to My Account")] },
  { key: "request_declined", group: "Requests", name: "Request not approved", when: "An admin declines a family or change request", to: "The person who asked",
    subject: "Your request wasn't approved", heading: "Your request wasn't approved",
    body: "Your request {{what}} wasn't approved.\nNote: {{note}}", button: { label: "My Account", link: "account_link" }, vars: [V("what", "What they asked for"), V("note", "The admin's note"), V("account_link", "Link to My Account")] },
  { key: "account_declined", group: "Requests", name: "Account request declined", when: "An admin declines a new-account request", to: "The person who asked",
    subject: "About your account request", heading: "About your account request",
    body: "Thanks for your interest. We weren't able to set up an account for you right now.\nNote: {{note}}", vars: [V("note", "The admin's note")] },
  // Notices to admins
  { key: "admin_account_request", group: "Notices to admins", name: "New account request", when: "Someone without an account asks for one", to: "Your request email (Requests page)",
    subject: "Account request: {{requester_name}}", heading: "New account request",
    body: "**{{requester_name}}** ({{requester_email}}) asked for an account.\n\n{{connection}}", button: { label: "Review requests", link: "review_link" },
    vars: [V("requester_name", "Their name"), V("requester_email", "Their email"), V("connection", "What they said about their connection"), V("review_link", "Link to Requests")] },
  { key: "admin_family_request", group: "Notices to admins", name: "New family or change request", when: "Someone sends a request from My Account", to: "Your request email (Requests page)",
    subject: "Request from {{requester_email}}: {{what}}", heading: "New request",
    body: "**{{requester_email}}** asked to {{what}}.", button: { label: "Review requests", link: "review_link" },
    vars: [V("requester_email", "Who asked"), V("what", "What they asked for"), V("review_link", "Link to Requests")] },
];
const byKey = Object.fromEntries(TEMPLATES.map((t) => [t.key, t]));

// ---------- storage ----------
let ready = false;
async function ensure() {
  if (ready) return;
  await query(`CREATE TABLE IF NOT EXISTS email_templates (key TEXT PRIMARY KEY, subject TEXT, heading TEXT, body TEXT, button_label TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by TEXT)`);
  await query(`CREATE TABLE IF NOT EXISTS app_kv (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  ready = true;
}
const BRAND_DEFAULTS = { header_color: "#0B1930", button_color: "#8DDC32", button_text: "#0B1930", sender_name: "", reply_to: "", footer: "{{org_name}}", logo_app: true, vars: [] };
async function brand() { await ensure(); const r = (await query(`SELECT value FROM app_kv WHERE key='email_brand'`)).rows[0]; return { ...BRAND_DEFAULTS, ...(r ? r.value : {}) }; }
async function saveBrand(b) { await ensure(); await query(`INSERT INTO app_kv (key, value) VALUES ('email_brand', $1) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`, [JSON.stringify(b)]); }
async function custom() { await ensure(); return Object.fromEntries((await query(`SELECT * FROM email_templates`)).rows.map((r) => [r.key, r])); }
async function get(key) {
  const t = byKey[key]; if (!t) return null;
  const c = (await custom())[key];
  return { ...t, custom: !!c, subject: c && c.subject != null ? c.subject : t.subject, heading: c && c.heading != null ? c.heading : t.heading, body: c && c.body != null ? c.body : t.body,
    buttonLabel: t.button ? (c && c.button_label != null ? c.button_label : t.button.label) : null, updated_at: c && c.updated_at, updated_by: c && c.updated_by };
}
async function save(key, { subject, heading, body, buttonLabel }, by) {
  await ensure();
  await query(`INSERT INTO email_templates (key, subject, heading, body, button_label, updated_by) VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (key) DO UPDATE SET subject=EXCLUDED.subject, heading=EXCLUDED.heading, body=EXCLUDED.body, button_label=EXCLUDED.button_label, updated_at=now(), updated_by=EXCLUDED.updated_by`,
    [key, subject, heading, body, buttonLabel, by]);
}
async function reset(key) { await ensure(); await query(`DELETE FROM email_templates WHERE key=$1`, [key]); }

// ---------- rendering ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const VAR = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;
// fill one line; null if every variable in it is empty (so the line is dropped)
function fillLine(line, vars, html) {
  const used = [...line.matchAll(VAR)].map((m) => m[1].toLowerCase());
  if (used.length && used.every((k) => !String(vars[k] ?? "").trim())) return null;
  const out = line.replace(VAR, (m, k) => { const v = vars[k.toLowerCase()]; return v == null ? "" : html ? esc(v) : String(v); });
  return out;
}
function fill(text, vars, html) { return String(text || "").split("\n").map((l) => fillLine(l, vars, html)).filter((l) => l != null).join("\n"); }
// plain-text body → html paragraphs (**bold**, [text](link), bare links)
function toHtml(filled) {
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" style="color:#1a6fe0">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" style="color:#1a6fe0">$2</a>');
  return filled.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p style="margin:0 0 14px;line-height:1.5">${p.split("\n").map(inline).join("<br>")}</p>`).join("");
}
const toText = (filled) => filled.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)");
// the variables an email gets: globals + branding's custom variables + its own
function allVars(own = {}, b = BRAND_DEFAULTS) {
  const { LABELS, APP_URL } = require("./config");
  const v = { org_name: LABELS.org_name || "Chippewa Valley Raptors", app_name: LABELS.app_name || "Claim It", app_link: `${APP_URL || ""}/` };
  for (const x of b.vars || []) if (x && x.name) v[String(x.name).toLowerCase()] = x.value || "";
  for (const [k, val] of Object.entries(own)) v[k.toLowerCase()] = val == null ? "" : String(val);
  return v;
}
async function logoUrls(b) {
  const { APP_URL } = require("./config"), u = await require("./appimages").urls();
  const abs = (p) => (p ? (/^https?:/.test(p) ? p : `${APP_URL || ""}${p}`) : null);
  return { club: abs(u.email_logo), app: b.logo_app !== false ? `${APP_URL || ""}/claim-it-logo-email.png` : null };
}
async function render(key, own = {}, override = null) {
  const t = override ? { ...(await get(key)), ...override } : await get(key);
  if (!t) throw new Error(`No email template "${key}"`);
  const b = await brand(), vars = allVars(own, b), L = await logoUrls(b);
  const subject = fill(t.subject, vars, false).replace(/\s+/g, " ").trim();
  const heading = fill(t.heading || "", vars, true);
  const bodyF = fill(t.body, vars, true), bodyT = fill(t.body, vars, false);
  const link = t.button ? vars[t.button.link] : null, label = t.buttonLabel != null ? fill(t.buttonLabel, vars, false) : null;
  // optional emails say how to turn them off (Account → Emails)
  const OPTIONAL = ["leftover_open", "leftover_today", "helper_needed"], optOut = OPTIONAL.includes(key) ? `Don't want these? Turn off open spots and helper spot emails in your account: ${(require("./config").APP_URL || "")}/account#emails` : "";
  const footer = [fill(b.footer || "", vars, true), optOut].filter(Boolean).join("\n\n");
  const logos = [L.club, L.app].filter(Boolean);
  const html = `<div style="background:#f3f5f9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3e8f0">
  <div style="background:${esc(b.header_color)};padding:16px 22px;border-bottom:4px solid ${esc(b.button_color)}">${logos.length ? logos.map((src) => `<img src="${esc(src)}" alt="" height="56" style="height:56px;max-width:220px;margin-right:14px;vertical-align:middle;border:0">`).join("") : `<span style="color:#fff;font-weight:bold;font-size:18px">${esc(vars.org_name)}</span>`}</div>
  <div style="padding:22px 22px 8px;color:#0f2236;font-size:15px">
    ${heading ? `<h2 style="margin:0 0 14px;color:#0f2236;font-size:21px">${heading}</h2>` : ""}
    ${toHtml(bodyF)}
    ${link && label ? `<p style="margin:20px 0 18px"><a href="${esc(link)}" style="display:inline-block;background:${esc(b.button_color)};color:${esc(b.button_text)};text-decoration:none;font-weight:bold;padding:13px 24px;border-radius:9px">${esc(label)}</a></p>` : ""}
  </div>
  ${footer ? `<div style="padding:14px 22px;border-top:1px solid #eef1f5;color:#5b6b7a;font-size:12px;line-height:1.5">${toHtml(footer).replace(/margin:0 0 14px/g, "margin:0 0 4px")}</div>` : ""}
</div></div>`;
  const text = [toText(fill(t.heading || "", vars, false)), toText(bodyT), link && label ? `${label}: ${link}` : "", toText(fill(b.footer || "", vars, false)), optOut].filter(Boolean).join("\n\n");
  return { subject, html, text, replyTo: b.reply_to || null, fromName: b.sender_name || null };
}
// send one: the template, filled in, branded
async function send(key, to, own = {}) {
  const r = await render(key, own);
  const env = String(process.env.ENV_LABEL || "").trim();   // a staging copy says so in every subject
  return require("./email").sendEmail({ to, subject: env ? `[${env}] ${r.subject}` : r.subject, html: r.html, text: r.text, replyTo: r.replyTo, fromName: r.fromName, key, ctx: own._ctx || null });
}
// sample values for the preview and test emails
const SAMPLE = { reason: "The gym is closed for a tournament.", subject: "Practice moved to the north field", message: "Tonight's practice is on the north field. See you there!", helper_spot: "Catch for a pitcher: Ava T", first_spot: "Catch for a pitcher: Ava T", reports_link: "https://example.org/reports", count_text: "2 spots", helper_name: "Kira Lane", helping_for: "Ava T", question: "Do you have a catcher?", answer: "I need a catcher", spots_text: "7 open spots", spots: "7", session_count: "3", sessions: "**Winter Training**\n• Sat, Nov 21, 3:00 PM · Round 1 › Batting Cage: 2 spots open\n• Sat, Nov 21, 3:30 PM · Round 1 › Batting Cage: 2 spots open\n• Sun, Nov 22, 1:00 PM · Round 1 › Defense 10U: 3 spots open", board_link: "https://example.org/b/1", person_first: "Ava", person_name: "Ava Smith", first_name: "Jane", board_name: "Winter Training 2027", session: "Hitting · Tue, Nov 10, 5:00 PM–6:00 PM",
  location: "Turn Two Athletics", organizers: "Scott (scott@example.com)", my_claims_link: "https://example.com/dashboard", manage_link: "https://example.com/dashboard",
  calendar_link: "https://example.com/cal/sample.ics", google_calendar_link: "https://calendar.google.com/calendar/render?action=TEMPLATE", cancel_link: "https://example.com/s/abc/cancel/xyz", answer_link: "https://example.com/b/1?p=2",
  sign_in_link: "https://example.com/auth/verify?token=sample", minutes: "15", reset_link: "https://example.com/reset?token=sample", invite_link: "https://example.com/invite?token=sample",
  new_email: "jane.new@example.com", confirm_link: "https://example.com/account/email/confirm?token=sample", added_by: "scott@example.com", family_member: "Max Smith",
  about: "Ava moved to 14U", note: "", what: "to add Max Smith", account_link: "https://example.com/account", requester_name: "Jane Smith", requester_email: "jane@example.com",
  connection: "My daughter plays on the 12U team.", review_link: "https://example.com/admin/requests" };
module.exports = { TEMPLATES, GLOBAL_VARS, byKey, get, save, reset, custom, brand, saveBrand, render, send, SAMPLE, BRAND_DEFAULTS };
