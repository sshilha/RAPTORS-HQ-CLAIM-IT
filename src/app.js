const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("path");
const { migrate } = require("./db");
const auth = require("./auth");
const { errorPage } = require("./views/layout");

const app = express();
app.set("trust proxy", 1); // Railway sits behind a proxy
app.use(express.urlencoded({ extended: false, limit: "15mb" })); // room for uploaded schedule PDFs
app.use(cookieParser());
// security headers: no framing by other sites (clickjacking), no type guessing, private referrers, HTTPS only once on HTTPS
app.use((req, res, next) => {
  res.set({ "X-Frame-Options": "SAMEORIGIN", "Content-Security-Policy": "frame-ancestors 'self'", "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin", "Permissions-Policy": "camera=(), microphone=(), geolocation=()" });
  if (req.secure || req.get("x-forwarded-proto") === "https") res.set("Strict-Transport-Security", "max-age=15552000");
  next();
});
app.use(express.static(path.join(__dirname, "..", "public")));
app.use(auth.loadUser);
app.use(require("./shadow").middleware);   // shadow mode: an admin using the app as someone else (see src/shadow.js)
app.use(require("./routes/shadow"));
app.use(require("./activity").middleware);
app.use(require("./presence").middleware);   // who's on now, and which boards people have opened   // the activity log (App Settings → Accounts & sign-in → Activity)
// pages always show current data: no saved copies (Back button, reopened tabs), and nothing to see after signing out
app.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.use((req, res, next) => {   // finish the Welcome step first (password etc.), then the rest of the app
  if (!req.user || !require("./accounts").mustSetUp(req.user)) return next();
  if (/^\/(welcome|logout|account\/email\/confirm|img\/|favicon|.*\.(css|js|png|jpg|svg|ico|webmanifest)$)/.test(req.path)) return next();
  if (req.method !== "GET") return res.status(403).send("Finish setting up your account first.");
  res.redirect("/welcome");
});
// Coaches (not admins) get a Check-in link; remember that on the signed-in user
app.use(async (req, res, next) => {
  try {
    // previewing a role (set from App Settings → Roles by someone who can edit roles): nothing can be saved
    const pv = req.user && req.cookies && req.cookies.role_preview;
    if (pv && /^\d+(:\d+)?$/.test(pv) && (auth.isAdmin(req.user) || (await require("./roles").rolesOf(req.user.id)).some((r) => r.key === "admin" || ((r.grants || {})["settings.roles"] === "full")))) {
      const [role, board] = pv.split(":").map(Number);
      const rr = (await require("./db").query(`SELECT name FROM roles WHERE id=$1`, [role])).rows[0];
      if (rr) Object.defineProperty(req.user, "_preview", { value: { role, board: board || null, name: rr.name }, configurable: true });
      if (rr && req.method !== "GET" && req.path !== "/role-preview/stop") return res.redirect(303, (req.get("referer") || "/dashboard").replace(/^https?:\/\/[^/]+/, "") );
    }
    if (req.user) { const acc = await require("./roles").forUser(req.user); req.user.role_names = acc.names;
      if (!auth.isAdmin(req.user)) req.user.is_coach = await require("./attendance").isCoach(req.user); } next(); } catch (e) { next(e); }
});

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.use(require("./routes/auth"));
// Every admin page knows which schedule you're working in (?s=, else your last one)
app.post("/role-preview/stop", (req, res) => { res.clearCookie("role_preview"); res.redirect(303, "/admin/roles"); });
app.use(require("./reqctx").middleware);   // the current visitor, for shared page pieces
app.use("/admin", require("./gate").admin);   // which function each admin page needs (App Settings → Roles)
app.use("/assess", require("./gate").scores);
app.use("/admin", async (req, res, next) => {
  try {
    if (req.user && (auth.isAdmin(req.user) || req.gatePassed)) { req.sched = await require("./schedules").current(req, res); req.user.sched = req.sched; }
    next();
  } catch (e) { next(e); }
});
app.use("/admin/b", require("./routes/board")); // container engine actions
app.use("/admin/people", require("./routes/people")); // ⚙ App settings → People
app.use("/admin/requests", require("./routes/requests")); // family / change requests to approve
app.use("/admin/roles", require("./routes/roles")); // ⚙ App settings → Roles
app.use("/admin/messages", require("./routes/messages"));
app.use(require("./routes/info")); // Privacy, Send feedback (footer) // Communication → Send a message, Send now
app.use("/admin/signins", require("./routes/signins")); // sign-in history for troubleshooting
app.use("/admin/activity", require("./routes/activity")); // the activity log: who did what, when
app.use("/admin/email-log", require("./routes/emailLog")); // every email sent, and what happened
app.use("/admin/online", require("./routes/online")); // who's on now
app.use("/checkin", require("./routes/checkin2")); // check-in on the new boards
app.use(require("./routes/assess")); // assessments: setup, testing days, score entry, history, families' shared results
app.use("/account", require("./routes/account")); // My Account
app.use("/admin/setup", require("./routes/setup"));
app.use("/admin/members", require("./routes/members"));
app.use("/admin/settings", require("./routes/settings"));
// old (pre-rebuild) addresses: send bookmarks somewhere sensible
app.get("/admin", (req, res) => res.redirect("/admin/settings"));
app.get(["/admin/rounds*", "/admin/seasons*", "/admin/programs*", "/admin/sessions*", "/admin/day*", "/admin/import*"], (req, res) => res.redirect("/admin/settings"));
app.get("/admin/athletes*", (req, res) => res.redirect("/admin/people"));
app.get("/admin/reports*", (req, res) => res.redirect("/reports"));
app.get(["/athletes*", "/request-change"], (req, res) => res.redirect("/dashboard"));
app.get("/admin/settings/archived", (req, res) => res.redirect("/admin/settings?tab=arch"));
// Board pictures
app.get("/img/board/:id", require("./routes/util").wrap(async (req, res) => {
  const r = (await require("./db").query(`SELECT image FROM schedules WHERE id=$1`, [parseInt(req.params.id, 10) || 0])).rows[0];
  const m = r && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(r.image || "");
  if (!m) return res.redirect("/claim-it-logo-sm.png");
  res.set("Content-Type", m[1]).set("Cache-Control", "public, max-age=604800").send(Buffer.from(m[2], "base64"));
}));
// "Add to calendar" from claim emails: a signed link, no sign-in needed
app.get("/cal/:token.ics", require("./routes/util").wrap(async (req, res) => {
  const C = require("./calendar"), id = await C.verify(req.params.token); const body = id && await C.ics(id);
  if (!body) return res.status(404).send("Not found");
  res.set("Content-Type", "text/calendar; charset=utf-8").set("Content-Disposition", `attachment; filename="claim-${id}.ics"`).send(body);
}));
// App pictures (My Claims header bars)
app.get("/img/app/:key", require("./routes/util").wrap(async (req, res) => {
  const r = await require("./appimages").get(String(req.params.key));
  const m = r && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(r.data || "");
  if (!m) return res.status(404).end();
  res.set("Content-Type", m[1]).set("Cache-Control", "public, max-age=604800").send(Buffer.from(m[2], "base64"));
}));
app.use(require("./routes/claim")); // My Claims on the container engine (before the old family pages)
app.use("/reports", require("./routes/reports2")); // reports on the engine (admins + people given access)
app.use("/s", require("./routes/publicBoard")); // public links for new boards (falls through to the old ones)

