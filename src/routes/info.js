// Privacy (public) and Send feedback (signed in), both in the footer.
const express = require("express");
const auth = require("../auth");
const { wrap, flashFrom, go } = require("./util");
const { layout, esc } = require("../views/layout");
const router = express.Router();
const org = () => (require("../views/layout").LABELS || {}).org_name || "Chippewa Valley Raptors";
router.get("/privacy", wrap(async (req, res) => {
  const b = await require("../emailTemplates").brand().catch(() => ({})), contact = b.reply_to || "the club";
  res.send(layout({ title: "Privacy", user: req.user, flash: flashFrom(req), body: `<div class="d-wrap info-page"><section class="d-card"><h1>Privacy</h1>
    <p>${esc(org())} uses Claim It to schedule training, events and volunteer shifts. This page explains what it keeps and who can see it.</p>
    <h2>What we keep</h2><ul><li>Parents', guardians' and adult members' names and email addresses (and a phone number if you give one).</li>
      <li>Athletes' names, team, birth year and, if entered, jersey number.</li><li>Sign-ups, attendance, RSVP answers and answers to sign-up questions.</li>
      <li>Assessment results (performance tests), if the club records them.</li><li>A log of sign-ins, emails sent and changes made, used for support and kept for up to one year.</li></ul>
    <h2>Who can see it</h2><ul><li>You see your own family's information.</li><li>Coaches and team managers see what they need for their boards and teams. Only club administrators see contact details unless their role includes it.</li>
      <li>Families never see other athletes' assessment results, and other families' answers only where the club chooses to show them.</li><li>We don't sell or share your information, and the app shows no ads.</li></ul>
    <h2>Emails</h2><p>You'll get confirmations, reminders and cancellations for your sign-ups, and messages from the club. Emails about open spots and helper spots are optional: turn them off under <a class="link-dark" href="/account#emails">Account → Emails</a>.</p>
    <h2>Keeping or removing it</h2><p>Information is kept while your family is with the club. To see what's kept, correct it, or ask for it to be removed, contact ${esc(contact)}.</p></section></div>` }));
}));
router.get("/feedback", auth.requireUser, wrap(async (req, res) => {
  res.send(layout({ title: "Send feedback", user: req.user, flash: flashFrom(req), body: `<div class="d-wrap info-page"><section class="d-card"><h1>Send feedback</h1>
    <p>Something not working, confusing, or an idea? It goes to the club's administrators, who can reply to ${esc(req.user.email)}.</p>
    <form method="post" action="/feedback" class="stack"><input type="hidden" name="page" value="${esc(String(req.query.from || req.get("referer") || "").slice(0, 200))}">
      <label>What's going on?<textarea name="message" rows="6" maxlength="3000" required placeholder="e.g. On my phone the Claim button doesn't respond on the Hitting sessions."></textarea></label>
      <div class="q-actions"><button class="btn-small" type="submit">Send</button></div></form></section></div>` }));
}));
router.post("/feedback", auth.requireUser, wrap(async (req, res) => {
  const message = String(req.body.message || "").trim().slice(0, 3000); if (!message) return go(res, "/feedback", { err: "Write a few words first." });
  const { query } = require("../db"), env = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim()).filter(Boolean);
  const to = [...new Set([...env, ...(await query(`SELECT email FROM app_admins`).catch(() => ({ rows: [] }))).rows.map((r) => r.email)].map((e) => e.toLowerCase()))];
  const name = ((await query(`SELECT first_name || ' ' || coalesce(last_name,'') AS n FROM athletes WHERE (self_user_id=$1 OR lower(email)=lower($2)) AND archived_at IS NULL LIMIT 1`, [req.user.id, req.user.email])).rows[0] || {}).n || req.user.email;
  for (const e of to) await require("../emailTemplates").send("feedback", e, { from_name: name.trim(), from_email: req.user.email, message, page: String(req.body.page || "").replace(/^https?:\/\/[^/]+/, "") || "(not given)" }).catch(() => {});
  require("../activity").record(req, { kind: "account", summary: `Sent feedback (${message.length} characters)` }).catch(() => {});
  go(res, "/dashboard", { ok: "Thanks! Your feedback went to the club." });
}));
module.exports = router;
