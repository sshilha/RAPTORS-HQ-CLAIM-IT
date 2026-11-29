const { LABELS } = require("../config");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// the app's pages: messages float over the page (top right; on phones along the bottom), so nothing moves
function toastHtml(flash = {}) {
  if (!flash.ok && !flash.err) return "";
  return `<div class="toasts" aria-live="polite">${flash.ok ? `<p class="notice toast" role="status">${esc(flash.ok)}</p>` : ""}${flash.err ? `<p class="alert toast" role="alert">${esc(flash.err)}</p>` : ""}</div>`;
}
// a copy of the app that isn't the live one (Railway: ENV_LABEL=STAGING): says so on every page
const ENV_LABEL = String(process.env.ENV_LABEL || "").trim().slice(0, 24);
const envBar = () => ENV_LABEL ? `<div class="env-bar" role="note"><b>${esc(ENV_LABEL)}</b> · test copy · not the live app</div><div class="env-mark" aria-hidden="true">${esc(ENV_LABEL)}</div>` : "";
function flashHtml(flash = {}) {
  return (flash.ok ? `<p class="notice" role="status">${esc(flash.ok)}</p>` : "") +
         (flash.err ? `<p class="alert" role="alert">${esc(flash.err)}</p>` : "");
}

// Everything that lives under Settings in the bottom nav
const SETTINGS_AREA = ["home", "setup", "seasons", "rounds", "programs", "import", "athletes", "members", "activities", "groups", "schedule", "settings", "rules", "people"];