app.use((req, res) => res.status(404).send(errorPage("That page doesn't exist.")));
app.use((err, req, res, next) => {
  console.error(err);
  require("./alerts").serverError(err, req);   // email the administrators (at most once per 30 minutes per kind of error)
  res.status(500).send(errorPage("The server hit an error. Try again, and contact the Raptors if it keeps happening."));
});

async function start() {
  await migrate();
  await require("./catalog").load(); // activities, age groups, shortcuts, locations
  await require("./schedules").ensureDefault(); // existing data becomes the first schedule
  await auth.loadAdmins();
  await require("./engine/schema").migrate(); // containers, items, claims (the new engine)
  await require("./people").migrate(); // the People directory fields
  await require("./accounts").migrate(); // passwords, codes, family requests
  { const n = await require("./engine").recountClaims(); if (n) console.log(`Recounted claims: ${n} fixed`); }
  await require("./locations").migrate(); // saved places (names from older lists, addresses added in ⚙ App)
  await require("./questions").ensure(); await require("./questions").moveBoardQuestions();
  await require("./roles").ensure(); // roles (first time: everyone gets the role matching what they could do before) // claim questions; each board's original question moves to its Questions tab
  setInterval(() => auth.cleanupExpired().catch((e) => console.error(e.message)), 60 * 60 * 1000);
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, "0.0.0.0", () => console.log(`${require("./config").LABELS.app_name} running on port ${PORT}`));
  require("./reminders").start();
  require("./activity").ensure().catch((e) => console.error("activity log:", e.message));   // the log table (and its one-time fill from past claims) before any request   // day-before reminders (Board → Notifications)
}

module.exports = { app, start };
