// What people see. Big, simple, one question per screen.
const { esc, layout } = require("./layout");
const { slotName, inputParts } = require("../time");
const P = require("../locations");

const page = (o) => layout({ ...o, tab: "home", xwide: true });
// Never "me" / "you": always the person's first name, or their email when no name is on file
const nm = (p) => (p ? String(p.first_name || "").trim() || p.email || p.self_email || "" : "");
const who = nm, Who = nm;
// ---------- My Claims dashboard ----------
const SVG = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const IC = {
  cal: SVG('<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18M8 14h2M14 14h2M8 18h2M14 18h2"/>'),
  clip: SVG('<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/>'),
  people: SVG('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.6.2 4.4 2 5 4.9"/>'),
  pin: SVG('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  right: SVG('<path d="m9 6 6 6-6 6"/>'),
  trash: SVG('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M9 7V4h6v3"/>'),
  mega: SVG('<path d="M3 10v4a1 1 0 0 0 1 1h2l5 4V5L6 9H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>'),
  chart: SVG('<path d="M5 20V12M10 20V8M15 20v-6M20 20V4"/>', ' stroke-width="3"'),
};
const thumb = (cls = "", b = null) => b && b.image
  ? `<span class="d-thumb photo ${cls}"><img src="/img/board/${b.id}?v=${b.image_at ? new Date(b.image_at).getTime() : 0}" alt="" loading="lazy"></span>`
  : `<span class="d-thumb code ${cls}"><b>${esc(require("./setup").codeOf(b || {}))}</b></span>`;
const dayBlock = (t) => {
  if (!t) return `<span class="d-date any"><small>ANY</small><b>TIME</b></span>`;
  const d = new Date(t), o = { timeZone: "America/Chicago" };
  return `<span class="d-date"><small>${d.toLocaleDateString("en-US", { ...o, weekday: "short" }).toUpperCase()}</small><b>${d.toLocaleDateString("en-US", { ...o, month: "short" }).toUpperCase()} ${d.toLocaleDateString("en-US", { ...o, day: "numeric" })}</b></span>`;
};
const timeRange = (a, b) => { const f = (x) => new Date(x).toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }); return a ? `${f(a)} – ${b ? f(b) : ""}` : ""; };
const shortDay = (t) => new Date(t).toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" });
const rangeOf = (b, span) => {
  const fmt = (x, y) => new Date(x).toLocaleDateString("en-US", { timeZone: y ? "America/Chicago" : "UTC", month: "short", day: "numeric", year: "numeric" });
  if (b.event_date) return require("./setup").eventDates(b);
  if (span && span.first) { const a = fmt(span.first, 1), z = fmt(span.last, 1); return a === z ? a : `${a.replace(/, \d{4}$/, a.slice(-4) === z.slice(-4) ? "" : a.slice(-6))} – ${z}`; }
  return "";
};
const isVolunteer = (b) => require("./setup").boardTypeOf(b) === "volunteer";
const audience = (b) => {
  const mode = b.claim_mode || "family", g = b.groups || [];
  if (mode === "public") return "Open to everyone";
  if (mode === "roster") return g.length > 1 ? (g.length <= 3 ? g.join(", ") : "Multiple age groups") : g[0] || "Rostered members";
  return "Anyone with an account";
};