function head(title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0c192e">
<title>${ENV_LABEL ? `[${esc(ENV_LABEL)}] ` : ""}${esc(title)} | ${esc(LABELS.app_name)}</title>
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="64x64" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<meta name="description" content="${esc(LABELS.app_name)}: sign up for training sessions, volunteer shifts, and more${LABELS.org_name ? ` with the ${esc(LABELS.org_name)}` : ""}.">
<meta property="og:title" content="${esc(title)} | ${esc(LABELS.app_name)}">
<meta property="og:description" content="Pick a spot and claim it.">
<meta property="og:image" content="${esc((require("../config").APP_URL || "") + "/og-image.jpg")}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
</head>`;
}

const pvBar = (user) => (user && user._preview ? `<div class="pv-banner">👀 Previewing the <b>${esc(user._preview.name)}</b> role${user._preview.board ? " on one board" : ""}: this is what they see. Nothing can be saved. <form method="post" action="/role-preview/stop"><button type="submit">Stop previewing</button></form></div>` : "");
const VERSION = `v${require("../../package.json").version}`;
// Success messages fade after a few seconds (errors stay until dismissed); either can be closed with ×.
// The message is also taken out of the address, so a refresh doesn't show it again.
const FLASH_JS = `<script>(function () {
  var u = new URL(location.href); if (u.searchParams.has("ok") || u.searchParams.has("err")) { u.searchParams.delete("ok"); u.searchParams.delete("err"); history.replaceState(null, "", u.pathname + (u.search || "") + u.hash); }
  document.querySelectorAll(".notice, .alert").forEach(function (n) {
    var toast = n.classList.contains("toast");
    if (!toast && (n.closest("form") || n.closest("dialog") || !n.parentElement || !/^(MAIN)$/.test(n.parentElement.tagName))) return;
    var x = document.createElement("button"); x.type = "button"; x.className = "flash-x"; x.setAttribute("aria-label", "Dismiss"); x.textContent = "×";
    var timer = null, gone = false;
    function bye() { if (gone) return; gone = true; n.classList.add(toast ? "toast-out" : "flash-out"); setTimeout(function () { var w = n.parentElement; n.remove(); if (w && w.classList.contains("toasts") && !w.children.length) w.remove(); }, 400); }
    x.addEventListener("click", bye); n.appendChild(x);
    function later() { clearTimeout(timer); if (n.classList.contains("notice")) timer = setTimeout(bye, window.innerWidth <= 760 ? 3500 : 6000); }   // shorter on phones
    if (toast && window.innerWidth <= 760) n.addEventListener("click", function (e) { if (!e.target.closest("a")) bye(); });   // phones: tap the message to close it
    n.addEventListener("mouseenter", function () { clearTimeout(timer); }); n.addEventListener("mouseleave", later); later();
  });
})();</script>`;
const foot = () => `<footer class="foot">© ${new Date().getFullYear()} ${esc(LABELS.org_name || "Chippewa Valley Raptors")} <span class="foot-dot">·</span> <a class="foot-l" href="/privacy">Privacy</a> <span class="foot-dot">·</span> <a class="foot-l" href="/feedback">Send feedback</a> <span class="foot-dot">·</span> <span class="ver" title="App version">${VERSION}</span></footer>`;

// Signed-out pages use the dark sign-in gate, like the tryout app's admin login
function gateLayout({ title, body, flash }) {
  return `${head(title)}
<body class="gate">${envBar()}${shadowBar()}${pvBar(typeof user === "undefined" ? null : user)}
<main class="gate-box">
  <h1 class="gate-brand"><img class="gate-logo" src="/claim-it-logo.png" width="900" height="450" alt="${esc(LABELS.app_name)}"></h1>
  ${LABELS.org_name ? `<p class="gate-sub">${esc(LABELS.org_name)}</p>` : ""}
  ${flashHtml(flash)}${body}
  ${foot()}
</main>
${FLASH_JS}
<script src="/app-ui.js" defer></script>
</body>
</html>`;
}

function publicLayout({ title, body, flash }) {
  return `${head(title)}
<body>${envBar()}${shadowBar()}${pvBar(typeof user === "undefined" ? null : user)}
<header class="appbar"><div class="appbar-inner">
  <span class="brand"><img class="appbar-logo" src="/claim-it-logo-sm.png" width="320" height="160" alt="${esc(LABELS.app_name)}"></span>
  <span class="spacer"></span><a class="link-btn" href="/">Sign in</a>
</div></header>
${toastHtml(flash)}<main class="page">${body}</main>
${foot()}
${FLASH_JS}
<script src="/app-ui.js" defer></script>
</body>
</html>`;
}

// My Claims dashboard header (opt-in with dash: true). Same links and permissions as the regular header.
const DI = {
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18M8 14h2M14 14h2M8 18h2M14 18h2"/></svg>',
  board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m7.5 12.5 3 3 6-6.5"/></svg>',
  report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2.5H6.5A2 2 0 0 0 4.5 4.5v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h7"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.5"/><path d="M5.5 19c1.4-2.6 3.7-4 6.5-4s5.1 1.4 6.5 4"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
};
function dashHeader(user, admin, coach, tab, isDash = true) {
  const on = isDash ? (tab === "home" ? "mine" : tab === "reports" ? "reports" : tab === "checkin" ? "checkin" : "")
    : tab === "reports" ? "reports" : tab === "checkin" ? "checkin" : SETTINGS_AREA.includes(tab) && !["settings", "people"].includes(tab) ? "boards" : "";
  const items = [["/dashboard", "My Claims", DI.cal, on === "mine"],
    ...(admin || (user && user._access && require("../gate").anyBoard(user._access)) ? [["/admin/settings", LABELS.schedules, DI.board, on === "boards"]] : []),
    ...(admin || coach ? [["/checkin", "Check-in", DI.check, on === "checkin"]] : []),
    ...(admin || user.can_reports ? [["/reports", "Reports", DI.report, on === "reports"]] : [])];
  const role = (user && user.role_names && user.role_names.length ? user.role_names.join(" · ") : admin ? "Administrator" : coach ? "Coach" : "No role yet");
  // App Settings for anyone whose roles open part of it (the first part they can open)
  const acc = user && user._access, setHref = admin ? "/admin/settings/app" : acc ? ([["people.person", "/admin/people"], ["assess.setup", "/admin/assess"], ["people.invite", "/admin/requests"], ["comm.templates", "/admin/people/communication"], ["comm.emaillog", "/admin/email-log"],
    ["comm.message", "/admin/messages"], ["comm.sendnow", "/admin/messages#now"], ["accounts.settings", "/admin/settings/app?part=accounts"], ["accounts.admins", "/admin/settings/app?part=admins"], ["settings.roles", "/admin/roles"], ["accounts.online", "/admin/online"], ["accounts.activity", "/admin/activity"],
    ["accounts.signins", "/admin/signins"], ["accounts.signinas", "/admin/settings/app?part=shadow"], ["org.locations", "/admin/settings/app?part=places"], ["org.wording", "/admin/settings/app?part=labels"],
    ["org.pictures", "/admin/settings/app?part=pictures"], ["org.olddata", "/admin/settings/app?part=olddata"]].find(([p]) => acc.has(p)) || [, ""])[1] : "";
  return `<header class="dh">
  <div class="dh-in">
    <a class="dh-logo" href="/dashboard"><img src="/claim-it-logo-sm.png" width="320" height="160" alt="${esc(LABELS.app_name)}"></a>
    <nav class="dh-nav" aria-label="Main">${items.map(([href, label, icon, on]) => `<a href="${href}"${on ? ' aria-current="page"' : ""}>${icon}<span>${esc(label)}</span></a>`).join("")}</nav>
    <div class="dh-right">
      <details class="dh-acct"><summary>${DI.user}<span class="dh-who"><b>${esc(user.email)}</b><small>${role}</small></span>${DI.down}</summary>
        <div class="dh-menu">
          <a href="/account">${DI.user}My Account</a>
          ${setHref ? `<a href="${setHref}">${DI.gear}App Settings</a>` : ""}
          <form method="post" action="/logout"><button type="submit" class="dh-signout">${DI.out}Sign Out</button></form></div></details>
    </div>
    <details class="dh-burger"><summary aria-label="Menu">${DI.menu}</summary>
      <div class="dh-sheet">
        <div class="dh-sheet-who">${DI.user}<span><b>${esc(user.email)}</b><small>${role}</small></span></div>
        ${items.map(([href, label, icon, on]) => `<a href="${href}"${on ? ' aria-current="page"' : ""}>${icon}${esc(label)}</a>`).join("")}
        ${setHref ? `<a href="${setHref}">${DI.gear}App Settings</a>` : ""}
        <a href="/account">${DI.user}My Account</a>
        <form method="post" action="/logout"><button type="submit">Sign Out</button></form>
      </div></details>
  </div>
</header>`;
}

// Shadow mode banner (an admin using the app as someone else)
function shadowBar() {
  const c = require("../shadow").current(); if (!c.shadow) return "";
  const who = c.target ? `<b>${esc(c.target.name)}</b>${c.target.name !== c.target.email ? ` <span>(${esc(c.target.email)})</span>` : ""}` : c.pending ? `signing in as <b>${esc(c.pending.name)}</b>`
    : c.visitor ? `<b>${esc(c.visitor.name)}</b> <span>(public-link visitor${c.visitor.email && c.visitor.email !== c.visitor.name ? `, ${esc(c.visitor.email)}` : ""})</span>` : "<b>a visitor</b> (not signed in)";
  return `<div class="sh-bar" role="status"><span class="sh-tag">Shadow mode</span><span class="sh-who">You're using Claim It as ${who}.</span>
    <span class="sh-note">Changes are real. Emails are held, not sent.</span>
    ${c.visitor ? `<a class="sh-links-a" href="/shadow/links">Their links</a>` : ""}<a class="sh-held" href="/shadow/outbox">${c.held} email${c.held === 1 ? "" : "s"} held</a>
    <a class="sh-exit" href="/shadow/exit">Exit shadow mode</a></div>`;
}
function layout({ title, body, user, admin, flash, wide, xwide, readonly, gate, tab, pub, dash }) {
  const coach = !!(user && user.is_coach);
  if (user && require("../auth").isAdmin(user)) admin = admin || true; // admins always get their links
  if (pub && !user) return publicLayout({ title, body, flash });
  if (gate || (!user && !dash)) return gateLayout({ title, body, flash });   // the new-style pages also work signed out (public link)
  const w = xwide ? " wide xwide" : wide ? " wide" : "";
  const ro = readonly ? " ro" : ""; // read-only styling applies to page content only
  if (dash) return `${head(title)}
<body class="member-area dash">${envBar()}${shadowBar()}${pvBar(typeof user === "undefined" ? null : user)}
${user ? dashHeader(user, admin, coach, tab) : `<header class="dh"><div class="dh-in"><a class="dh-logo" href="/"><img src="/claim-it-logo-sm.png" width="320" height="160" alt="${esc(LABELS.app_name)}"></a>
  <div class="dh-right dh-guest"><a class="dh-signin" href="/">Sign in</a></div></div></header>`}
${toastHtml(flash)}<main class="dash-page">${body}</main>
${foot(user, tab)}
${FLASH_JS}
<script src="/app-ui.js" defer></script>
</body>
</html>`;
  return `${head(title)}
<body class="${SETTINGS_AREA.includes(tab) || tab === "reports" || tab === "checkin" ? "admin-area" : "member-area"}">${envBar()}${shadowBar()}${pvBar(typeof user === "undefined" ? null : user)}
${dashHeader(user, admin, coach, tab, false)}
${toastHtml(flash)}<main class="page${w}${ro}">${body}</main>
${foot(user, tab)}
${FLASH_JS}
<script src="/app-ui.js" defer></script>
</body>
</html>`;
}

const errorPage = (msg, opts = {}) =>
  layout({ title: "Error", ...opts,
    body: opts.user
      ? `<section class="panel"><h1>Something went wrong</h1><p class="lede">${esc(msg)}</p><a class="btn" href="/">Go back</a></section>`
      : `<div class="gate-card"><h1>Something went wrong</h1><p>${esc(msg)}</p><a class="btn" href="/">Go to sign in</a></div>` });

module.exports = { LABELS, esc, layout, errorPage, SETTINGS_AREA };