function homePage({ soon = [], top = null, user, flash, claims, boards, extra, admin, coach, family = [], familyIds = new Set(), who = 0, when = "upcoming", more = false, tab = "", allBoards = false }) {
  const pics = (top && top.pics) || {};
  const nextTxt = top && top.next ? new Date(top.next).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/, (\d+:\d+)/, " at $1") : "";
  // a card's navy header bar, with its picture (App Settings → Organization → Pictures) fading into navy
  const bar = (key, icon, title) => `<div class="d-card-h mc-bar${pics[key] ? " has-img" : ""}">${pics[key] ? `<span class="mc-img" style="background-image:url('${pics[key]}')"></span>` : ""}<span class="mc-shade"></span>
      <span class="d-card-ic">${icon}</span><h2>${title}</h2></div>`;
  // Details pop-up: the session, and everyone signed up (names + answers, per the board's sharing settings)
  const detailDialogs = [];
  const details = (c) => {
    const q = (c.board && c.board.question) || {}, names = (c.board && c.board.family_names) || "initial";
    const shown = (g) => [...(q.label && g.note && (admin || q.public !== false || familyIds.has(g.athlete_id)) ? [g.note] : []),
      ...(g.answers || []).filter((a) => admin || (a.q.show || {}).public || familyIds.has(g.athlete_id)).map((a) => a.text)].join(" · ");
    const showAnswer = (g) => !!shown(g);
    const nm = (g) => (admin || names === "full" || familyIds.has(g.athlete_id)) ? `${g.first_name} ${g.last_name}` : `${g.first_name} ${(g.last_name || "").slice(0, 1)}.`;
    const conf = c.going.filter((g) => g.status === "confirmed"), wl = c.going.filter((g) => g.status === "waitlisted");
    const hidden = names === "off" && !admin;
    const list = (arr) => `<ul class="dt-list">${arr.map((g) => `<li${familyIds.has(g.athlete_id) ? ' class="me"' : ""}><b>${esc(hidden && !familyIds.has(g.athlete_id) ? "Someone" : nm(g))}</b>${showAnswer(g) ? `<span>${esc(shown(g))}</span>` : ""}</li>`).join("")}</ul>`;
    detailDialogs.push(`<dialog class="b-dlg" id="dt${c.id}"><div class="b-dlg-h"><span class="b-dlg-t"><b>${esc(c.path ? c.path.split(" › ").slice(-1)[0] : c.board_name)}</b><small>${esc([c.board_name, ...(c.path ? c.path.split(" › ").slice(0, -1) : [])].join(" • "))}</small></span><button type="button" class="dlg-x" aria-label="Close">×</button></div>
      <div class="b-dlg-b"><dl class="b-facts"><div><dt>When</dt><dd>${esc(slotName(c))}</dd></div>
        ${c.location || (c.board && c.board.event_location) ? `<div><dt>Where</dt><dd>${P.link(c.location || c.board.event_location)}</dd></div>` : ""}
        <div><dt>Spots</dt><dd>${conf.length} of ${c.capacity || "?"} taken${wl.length ? ` · ${wl.length} waiting` : ""}</dd></div></dl>
        <h4 class="dt-h">${hidden ? `${conf.length} going` : "Going"}${q.label && (admin || q.public !== false) ? ` <span class="fine">· ${esc(q.label)}</span>` : ""}</h4>
        ${hidden && !conf.some((g) => familyIds.has(g.athlete_id)) ? `<p class="fine">This board doesn't show names.</p>` : conf.length ? list(hidden ? conf.filter((g) => familyIds.has(g.athlete_id)) : conf) : `<p class="b-none">No one yet</p>`}
        ${wl.length && !hidden ? `<h4 class="dt-h">Waitlist</h4>${list(wl)}` : ""}
        ${q.label && q.public === false && !admin ? `<p class="fine">Answers to “${esc(q.label)}” are private; you see your own.</p>` : ""}
      </div></dialog>`);
    return `<button type="button" class="d-det" data-dlg="dt${c.id}">Details</button>`;
  };
  const all = more;
  const q = (o) => { const p = new URLSearchParams(Object.fromEntries(Object.entries({ who: who || "", when, more: more ? "1" : "", tab: tab === "vol" ? "vol" : "", boards: allBoards ? "all" : "", ...o }).filter(([, x]) => x))); const t = p.toString(); return `/dashboard${t ? `?${t}` : ""}`; };
  // alerts: one compact row per board + person
  const alerts = [...extra.reduce((m, x) => { const k = `${x.board.id}:${x.person.id}`; if (!m.has(k)) m.set(k, { ...x, n: 0 }); m.get(k).n++; return m; }, new Map()).values()];
  const alertRows = alerts.map((x, i) => `<a class="d-alert ${i % 2 ? "green" : "blue"}" href="/b/${x.board.id}?p=${x.person.self_user_id ? "me" : x.person.id}">
      <span class="d-alert-ic">${i % 2 ? IC.people : IC.mega}</span>
      <span class="d-alert-t"><b>${x.n} extra spot${x.n === 1 ? " is" : "s are"} open</b> on ${esc(x.board.name)} for ${esc(nm(x.person))}. <span class="see">See openings ›</span></span>
      <span class="d-chev">${IC.right}</span></a>`).join("");
  // upcoming claims grouped by board
  const groups = [...claims.reduce((m, c) => m.set(c.schedule_id, [...(m.get(c.schedule_id) || []), c]), new Map()).values()];
  const LIMIT = 6; let shown = 0;
  const claimsHtml = groups.length ? groups.map((cs) => {
    const upcoming = cs.filter((c) => !c.past), next = upcoming.find((c) => c.starts_at);
    const rows = cs.filter(() => all || shown++ < LIMIT);
    if (!rows.length) return "";
    return `<div class="d-group">
      <div class="d-group-h">${thumb("sm", { id: cs[0].schedule_id, image: cs[0].board_image ? 1 : null, image_at: cs[0].board_image_at, short_code: cs[0].board_code, name: cs[0].board_name })}<b>${esc(cs[0].board_name)}</b>
        <span class="d-group-s">${when === "past" ? `<b>${cs.length} done</b>${cs[0] && cs[0].starts_at ? ` · Latest ${esc(shortDay(cs[0].starts_at))}` : ""}` : `<b>${upcoming.length} claimed</b>${next ? ` · Next ${esc(shortDay(next.starts_at))}` : ""}`}</span></div>
      ${rows.map((c) => `<div class="d-claim${c.past ? " past" : ""}${c.status === "waitlisted" ? " wl" : ""}">${dayBlock(c.starts_at)}
        <div class="d-claim-b"><div class="d-claim-t"><b>${c.starts_at ? esc(timeRange(c.starts_at, c.ends_at)) : esc(c.title || "Anytime")}</b>${c.status === "waitlisted" ? `<span class="d-pill wl">Waitlist</span>` : ""}${c.past ? `<span class="d-pill">Done</span>` : ""}</div>
          <span>${esc([nm(c), ...(c.path ? c.path.split(" › ") : []), c.starts_at && c.title ? c.title : ""].filter(Boolean).join(" · "))}${c.location && c.location !== c.board_location ? ` · ${P.link(c.location)}` : ""}</span>
          ${(c.answers || []).map((a) => `<span class="d-ans">${esc(a.q.label)} <b>${esc(a.text)}</b></span>`).join("")}
          ${(c.helpers || []).map((h) => `<span class="d-ans d-help">${h.who ? `Helper: <b>${esc(h.who)}</b>` : `Looking for a helper: <b>${esc(h.title)}</b>`}</span>`).join("")}
          ${!c.past && (c.qs || []).length && c.status !== "canceled" ? `<details class="d-qedit"><summary class="link-dark">Change answers</summary><form method="post" action="/claims/${c.id}/answers" class="d-qform">
            ${require("../questions").fields(c.qs, { answers: Object.fromEntries((c.answers || []).map((a) => [a.q.id, a.value])), esc })}<button class="btn-small" type="submit">Save answers</button></form></details>` : ""}</div>
        <div class="d-acts">${details(c)}${!c.past && c.starts_at && c.status === "confirmed" ? calMenu(c.id) : ""}
        ${c.past ? "" : c.cancelable ? `<form method="post" action="/claims/${c.id}/cancel" class="d-cancel" onsubmit="return confirm('Cancel this spot for ${esc((c.self_user_id ? "yourself" : c.first_name).replace(/'/g, ""))}? It will open for someone else.')">
            <input type="hidden" name="back" value="/dashboard"><button type="submit">${IC.trash}<span>Cancel</span></button></form>`
          : `<span class="d-late">Too late to cancel</span>`}</div>
      </div>`).join("")}</div>`;
  }).join("") + (!all && claims.length > LIMIT ? `<a class="d-more" href="${q({ more: "1" })}#claims">Show all ${claims.length}</a>` : "")
    : `<div class="d-empty">${IC.cal}<b>${{ week: "Nothing claimed for the rest of this week.", "30": "Nothing claimed in the next 30 days.", upcoming: "No upcoming claims yet.", past: "No past claims yet." }[when]}</b>
        <span>${when === "past" ? "Claims show here once they've happened." : when === "upcoming" ? "Pick something under <i>Sign Up for Something</i> to get started." : `<a href="${q({ when: "upcoming", more: "" })}#claims">See all upcoming</a>`}</span></div>`;
  // family filter
  const famChips = `<div class="d-filt">
      ${family.length > 1 ? `<div class="d-filt-row"><span class="d-filt-l">Who</span><nav class="d-fam" aria-label="Show claims for">${[["", "All family"], ...family.map((p) => [p.self_user_id ? "me" : String(p.id), nm(p)])]
        .map(([k, l]) => `<a href="${q({ who: k, more: "" })}#claims"${String(who || "") === k ? ' aria-current="true"' : ""}>${esc(l)}</a>`).join("")}</nav></div>` : ""}
      <div class="d-filt-row"><span class="d-filt-l">When</span><nav class="d-fam" aria-label="Which claims">${[["week", "This week"], ["30", "Next 30 days"], ["upcoming", "All upcoming"], ["past", "Past"]]
        .map(([k, l]) => `<a href="${q({ when: k, more: "" })}#claims"${when === k ? ' aria-current="true"' : ""}>${l}</a>`).join("")}</nav></div></div>`;
  // sign up: one list of everything open; each card says what kind it is. ?tab=vol shows just volunteer boards.
  const volOnly = tab === "vol";
  const list = volOnly ? boards.filter((b) => isVolunteer(b.board)) : boards;
  const SHOW = 6;
  const boardCards = list.length ? list.slice(0, allBoards ? 999 : SHOW).map(({ board: b, span }) => {
    const range = rangeOf(b, span), vol = isVolunteer(b);
    return `<div class="d-board">${thumb("", b)}
      <div class="d-board-b"><span class="d-type ${vol ? "vol" : "train"}">${vol ? `${IC.people}Volunteer opportunity` : b.board_type === "rsvp" ? `${IC.cal}RSVP` : `${IC.cal}Program`}</span><b>${esc(b.name)}</b>
        ${range || b.event_location ? `<span class="d-board-l1">${esc([range, b.event_location].filter(Boolean).join("  ·  "))}</span>` : ""}
        <span class="d-board-meta"><span>${IC.people}${esc(audience(b))}</span>${b.event_location ? `<span>${IC.pin}${esc(b.event_location)}</span>` : ""}</span>
        ${b.description ? `<span class="d-board-desc">${esc(b.description.split(/\n/)[0].slice(0, 120))}</span>` : ""}
      </div>
      <a class="d-signup" href="/b/${b.id}">${b.board_type === "rsvp" ? "RSVP" : "Claim"} ${IC.right}</a></div>`;
  }).join("") + (!allBoards && list.length > SHOW ? `<a class="d-more" href="${q({ boards: "all" })}#signup">Show all ${list.length}</a>` : "")
    : `<div class="d-empty">${volOnly ? IC.people : IC.clip}<b>${volOnly ? "No volunteer opportunities open right now." : "Nothing open to sign up for right now."}</b><span>${volOnly && boards.length ? `<a href="${q({ tab: "" })}#signup">See everything that's open</a>` : "Check back soon."}</span></div>`;
  return layout({ title: "My Claims", user, flash, admin, tab: "home", dash: true,
    body: `
    <div class="d-wrap">
      ${top ? `<section class="bh2 mc-head"><div class="bh2-l"><span class="bh2-tile dash-tile">${IC.cal}</span>
        <a class="rf-btn mc-rep" href="/reports?view=family"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>View My Reports</a>
        <div><div class="bh2-t"><h1>My Claims</h1></div><span class="bh2-meta">${esc(top.name)} · ${top.upcoming ? `${top.upcoming} upcoming claim${top.upcoming === 1 ? "" : "s"}${nextTxt ? ` · next: ${esc(nextTxt)}` : ""}` : "nothing claimed yet"}</span></div></div></section>
      <div class="mc-underline"></div>` : ""}
      ${soon.length ? `<div class="mc-soon"><b>🗓 Coming soon</b><ul>${soon.map((x) => { const at = new Date(x.at), d = at.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" }),
        t = at.toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }), what = x.name ? `<b>${esc(x.name)}</b> <span class="mc-soon-b">(${esc(x.board)})</span>` : `<b>${esc(x.board)}</b>`;
        return `<li>${what}: ${x.kind === "visible" ? `appears ${esc(d)} at ${esc(t)}` : `claiming opens ${esc(d)} at ${esc(t)}`}</li>`; }).join("")}</ul></div>` : ""}
      ${alertRows ? `<div class="d-alerts">${alertRows}</div>` : ""}
      <div class="d-cols">
        <section class="d-card" id="claims">
          ${bar("upcoming", IC.cal, when === "past" ? "Your Past Claims" : "Your Upcoming Claims")}
          ${famChips}
          ${claimsHtml}
        </section>
        <section class="d-card" id="signup">
          ${bar("signup", IC.clip, "Sign Up for Something")}
          <div class="d-open-h"><b>${volOnly ? "Volunteer opportunities" : "Currently open opportunities"}</b><i>${list.length}</i>
            ${volOnly ? `<a href="${q({ tab: "" })}#signup">Show all</a>` : ""}</div>
          ${boardCards}
        </section>
      </div>
    </div>
    ${detailDialogs.join("")}
    <script>
      document.querySelectorAll("[data-dlg]").forEach(function (b) { b.addEventListener("click", function () { var d = document.getElementById(b.dataset.dlg); if (d) d.showModal(); }); });
      document.querySelectorAll(".b-dlg").forEach(function (d) { d.querySelector(".dlg-x").addEventListener("click", function () { d.close(); }); d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); });
      // a little "working…" state on buttons that submit
      document.querySelectorAll(".d-cancel").forEach(function (f) { f.addEventListener("submit", function () { setTimeout(function () { var b = f.querySelector("button"); b.disabled = true; b.classList.add("busy"); }, 0); }); });
      document.querySelectorAll(".d-signup, .d-alert, .d-q").forEach(function (a) { a.addEventListener("click", function () { a.classList.add("busy"); }); });
    </script>` });
}


// Who's going on a spot, following the board's "Who's going" setting
// ---------- board sign-up page (List + Calendar), matched to the approved mockup ----------
const PALETTE = ["#43A047", "#2F6FED", "#8B5CF6", "#F59E0B", "#0EA5A4", "#E0457B", "#DC2626", "#64748B"];
const ACT_IC = [SVG('<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>'),
  SVG('<path d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6z"/>'),
  SVG('<circle cx="12" cy="12" r="8.5"/><path d="M7 6.5c2.2 3.2 2.2 7.8 0 11M17 6.5c-2.2 3.2-2.2 7.8 0 11"/>'),
  SVG('<path d="M12 2.5 15 9l7 .6-5.3 4.6L18.4 21 12 17.3 5.6 21l1.7-6.8L2 9.6 9 9z"/>')];

const SC_LABELS = (b) => require("../schedules").labels(b).participant.many.toLowerCase();
// Add to calendar (a claimed, dated session): Apple Calendar / desktop Outlook (a file), Google, Outlook on the web
const calMenu = (claimId) => `<details class="cal-add"><summary title="Add to calendar">${IC.cal}<span>Add to calendar</span></summary><div class="cal-menu" role="menu">
  <a role="menuitem" href="/claims/${claimId}/calendar?to=ics"><b>Apple Calendar or Outlook</b><span>The app on this computer (downloads a calendar file)</span></a>
  <a role="menuitem" href="/claims/${claimId}/calendar?to=google" target="_blank" rel="noopener"><b>Google Calendar</b><span>Opens Google with it filled in</span></a>
  <a role="menuitem" href="/claims/${claimId}/calendar?to=outlook" target="_blank" rel="noopener"><b>Outlook.com</b><span>Personal Outlook, Hotmail or Live</span></a>
  <a role="menuitem" href="/claims/${claimId}/calendar?to=office" target="_blank" rel="noopener"><b>Microsoft 365</b><span>Work or school Outlook</span></a></div></details>`;
function boardPage({ qmap = {}, user, flash, board, person, who: people, view, mode, month, day, span = null, filters = {}, admin = false, group = "activity", guest = null, preview = null, rsvp = null }) {
  // guest = { code }: the public link ("Anyone with the link"), no account; claims ask for name + email
  const basePath = guest ? `/s/${guest.code}` : `/b/${board.id}`;
  if (guest) { person = { id: 0, first_name: "", guest: true }; people = []; }
  view = view || { items: [], limits: [] };
  const rows = view.items;
  const dated = rows.some((r) => r.item.starts_at);
  const pid = guest || preview ? "" : person ? (person.self_user_id ? "me" : person.id) : "";
  const link = (o = {}) => { const p = new URLSearchParams(Object.fromEntries(Object.entries({ preview: preview ? "1" : "", as: preview ? String(preview.as) : "", p: pid, v: mode === "cal" ? "cal" : "list", g: group === "day" ? "day" : "", m: month || "", act: filters.act || "", grp: filters.grp || "", show: filters.show || "", when: filters.when || "", ...o }).filter(([, x]) => x)));
    const t = p.toString(); return `${basePath}${t ? `?${t}` : ""}`; };
  const back = link();
  // activities (the container right above the sessions) and their age group / round
  const leafOf = (r) => r.chain[r.chain.length - 1] || null;
  const acts = []; for (const r of rows) { const l = leafOf(r); if (l && !acts.some((a) => a.id === l.id)) acts.push(l); }
  const color = (id) => PALETTE[Math.max(0, acts.findIndex((a) => a.id === id)) % PALETTE.length];
  const groupName = (r) => (r.chain.length >= 2 ? r.chain[r.chain.length - 2].name : "");
  const groups = [...new Set(rows.map(groupName).filter(Boolean))];
  const actNames = [...new Set(acts.map((a) => a.name))];
  // filters
  let shown = rows;
  const nowMs = Date.now(), past = (r) => r.item.starts_at && new Date(r.item.ends_at || r.item.starts_at).getTime() <= nowMs;
  const pastCount = rows.filter(past).length;
  if (!filters.when) shown = shown.filter((r) => !past(r));   // Upcoming (default): leave out sessions that have ended
  if (filters.act) shown = shown.filter((r) => (leafOf(r) || {}).name === filters.act);
  if (filters.grp) shown = shown.filter((r) => groupName(r) === filters.grp);
  if (filters.show === "open") shown = shown.filter((r) => (rsvp ? !rsvp.answers.has(r.item.id) && r.ok : r.canClaim));
  if (filters.show === "mine") shown = shown.filter((r) => r.mine);
  const q = board.question || {};
  const Name = guest ? "Per person" : preview && !preview.as ? "Someone" : nm(person);
  const whoLine = (r) => { const w = r.eff.who || []; if (!w.length) return board.claim_mode === "public" ? "Open to everyone" : board.claim_mode === "roster" ? "Everyone on the list" : "Anyone with an account";
    const last = w[w.length - 1]; return last.mode === "signed_in" ? "Anyone with an account" : last.mode === "list" ? "Everyone on the list" : `Only ${[...(last.groups || []), ...(last.tags || [])].join(", ")}`; };
  const going = (r) => { const g = r.going || []; if (!g.length) return ""; const mode = board.family_names || "initial"; if (mode === "off") return `${g.length} going`;
    return `Going: ${g.map((x) => mode === "full" ? `${x.first_name} ${x.last_name}` : `${x.first_name} ${(x.last_name || "").slice(0, 1)}.`).join(", ")}`; };
  const claimForm = (r, big = false) => preview ? `<button type="button" class="b-claim${big ? " big" : ""}" disabled title="Preview only: claiming is off here">${r.full ? "Join waitlist" : "Claim"}</button>` : guest ? `<button type="button" class="b-claim${big ? " big" : ""}" data-guest="${r.item.id}" data-what="${esc(`${(r.chain[r.chain.length - 1] || {}).name ? `${r.chain[r.chain.length - 1].name} · ` : ""}${slotName(r.item)}`)}">${r.full ? "Join waitlist" : "Claim"}</button>` : qmap[r.item.id] ? `<button type="button" class="b-claim${big ? " big" : ""}" data-qclaim="${r.item.id}" data-what="${esc(`${(r.chain[r.chain.length - 1] || {}).name ? `${r.chain[r.chain.length - 1].name} · ` : ""}${slotName(r.item)}`)}">${r.full ? "Join waitlist" : "Claim"}</button>`
    : `<form method="post" action="/b/${board.id}/claim" class="b-claimf"><input type="hidden" name="p" value="${person.id}"><input type="hidden" name="item" value="${r.item.id}"><input type="hidden" name="back" value="${esc(back)}">
      ${q.label ? `<input name="note" maxlength="120"${q.required ? " required" : ""} placeholder="${esc(q.label)}${q.required ? "" : " (optional)"}" aria-label="${esc(q.label)}">` : ""}
      <button class="b-claim${big ? " big" : ""}" type="submit">${r.full ? "Join waitlist" : "Claim"}</button></form>`;
  const cancelForm = (r) => `<form method="post" action="/claims/${r.mine.id}/cancel" class="b-cancelf" onsubmit="return confirm('Cancel this spot for ${esc((person.self_user_id ? "yourself" : person.first_name).replace(/'/g, ""))}? It will open for someone else.')">
      <input type="hidden" name="back" value="${esc(back)}"><button type="submit">Cancel</button></form>`;
  const canCancel = (r) => !r.cancelBy || new Date() < new Date(r.cancelBy);
  const action = (r, big = false) => {
    if (rsvp) return rsvpAct(r);
    if (r.mine) return `<span class="b-claimed">${IC_CHECK}${r.mine.status === "waitlisted" ? "Waitlisted" : "Claimed"}</span>${!preview && r.mine.status === "confirmed" && r.item.starts_at ? calMenu(r.mine.id) : ""}${preview ? "" : canCancel(r) ? cancelForm(r) : `<span class="b-late">Too late to cancel</span>`}`;
    if (r.canClaim) return claimForm(r, big);
    if (r.blockedBy) return `<span class="b-state">Limit reached${r.blockedBy.kind === "board" ? "" : ` in ${esc(r.blockedBy.name)}`}</span>`;
    return `<span class="b-state">${esc(r.full ? "Full" : r.reason || "Not available")}</span>`;
  };
  const rc = (r) => (rsvp && rsvp.counts.get(r.item.id)) || { going: 0, no: 0 };
  const rvCount = (rs) => { const left = rs.filter((r) => !rsvp.answers.has(r.item.id)).length; return left ? `${left} to answer` : "All answered"; };
  const avail = (r) => rsvp ? `${rc(r).going} going${rc(r).no ? ` · ${rc(r).no} can't make it` : ""}` : r.full ? "Full" : `${r.open} of ${r.item.capacity} open`;
  const rsvpAct = (r) => {
    const a = rsvp.answers.get(r.item.id), started = r.item.starts_at && new Date(r.item.starts_at) <= new Date();
    const now = a ? `<span class="rv-now ${a.going ? "yes" : "no"}">${a.going ? `${IC_CHECK}Going` : "Can't make it"}</span>${a.note ? `<span class="rv-note">“${esc(a.note)}”</span>` : ""}` : `<span class="rv-now none">No answer yet</span>`;
    const calA = a && a.going && a.id && r.item.starts_at && !started && !preview ? calMenu(a.id) : "";
    if (started || !r.ok || preview) return `<div class="rv">${now}${calA}${!r.ok && !started ? `<span class="b-state">${esc(r.reason || "Not available")}</span>` : ""}</div>`;
    return `<form method="post" action="/b/${board.id}/rsvp" class="rv rv-form"><input type="hidden" name="item" value="${r.item.id}"><input type="hidden" name="p" value="${person.id}"><input type="hidden" name="back" value="${esc(back)}">
      ${now}${calA}<input name="note" maxlength="200" value="${esc((a && a.note) || "")}" placeholder="Note (optional), e.g. arriving late" aria-label="Note">
      <span class="rv-btns"><button class="rv-b yes${a && a.going ? " on" : ""}" name="answer" value="yes" type="submit">Going</button><button class="rv-b no${a && !a.going ? " on" : ""}" name="answer" value="no" type="submit">Can't make it</button></span></form>`;
  };
  const rowHtml2 = (r, o = {}) => `<div class="b-row${o.noDate ? " nod" : ""}${r.mine ? " mine" : ""}${r.leftover && !r.mine ? " lo" : ""}" id="i${r.item.id}">
      ${o.noDate ? "" : dayBlock(r.item.starts_at)}
      <div class="b-row-main">${o.act ? `<span class="b-act" style="--c:${color((leafOf(r) || {}).id)}"><i></i>${esc((leafOf(r) || {}).name || "")}${r.chain.length > 1 ? `<small>${esc(r.chain.slice(0, -1).map((n) => n.name).join(" • "))}</small>` : ""}${limFor((leafOf(r) || {}).id)}</span>` : ""}${o.round ? `<span class="b-round">${esc(o.round)}</span>` : ""}<b class="b-time">${r.item.starts_at ? esc(timeRange(r.item.starts_at, r.item.ends_at)) : esc(r.item.title || "Anytime")}</b>${r.item.starts_at && r.item.title ? `<span class="b-title">${esc(r.item.title)}</span>` : ""}</div>
      <div class="b-row-meta"><span>${avail(r)}</span><span class="b-dot">•</span><span class="b-elig">${IC.people}${esc(whoLine(r))}</span>
        ${r.leftover && !r.mine ? `<span class="b-lo">🔓 Extra spot, doesn't count toward limits</span>` : ""}
        ${(r.item.location || r.eff.location) && (r.item.location || r.eff.location) !== board.event_location ? `<span class="b-loc">${IC.pin}${esc(r.item.location || r.eff.location)}</span>` : ""}
        ${going(r) ? `<span class="b-going">${esc(going(r))}</span>` : ""}</div>
      <div class="b-row-act">${action(r)}</div></div>`;
  // this person's count for an activity, shown wherever that activity's name appears
  const limFor = (leafId) => { const L = leafId && view.limits.find((x) => x.kind === "node" && x.id === leafId); if (!person || !L) return "";
    return `<span class="b-lim${L.left ? "" : " none"}">${L.left ? `${L.left} of ${L.limit} left` : `all ${L.limit} used`}</span>`; };
  // sessions grouped by calendar day (in date order); undated ones stay as plain rows
  const dayKey = (r) => (r.item.starts_at ? inputParts(r.item.starts_at).date : "any");
  const dayGroups = (list) => [...list.reduce((m, r) => { const k = dayKey(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); return m; }, new Map())];
  // ---- group by day: weeks (twisties) -> days -> sessions labeled with their activity ----
  const weekOf = (k) => { const d = new Date(k + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.toISOString().slice(0, 10); };
  const today = new Date().toISOString().slice(0, 10), thisWeek = weekOf(today);
  const byDayHtml = () => {
    const dated = shown.filter((r) => r.item.starts_at), undated = shown.filter((r) => !r.item.starts_at);
    const weeks = [...dated.reduce((m, r) => { const w = weekOf(dayKey(r)); if (!m.has(w)) m.set(w, []); m.get(w).push(r); return m; }, new Map())];
    if (!weeks.length && !undated.length) return "";
    const firstOpen = weeks.findIndex(([w]) => w >= thisWeek);
    return weeks.map(([w, rs], n) => { const open = rs.filter((r) => r.canClaim).length, mine = rs.filter((r) => r.mine).length;
      return `<details class="b-sec b-week" data-id="w${w}"${n === (firstOpen < 0 ? 0 : firstOpen) || w > thisWeek && n <= (firstOpen < 0 ? 0 : firstOpen) + 1 ? " open" : ""}><summary>
          <span class="b-ic wk">${IC.cal}</span><b>Week of ${esc(new Date(w + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }))}</b>
          <span class="b-count">${rsvp ? rvCount(rs) : [open ? `${open} open` : "", mine ? `${mine} claimed` : ""].filter(Boolean).join(" · ") || "Nothing open"}</span><span class="b-chev" aria-hidden="true"></span></summary>
        <div class="b-rows">${dayGroups(rs).map(([k, ds], i) => `<div class="b-dayg${i % 2 ? " alt" : ""}">${dayBlock(ds[0].item.starts_at)}<div class="b-dayg-rows">${ds.map((r) => rowHtml2(r, { noDate: true, act: true })).join("")}</div></div>`).join("")}</div></details>`; }).join("")
      + (undated.length ? `<details class="b-sec" data-id="wany" open><summary><span class="b-ic wk">${IC.clip}</span><b>Any time</b><span class="b-count">${undated.length}</span><span class="b-chev" aria-hidden="true"></span></summary>
          <div class="b-rows">${undated.map((r) => rowHtml2(r, { act: true })).join("")}</div></details>` : "");
  };
  // ---- list: one accordion per activity ----
  const sections = [...shown.reduce((m, r) => { const l = leafOf(r); const k = l ? `n:${l.name.trim().toLowerCase()}` : "0"; if (!m.has(k)) m.set(k, { leaf: l, rows: [] }); m.get(k).rows.push(r); return m; }, new Map()).values()];
  const listHtml = sections.length ? sections.map(({ leaf, rows: rs }, idx) => {
    const crumbOf = (r) => r.chain.slice(0, -1).map((n) => n.name).join(" • "), crumbs = [...new Set(rs.map(crumbOf))], mixed = crumbs.length > 1;
    const crumb = mixed ? [] : rs[0].chain.slice(0, -1).map((n) => n.name);
    const open = rs.filter((r) => r.canClaim).length, mine = rs.filter((r) => r.mine).length;
    // each round's own limit for this activity
    const leaves = [...new Map(rs.filter((r) => leafOf(r)).map((r) => [leafOf(r).id, r])).values()];   // sessions outside any level have none
    const lims = leaves.sort((x, y) => ((x.chain[0] || {}).sort ?? 0) - ((y.chain[0] || {}).sort ?? 0) || ((x.chain[0] || {}).id - (y.chain[0] || {}).id))
      .map((r) => ({ round: crumbOf(r), L: view.limits.find((x) => x.kind === "node" && x.id === leafOf(r).id) })).filter((x) => x.L);   // in Board setup order
    const L = !mixed && leaf && view.limits.find((x) => x.kind === "node" && x.id === leaf.id);
    const c = color(leaf ? leaf.id : 0);
    return `<details class="b-sec" data-id="${leaf ? leaf.id : 0}" open><summary>
        <span class="b-ic" style="background:${c}">${ACT_IC[(leaf ? acts.findIndex((a) => a.id === leaf.id) : 0) % ACT_IC.length]}</span>
        <b>${esc(leaf ? leaf.name : board.name)}</b>${crumb.length ? `<span class="b-crumb">(${esc(crumb.join(" • "))})</span>` : ""}
        ${L ? `<span class="b-lim${L.left ? "" : " none"}">${L.left ? `${L.left} of ${L.limit} left` : `all ${L.limit} used`}</span>` : mixed && lims.length ? lims.map(({ round, L: x }) => `<span class="b-lim${x.left ? "" : " none"}">${esc(round)}: ${x.left ? `${x.left} of ${x.limit} left` : `all ${x.limit} used`}</span>`).join("") : ""}
        <span class="b-count">${rsvp ? rvCount(rs) : [open ? `${open} open` : "", mine ? `${mine} claimed` : ""].filter(Boolean).join(" · ") || "Nothing open"}</span><span class="b-chev" aria-hidden="true"></span></summary>
      <div class="b-rows">${dayGroups(rs).map(([k, ds], n) => k === "any" ? ds.map((r) => rowHtml2(r, { round: mixed ? crumbOf(r) : "" })).join("")
        : `<div class="b-dayg${n % 2 ? " alt" : ""}">${dayBlock(ds[0].item.starts_at)}<div class="b-dayg-rows">${ds.map((r) => rowHtml2(r, { noDate: true, round: mixed ? crumbOf(r) : "" })).join("")}</div></div>`).join("")}</div></details>`;
  }).join("") : !filters.when && pastCount && !filters.act && !filters.grp && !filters.show ? `<div class="d-empty"><b>No upcoming sessions.</b><span><a href="${link({ when: "all" })}">See all dates</a> to look at past ones.</span></div>` : `<div class="d-empty"><b>Nothing matches.</b><span>${filters.act || filters.grp || filters.show ? `<a href="${link({ act: "", grp: "", show: "" })}">Clear the filters</a>` : "Nothing is open for this person right now."}</span></div>`;
  // ---- calendar: sessions inside each day; tap one for details + Claim ----
  let calHtml = "";
  const dlg = [];
  if (mode === "cal" && dated) {
    const first = shown.find((r) => r.item.starts_at && new Date(r.item.starts_at) > new Date()) || shown.find((r) => r.item.starts_at) || rows.find((r) => r.item.starts_at);
    const ym = month || (first ? inputParts(first.item.starts_at).date.slice(0, 7) : new Date().toISOString().slice(0, 7));
    const [y, m] = ym.split("-").map(Number);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const byDay = {}; for (const r of shown) if (r.item.starts_at) { const dd = inputParts(r.item.starts_at).date; (byDay[dd] = byDay[dd] || []).push(r); }
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
    const t1 = (x) => new Date(x).toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" });
    const chip = (r) => { const l = leafOf(r); dlg.push(r);
      return `<button type="button" class="c-chip${r.mine ? " mine" : ""}${!r.canClaim && !r.mine ? " off" : ""}" data-dlg="s${r.item.id}" style="--c:${color(l ? l.id : 0)}">
        <span class="c-dot"></span><span class="c-t"><b>${esc(l ? l.name : r.item.title || "Session")}</b><small>${esc(t1(r.item.starts_at))} – ${esc(r.item.ends_at ? t1(r.item.ends_at) : "")}</small></span>
        <span class="c-s">${r.mine ? `${IC_CHECK}Claimed` : r.full ? "Full" : r.canClaim ? `${r.open} open` : "—"}</span></button>`; };
    const cells = []; for (let i = 0; i < lead; i++) cells.push(`<div class="c-day out"></div>`);
    for (let dn = 1; dn <= days; dn++) {
      const key = `${ym}-${String(dn).padStart(2, "0")}`, rs = byDay[key] || [];
      const MAX = 3;
      cells.push(`<div class="c-day${rs.length ? " has" : ""}${key === new Date().toISOString().slice(0, 10) ? " today" : ""}"><span class="c-num">${dn}</span>
        ${rs.slice(0, MAX).map(chip).join("")}
        ${rs.length > MAX ? `<button type="button" class="c-more" data-dlg="d${key}">+ ${rs.length - MAX} more</button>` : ""}</div>`);
      if (rs.length > MAX) dlg.push({ day: key, rs });
    }
    // phones: agenda (one list of days)
    const agenda = Object.keys(byDay).filter((k) => k.startsWith(ym)).sort().map((k) => `<div class="c-ag-day"><h4>${esc(new Date(k + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }))}</h4>
      ${byDay[k].map((r) => `<div class="c-ag-row" style="--c:${color((leafOf(r) || {}).id)}"><span class="c-dot"></span><div class="c-ag-t"><b>${esc((leafOf(r) || {}).name || r.item.title || "Session")}</b><small>${esc(timeRange(r.item.starts_at, r.item.ends_at))} · ${avail(r)}</small></div><div class="b-row-act">${action(r)}</div></div>`).join("")}</div>`).join("") || `<p class="muted">Nothing this month.</p>`;
    calHtml = `<div class="c-wrap">
      <div class="c-grid" role="grid">${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((x) => `<div class="c-wd">${x}</div>`).join("")}${cells.join("")}</div>
      <div class="c-agenda">${agenda}</div></div>`;
    calHtml = { ym, prev, next, html: calHtml, label: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) };
  }
  const dialogs = dlg.map((x) => x.day
    ? `<dialog class="b-dlg" id="d${x.day}"><div class="b-dlg-h"><b>${esc(new Date(x.day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }))}</b><button type="button" class="dlg-x" aria-label="Close">×</button></div>
        <div class="b-dlg-b">${x.rs.map(rowHtml2).join("")}</div></dialog>`
    : `<dialog class="b-dlg" id="s${x.item.id}"><div class="b-dlg-h"><span class="b-ic" style="background:${color((leafOf(x) || {}).id)}">${ACT_IC[Math.max(0, acts.findIndex((a) => a.id === (leafOf(x) || {}).id)) % ACT_IC.length]}</span>
        <span class="b-dlg-t"><b>${esc((leafOf(x) || {}).name || x.item.title || "Session")}</b><small>${esc(x.chain.slice(0, -1).map((n) => n.name).join(" • "))}</small></span><button type="button" class="dlg-x" aria-label="Close">×</button></div>
        <div class="b-dlg-b"><dl class="b-facts"><div><dt>When</dt><dd>${esc(slotName(x.item))}</dd></div><div><dt>Spots</dt><dd>${avail(x)}</dd></div><div><dt>Who can claim</dt><dd>${esc(whoLine(x))}</dd></div>
          ${x.item.location || x.eff.location || board.event_location ? `<div><dt>Where</dt><dd>${P.link(x.item.location || x.eff.location || board.event_location)}</dd></div>` : ""}
          ${limFor((leafOf(x) || {}).id) ? `<div><dt>${esc(Name)}</dt><dd>${limFor((leafOf(x) || {}).id)} in ${esc((leafOf(x) || {}).name)}</dd></div>` : ""}
          <div><dt>Going</dt><dd>${going(x) ? esc(going(x).replace(/^Going: /, "")) : `<span class="b-none">No one yet</span>`}</dd></div>
          ${x.leftover && !x.mine ? `<div><dt>Note</dt><dd>🔓 Extra spot: doesn't count toward limits</dd></div>` : ""}</dl>
          <div class="b-dlg-act">${action(x, true)}</div></div></dialog>`).join("");
  // ---- header + toolbar ----
  const fmtD = (x) => new Date(x).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" });
  const range = board.event_date ? require("./setup").eventDates(board) : span && span.first ? (fmtD(span.first) === fmtD(span.last) ? fmtD(span.first) : `${fmtD(span.first).replace(/, \d{4}$/, "")} – ${fmtD(span.last)}`) : "";
  const leafIds = new Set(acts.map((a) => a.id));
  // the limits line, grouped by round (the top level each limit sits under); rounds with no upcoming sessions are left out
  const limitBits = (() => {
    if (!person) return [];
    const bit = (L) => `<span><b>${L.left} of ${L.limit}</b> left ${L.kind === "board" ? "on this board" : `in ${esc(L.label || L.name)}`}</span>`;
    const byId = new Map((view.nodes || []).map((n) => [n.id, n])), top = (id) => { let n = byId.get(id); while (n && n.parent_id && byId.get(n.parent_id)) n = byId.get(n.parent_id); return n; };
    const now = Date.now(), upcoming = (t) => view.items.some((r) => r.chain.some((n) => n.id === t.id) && new Date(r.item.ends_at || r.item.starts_at || 0).getTime() > now);
    const out = view.limits.filter((L) => L.kind === "board").map(bit), groups = new Map();
    for (const L of view.limits.filter((x) => x.kind !== "board")) { const t = top(L.id) || { id: L.id, name: L.name }; if (!groups.has(t.id)) groups.set(t.id, { t, bits: [] }); groups.get(t.id).bits.push(L); }
    const list = [...groups.values()].sort((x, y) => (x.t.sort ?? 0) - (y.t.sort ?? 0) || (x.t.id - y.t.id)), live = list.filter((g) => upcoming(g.t)), shown = live.length ? live : list;
    if (shown.length <= 1 && !(shown[0] && shown[0].bits.some((L) => L.id !== shown[0].t.id))) return [...out, ...shown.flatMap((g) => g.bits.map(bit))];
    return [...out, ...shown.map((g) => `<span class="b-lg"><b class="b-lgn">${esc(g.t.name)}:</b> ${g.bits.map((L) => (L.id === g.t.id ? `<b>${L.left} of ${L.limit}</b> left in this ${esc(L.name === g.t.name ? "round" : L.name)}` : `<b>${L.left} of ${L.limit}</b> left in ${esc(String(L.label || L.name))}`)).join(" · ")}</span>`)];
  })();
  const extra = rows.filter((r) => r.leftover && r.canClaim && r.open > 0);
  const sel = (name, label, list, cur, all) => `<label class="b-f"><span class="vh">${label}</span><select name="${name}" aria-label="${label}" onchange="this.form.submit()"><option value="">${label}: ${all.toLowerCase()}</option>${list.map((x) => `<option${cur === x ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
  const hidden = (o) => Object.entries(o).filter(([, x]) => x).map(([k, x]) => `<input type="hidden" name="${k}" value="${esc(x)}">`).join("");
  return layout({ title: `${preview ? "Preview · " : ""}${board.name}`, user, flash, admin, tab: preview ? "" : "home", dash: true,
    body: `${preview ? `<div class="prev-banner"><b>Preview</b> ${preview.archived ? "This board is archived, so families can't see it." : preview.published ? "This board is live. This is what the person below sees." : "Families can't see this board yet. This is what it will look like once it's published."} Claiming is turned off here.</div>` : ""}<div class="d-wrap b-wrap">
    ${preview ? `<nav class="back-row"><a class="back-btn" href="/admin/setup?s=${board.id}">${SVG('<path d="M19 12H5M11 18l-6-6 6-6"/>')}Back to Setup</a></nav>` : guest ? "" : `<nav class="back-row"><a class="back-btn" href="/dashboard">${SVG('<path d="M19 12H5M11 18l-6-6 6-6"/>')}My Claims</a></nav>`}
    <section class="bh2 b-hd">
      <div class="bh2-l">${board.image ? `<span class="bh2-tile b-hd-tile"><img src="/img/board/${board.id}?v=${board.image_at ? new Date(board.image_at).getTime() : 0}" alt=""></span>` : `<span class="bh2-tile b-hd-tile code"><b>${esc(require("./setup").codeOf(board))}</b></span>`}
        <div><div class="bh2-t"><h1>${esc(board.name)}</h1><span class="b-hd-type">${({ volunteer: "Volunteer", rsvp: "RSVP" }[require("./setup").boardTypeOf(board)] || "Program")}</span></div>
          <span class="bh2-meta">${[range ? esc(range) : "", board.event_location ? P.link(board.event_location) : "", board.contact_name || board.contact_info ? `Questions? ${esc([board.contact_name, board.contact_info].filter(Boolean).join(", "))}` : ""].filter(Boolean).join(" · ")}</span>
          ${board.description ? `<button type="button" class="b-hd-desc" title="${esc(board.description)}" onclick="this.classList.toggle('open')">${esc(board.description)}</button>` : ""}</div></div>
    </section>
    <nav class="bh2-tabs dash-tabs b-whobar">
      ${preview ? `<span class="b-who"><span class="b-who-l">Previewing as</span>
        <form method="get" action="/b/${board.id}" class="prev-as"><input type="hidden" name="preview" value="1">${mode === "cal" ? `<input type="hidden" name="v" value="cal">` : ""}
          <select name="as" onchange="this.form.submit()" aria-label="Preview as">${preview.members.map((m) => `<option value="${m.id}"${m.id === preview.as ? " selected" : ""}>${esc([m.first_name, m.last_name].filter(Boolean).join(" ") || m.email || "(no name)")}${m.group_name ? ` (${esc(m.group_name)})` : ""}</option>`).join("")}
            <option value="0"${!preview.as ? " selected" : ""}>Someone not on the board's list</option></select></form></span>`
      : guest ? `<span class="b-who b-who-guest">${IC.people}<span><b>No account needed.</b> Pick a spot, then enter your name and email.</span></span>`
      : `<span class="b-who"><span class="b-who-l">${rsvp ? "Answering for" : "Signing up for"}</span>${people.map((p) => { const on = person && ((p.self_user_id && person.self_user_id) || p.id === person.id);
          return `<a href="/b/${board.id}?p=${p.self_user_id ? "me" : p.id}&v=${mode === "cal" ? "cal" : "list"}"${on ? ' aria-current="page"' : ""}>${esc(nm(p))}</a>`; }).join("")}</span>`}
      ${person && !guest && !rsvp ? `<span class="b-left">${limitBits.length ? `${IC.people}<span><b>${esc(Name)}:</b> ${limitBits.some((b) => b.includes("b-lg")) ? `<span class="b-lgs">${limitBits.join("")}</span>` : limitBits.join(" · ")}${(() => {
        // say so when some of what they can see isn't under any limit
        const ids = new Set(view.limits.filter((x) => x.kind === "node").map((x) => x.id));
        return !view.limits.some((x) => x.kind === "board") && view.items.some((r) => !r.chain.some((n) => ids.has(n.id))) ? ` · <span class="fine-w">no limit on anything else</span>` : ""; })()}</span>` : `<span class="fine-w">No claim limits for ${esc(nm(person))}</span>`}${extra.length ? `<span class="b-left-x">${IC.mega}${extra.length} extra spot${extra.length === 1 ? "" : "s"} open</span>` : ""}</span>` : ""}
    </nav>
    ${dated ? `<nav class="sub-tabs b-vsubs" aria-label="View"><a href="${link({ v: "list", m: "" })}"${mode !== "cal" ? ' aria-current="page"' : ""}>List</a><a href="${link({ v: "cal" })}"${mode === "cal" ? ' aria-current="page"' : ""}>Calendar</a></nav>` : ""}
    <div class="sub-body b-sheet${dated ? "" : " no-subs"}">

    ${preview ? `<section class="b-bar b-bar-prev" hidden>
      ${limitBits.length ? `<span class="b-bar-lim">${IC.people}<span><b>${esc(Name)}:</b> ${limitBits.join(" · ")}</span></span>` : ""}</section>` : guest ? `<section class="b-bar b-bar-guest" hidden>${IC.people}<span><b>No account needed.</b> Pick a spot, then enter your name and email. You'll get a confirmation email with a link to cancel.</span></section>` : `<section class="b-bar b-bar-fam" hidden>
      <nav class="b-people" hidden>${people.map((p) => `<a href="/b/${board.id}?p=${p.self_user_id ? "me" : p.id}&v=${mode === "cal" ? "cal" : "list"}"${person && ((p.self_user_id && person.self_user_id) || p.id === person.id) ? ' aria-current="true"' : ""}>${esc(nm(p))}</a>`).join("")}</nav>
      ${person ? `<span class="b-bar-lim">${IC.people}<span>${limitBits.length ? `<b>${esc(Name)}:</b> ${limitBits.join(" · ")}` : `No claim limits for ${esc(nm(person))} on this board`}</span></span>` : ""}
      ${extra.length ? `<span class="b-bar-extra">${IC.mega}${extra.length} extra spot${extra.length === 1 ? "" : "s"} open to everyone</span>` : ""}
    </section>`}
    ${preview && !rows.length ? `<p class="b-pick">${preview.as ? `${esc(person.first_name)} wouldn't see anything to claim on this board.` : board.claim_mode === "roster" ? "Someone not on the board's list wouldn't see anything: this board is only for people assigned to it." : "Nothing to claim here yet."} Check the levels' <b>Who can claim</b> settings, or add ${esc(SC_LABELS(board))} to the board.</p>` : ""}
    ${!person ? `<p class="b-pick">👆 Tap who's signing up to see what's available.</p>` : `
    <div class="b-tools">
      ${mode !== "cal" && dated ? `<nav class="b-group" aria-label="Group sessions"><a href="${link({ g: "activity" })}"${group !== "day" ? ' aria-current="true"' : ""}>By ${esc(require("../schedules").labels(board).activity.one.toLowerCase())}</a><a href="${link({ g: "day" })}"${group === "day" ? ' aria-current="true"' : ""}>By day</a></nav>` : ""}
      ${mode === "cal" && dated ? `<div class="c-nav"><a href="${link({ m: calHtml.prev })}" aria-label="Previous month">${SVG('<path d="m15 18-6-6 6-6"/>')}</a><b>${esc(calHtml.label)}</b><a href="${link({ m: calHtml.next })}" aria-label="Next month">${IC.right}</a></div>
        <div class="c-legend">${acts.filter((a) => !filters.act || a.name === filters.act).map((a) => `<span style="--c:${color(a.id)}"><i></i>${esc(a.name)}${limFor(a.id)}</span>`).join("")}<span class="full"><i></i>Full</span></div>` : ""}
      <form method="get" action="${basePath}" class="b-filters">${hidden({ preview: preview ? "1" : "", as: preview ? String(preview.as) : "", p: pid, v: mode === "cal" ? "cal" : "list", g: group === "day" ? "day" : "", m: month || "" })}
        ${dated && pastCount ? `<label class="b-f"><span class="vh">When</span><select name="when" aria-label="When" onchange="this.form.submit()"><option value="">When: upcoming</option><option value="all"${filters.when === "all" ? " selected" : ""}>When: all dates</option></select></label>` : ""}
        ${rsvp ? `<label class="b-sel"><span>Show</span><select name="show" onchange="this.form.submit()"><option value="">All events</option><option value="open"${filters.show === "open" ? " selected" : ""}>Not answered yet</option></select></label>` : sel("show", "Show", ["open", "mine"].map((x) => x), filters.show, "All sessions").replace('<option>open</option>', `<option value="open"${filters.show === "open" ? " selected" : ""}>Open to claim</option>`).replace('<option>mine</option>', guest ? "" : `<option value="mine"${filters.show === "mine" ? " selected" : ""}>${esc(Name)}'s claims</option>`)}
        ${actNames.length > 1 ? sel("act", require("../schedules").labels(board).activity.one, actNames, filters.act, "All") : ""}
        ${groups.length > 1 ? sel("grp", "Group", groups, filters.grp, "All") : ""}
      </form>
    </div>
    <div class="b-scroll" id="b-scroll">${mode === "cal" && dated ? calHtml.html : group === "day" && dated ? (byDayHtml() || listHtml) : listHtml}</div>
    </div>
    <script>(function () {
      // only the list (or the calendar) scrolls; everything above it stays put. Tiny windows fall back to normal scrolling.
      var box = document.getElementById("b-scroll"), root = document.documentElement, key = "b-scroll:" + location.pathname + ":" + (/[?&]v=cal/.test(location.search) ? "cal" : "list");
      function fit() {
        root.classList.remove("b-fixed"); box.style.height = ""; if (Math.min(window.innerWidth, (window.screen && screen.width) || 1e9) <= 760 || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;   /* phones, tablets, any touchscreen: the whole page scrolls */
        root.classList.add("b-measure");   // hide the footer while measuring; keep anything else below the list (like Sign in)
        var after = Math.max(0, document.body.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom);
        root.classList.remove("b-measure");
        var h = window.innerHeight - (box.getBoundingClientRect().top + window.scrollY) - after - 10;
        if (h < 260) return;
        root.classList.add("b-fixed"); box.style.height = h + "px";
      }
      fit(); window.addEventListener("resize", fit);
      // come back to the same spot after claiming, cancelling, or switching person
      try { var y = +sessionStorage.getItem(key); if (y) box.scrollTop = y; } catch (e) {}
      window.addEventListener("beforeunload", function () { try { sessionStorage.setItem(key, String(box.scrollTop)); } catch (e) {} });
    })();</script>
    ${dialogs}
    ${!guest && !preview && person && Object.keys(qmap).length ? `<dialog class="b-dlg" id="q-claim"><div class="b-dlg-h"><span class="b-dlg-t"><b>Claim this spot</b><small class="qc-what"></small></span><button type="button" class="dlg-x qc-x" aria-label="Close">×</button></div>
      <form method="post" action="/b/${board.id}/claim" class="b-dlg-b a-form qc-form"><input type="hidden" name="p" value="${person.id}"><input type="hidden" name="item"><input type="hidden" name="back" value="${esc(back)}">
        <p class="qc-for">For <b>${esc(Name)}</b>. Please answer before claiming.</p>
        ${q.label ? `<label><span>${esc(q.label)}${q.required ? "" : ` <span class="opt">(optional)</span>`}</span><input name="note" maxlength="120"${q.required ? " required" : ""}></label>` : ""}
        <div class="qc-q"></div>${Object.entries(qmap).map(([id, qs]) => `<template id="qq-${id}">${require("../questions").fields(qs, { esc })}</template>`).join("")}
        <div class="b-dlg-act"><button type="button" class="b-cancelf-btn qc-x">Cancel</button><button class="b-claim big qc-go" type="submit">Claim</button></div></form></dialog>
      <script>(function () { var d = document.getElementById("q-claim"); if (!d) return; var f = d.querySelector("form");
        document.addEventListener("click", function (e) { var b = e.target.closest("[data-qclaim]"); if (!b) return;
          f.item.value = b.dataset.qclaim; d.querySelector(".qc-what").textContent = b.dataset.what; d.querySelector(".qc-go").textContent = b.textContent.trim();
          var t = document.getElementById("qq-" + b.dataset.qclaim); d.querySelector(".qc-q").innerHTML = t ? t.innerHTML : ""; if (window.cqSync) window.cqSync(d);
          d.showModal(); var first = d.querySelector(".qc-q input, .qc-q select"); if (first) first.focus(); });
        [].forEach.call(d.querySelectorAll(".qc-x"), function (x) { x.addEventListener("click", function () { d.close(); }); });
        d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); })();</script>` : ""}
    ${guest ? `<dialog class="b-dlg" id="guest-claim"><div class="b-dlg-h"><span class="b-dlg-t"><b>Claim this spot</b><small class="gc-what"></small></span><button type="button" class="dlg-x" aria-label="Close">×</button></div>
      <form method="post" action="${basePath}/claim" class="b-dlg-b a-form gc-form"><input type="hidden" name="item"><input type="hidden" name="back" value="${esc(back)}">
        <div class="a-row"><label>First name<input name="first_name" required maxlength="40" autocomplete="given-name"></label><label>Last name<input name="last_name" required maxlength="40" autocomplete="family-name"></label></div>
        <label>Email<input name="email" type="email" required maxlength="120" autocomplete="email"></label>
        ${q.label ? `<label><span>${esc(q.label)}${q.required ? "" : ` <span class="opt">(optional)</span>`}</span><input name="note" maxlength="120"${q.required ? " required" : ""}></label>` : ""}
        <div class="gc-q"></div>${Object.entries(qmap).map(([id, qs]) => `<template id="gq-${id}">${require("../questions").fields(qs, { esc })}</template>`).join("")}
        <p class="fine">We'll email a confirmation with a link to cancel. ${board.family_names === "off" ? "" : "Your first name and last initial show as going."}</p>
        <div class="b-dlg-act"><button type="button" class="b-cancelf-btn gc-x">Cancel</button><button class="b-claim big" type="submit">Claim</button></div>
      </form></dialog>
      <p class="fine b-acct">Have a Claim It account? <a href="/">Sign in</a> to see this on My Claims.</p>` : ""}`}
    </div>
    ${(() => { const c = require("../shadow").current(); return guest && c.visitor ? `<script>window.SHADOW_GUEST = ${JSON.stringify({ first_name: c.visitor.first_name, last_name: c.visitor.last_name, email: c.visitor.email }).replace(/</g, "\\u003c")};</script>` : ""; })()}<script>
    (function () {
      var gd = document.getElementById("guest-claim");
      if (gd) {
        var gf = gd.querySelector("form"), saved = {}; try { saved = window.SHADOW_GUEST || JSON.parse(localStorage.getItem("ci-guest") || "{}"); } catch (e) {}
        ["first_name", "last_name", "email"].forEach(function (k) { if (saved[k]) gf[k].value = saved[k]; });
        document.addEventListener("click", function (e) { var b = e.target.closest("[data-guest]"); if (!b) return;
          document.querySelectorAll("dialog[open]").forEach(function (d) { if (d !== gd) d.close(); });
          gf.item.value = b.dataset.guest; gd.querySelector(".gc-what").textContent = b.dataset.what;
          var gt = document.getElementById("gq-" + b.dataset.guest), gs = gd.querySelector(".gc-q"); if (gs) gs.innerHTML = gt ? gt.innerHTML : ""; if (window.cqSync) window.cqSync(gd); gd.showModal(); (gf.first_name.value ? gf.querySelector("[name=note]") || gf.email : gf.first_name).focus(); });
        gd.querySelector(".gc-x").addEventListener("click", function () { gd.close(); });
        gf.addEventListener("submit", function () { if (window.SHADOW_GUEST) return; try { localStorage.setItem("ci-guest", JSON.stringify({ first_name: gf.first_name.value, last_name: gf.last_name.value, email: gf.email.value })); } catch (e) {} });
      }
      document.querySelectorAll("[data-dlg]").forEach(function (b) { b.addEventListener("click", function () { var d = document.getElementById(b.dataset.dlg); if (d) d.showModal(); }); });
      document.querySelectorAll(".b-dlg").forEach(function (d) { d.querySelector(".dlg-x").addEventListener("click", function () { d.close(); });
        d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); });
      var K = "b-open-${board.id}", st = {}; try { st = JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) {}
      document.querySelectorAll("details.b-sec").forEach(function (d) { if (d.dataset.id in st) d.open = st[d.dataset.id];
        d.addEventListener("toggle", function () { st[d.dataset.id] = d.open; try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) {} }); });
      var h = location.hash && document.querySelector(location.hash); if (h) { var p = h.closest("details"); if (p) p.open = true; h.scrollIntoView({ block: "center" }); h.classList.add("flash"); }
      document.querySelectorAll(".b-claimf, .b-cancelf").forEach(function (f) { f.addEventListener("submit", function () { setTimeout(function () { var b = f.querySelector("button"); b.disabled = true; b.classList.add("busy"); }, 0); }); });
    })();
    </script>` });
}
const IC_CHECK = SVG('<path d="m5 12.5 4.5 4.5L19 7"/>', ' stroke-width="2.6"');

function guestCancelPage({ c, code, token, tooLate, board }) {
  const S = require("./setup");
  const tile = board.image ? `<span class="bh2-tile b-hd-tile"><img src="/img/board/${board.id}?v=${board.image_at ? new Date(board.image_at).getTime() : 0}" alt=""></span>` : `<span class="bh2-tile b-hd-tile code"><b>${esc(S.codeOf(board))}</b></span>`;
  const contact = board.contact_name || board.contact_info ? esc([board.contact_name, board.contact_info].filter(Boolean).join(", ")) : "";
  const done = c.status === "canceled";
  return layout({ title: "Cancel your spot", user: null, tab: "home", dash: true,
    body: `<div class="d-wrap b-wrap">
    <section class="bh2 b-hd"><div class="bh2-l">${tile}
      <div><div class="bh2-t"><h1>${esc(board.name || c.board_name)}</h1><span class="b-hd-type">${({ volunteer: "Volunteer", rsvp: "RSVP" }[S.boardTypeOf(board)] || "Program")}</span></div>
        <span class="bh2-meta">${[board.event_location ? esc(board.event_location) : "", contact ? `Questions? ${contact}` : ""].filter(Boolean).join(" · ")}</span></div></div></section>
    <div class="mc-underline"></div>
    <section class="sub-body no-subs gc-sheet">
      <div class="gc-box${done ? " done" : ""}">
        <h2>${done ? "This spot is already canceled" : tooLate ? "It's too late to cancel online" : "Cancel your spot?"}</h2>
        <p class="gc-who"><b>${esc(c.first_name)} ${esc(c.last_name)}</b></p>
        <p class="gc-when">${esc(slotName(c))}${c.status === "waitlisted" ? " · on the waitlist" : ""}</p>
        ${done ? `<p class="fine">Nothing else to do. The spot is open for someone else.</p>`
          : tooLate ? `<p>${contact ? `Please contact ${contact} so they know you can't make it.` : "Please contact the organizer so they know you can't make it."}</p>`
          : `<form method="post" action="/s/${esc(code)}/cancel/${esc(token)}" class="gc-form"><a class="btn-ghost" href="/s/${esc(code)}">Keep my spot</a><button class="b-claim big gc-go" type="submit">Yes, cancel my spot</button></form>`}
      </div>
      <p class="fine gc-back"><a href="/s/${esc(code)}">Back to the sign-up page</a></p>
    </section></div>` });
}

module.exports = {
  guestCancelPage, homePage, boardPage };
