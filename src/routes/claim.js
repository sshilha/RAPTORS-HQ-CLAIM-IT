// What people see: My Claims, then a board -> who's signing up -> pick a spot. One person at a time.
const express = require("express");
const { query } = require("../db");
const auth = require("../auth");
const E = require("../engine");
const PP = require("../people");
const v = require("../views/claim");
const { wrap, flashFrom, go, int, str } = require("./util");

const router = express.Router();
router.use(["/dashboard", "/b", "/claims"], auth.requireUser);

// The people this signed-in person can claim for: their linked kids, and themselves
async function myPeople(user) {
  const kids = (await query(`SELECT a.* FROM parent_athletes pa JOIN athletes a ON a.id=pa.athlete_id
    WHERE pa.user_id=$1 AND a.archived_at IS NULL AND a.family_access AND a.self_user_id IS DISTINCT FROM $1 ORDER BY a.first_name`, [user.id])).rows;
  // screens treat self_user_id as "this is you": a family member who signs in themselves is not you
  kids.forEach((k) => { k.own_user_id = k.self_user_id; k.self_user_id = null; });
  let me = (await query(`SELECT * FROM athletes WHERE self_user_id=$1 AND archived_at IS NULL ORDER BY (kind='athlete') DESC, id LIMIT 1`, [user.id])).rows[0];
  return { kids, me };
}
const memberOf = async (boardId, athleteId) => (await query(`SELECT group_name, tags FROM schedule_members WHERE schedule_id=$1 AND athlete_id=$2`, [boardId, athleteId])).rows[0] || null;
const asPerson = async (user, boardId, athleteId) => ({ athleteId, userId: user.id, member: await memberOf(boardId, athleteId) });
const nameOf = (p) => (p ? String(p.first_name || "").trim() || p.email || "" : "");   // never "you"

// Boards this person could use, and who on their side can claim there
async function boardsFor(user, people) {
  const boards = (await query(`SELECT * FROM schedules WHERE published_at IS NOT NULL AND archived_at IS NULL ORDER BY event_date NULLS LAST, name`)).rows;
  const out = [];
  for (const b of boards) {
    const who = [];
    const cands = [...people.kids, ...(people.me ? [people.me] : [{ id: 0, self_user_id: user.id, first_name: "", email: user.email }])];
    for (const p of cands) {
      if (!p.id) { if (b.claim_mode !== "roster") who.push(p); continue; }    // the signed-in person before a record exists
      const view = await E.personView(b.id, await asPerson(user, b.id, p.id));
      if (view && view.items.length) who.push(p);
    }
    if (who.length) out.push({ board: b, who });
  }
  return out;
}

router.get("/dashboard", wrap(async (req, res) => {
  req.user.can_reports = await PP.canReports(req.user);
  const people = await myPeople(req.user);
  const family = [...people.kids, ...(people.me ? [people.me] : [])];
  const ids = family.map((p) => p.id);
  // When: this week (through Saturday), next 30 days, all upcoming (default), or past. Remembered.
  const when = ["week", "30", "upcoming", "past"].includes(req.query.when) ? req.query.when : req.cookies && ["week", "30", "upcoming", "past"].includes(req.cookies.ci_when) ? req.cookies.ci_when : "upcoming";
  if (req.query.when) res.cookie("ci_when", when, { maxAge: 365 * 864e5, sameSite: "lax" });
  const more = req.query.more === "1";
  const range = { week: "AND i.starts_at > now() AND i.starts_at < (date_trunc('week', (now() AT TIME ZONE 'America/Chicago') + interval '1 day') + interval '6 days') AT TIME ZONE 'America/Chicago'",
    "30": "AND i.starts_at > now() AND i.starts_at < now() + interval '30 days'",
    upcoming: "AND (i.starts_at IS NULL OR i.starts_at > now())",
    past: "AND i.starts_at <= now()" }[when];
  // family filter: everyone, one athlete, or "me" (the parent / volunteer)
  const who = req.query.who === "me" ? (people.me ? people.me.id : -1) : int(req.query.who) || 0;
  const shownIds = who ? ids.filter((x) => x === who) : ids;
  const claims = shownIds.length ? (await query(`SELECT c.*, i.title, i.starts_at, i.ends_at, claimit_item_location(i.id) AS location, i.node_id, i.schedule_id, sc.name AS board_name, sc.labels AS board_labels,
      sc.image IS NOT NULL AS board_image, sc.image_at AS board_image_at, sc.short_code AS board_code, sc.event_location AS board_location,
      a.first_name, a.last_name, a.email, CASE WHEN a.self_user_id = $2 THEN a.self_user_id END AS self_user_id,
      (SELECT string_agg(n.name, ' › ' ORDER BY n.d DESC) FROM (WITH RECURSIVE up AS (SELECT id, parent_id, name, 0 AS d FROM board_nodes WHERE id=i.node_id
         UNION ALL SELECT p.id, p.parent_id, p.name, up.d+1 FROM board_nodes p JOIN up ON p.id=up.parent_id) SELECT * FROM up) n) AS path
    FROM board_claims c JOIN board_items i ON i.id=c.item_id JOIN schedules sc ON sc.id=i.schedule_id JOIN athletes a ON a.id=c.athlete_id
    WHERE c.athlete_id = ANY($1) AND c.status<>'canceled' AND sc.archived_at IS NULL ${range}
    ORDER BY ${when === "past" ? "i.starts_at DESC" : "i.starts_at NULLS LAST"}, c.id`, [shownIds, req.user.id])).rows : [];
  // can each still be canceled in the app? (same rule as the board page: the cancel deadline in force)
  for (const c of claims) {
    const chain = await E.chainFor(c.item_id);
    const dl = chain ? E.cancelDeadline(chain.item, E.effective(chain)) : null;
    c.past = c.starts_at && new Date(c.starts_at) <= new Date();
    c.cancelable = !c.past && (!dl || new Date() < dl);
  }
  // claim questions: each claim's answers, the questions it can change, and any helper spots its answers opened
  { const Qm = require("../questions"), A = await Qm.answersFor(claims.map((c) => c.id)), qByBoard = {};
    for (const b of [...new Set(claims.map((c) => c.schedule_id))]) Object.assign(qByBoard, await Qm.mapFor(b, claims.filter((c) => c.schedule_id === b).map((c) => c.item_id)));
    const hs = claims.length ? (await query(`SELECT (i.settings->>'helper_claim')::int AS for_claim, i.title, (SELECT string_agg(a.first_name || ' ' || coalesce(a.last_name,''), ', ') FROM board_claims c JOIN athletes a ON a.id=c.athlete_id WHERE c.item_id=i.id AND c.status='confirmed') AS who
      FROM board_items i WHERE i.canceled_at IS NULL AND (i.settings->>'helper_claim')::int = ANY($1)`, [claims.map((c) => c.id)])).rows : [];
    for (const c of claims) { c.answers = A[c.id] || []; c.qs = qByBoard[c.item_id] || []; c.helpers = hs.filter((h) => h.for_claim === c.id); } }
  // for Details: everyone on each claimed spot (names + answers), and each board's sharing settings
  const itemIds = [...new Set(claims.map((c) => c.item_id))];
  const goingAll = itemIds.length ? (await query(`SELECT c.id, c.item_id, c.status, c.note, c.athlete_id, a.first_name, a.last_name FROM board_claims c JOIN athletes a ON a.id=c.athlete_id
    WHERE c.item_id = ANY($1) AND c.status<>'canceled' ORDER BY c.status, c.created_at, c.id`, [itemIds])).rows : [];
  const boardInfo = itemIds.length ? (await query(`SELECT DISTINCT sc.id, sc.family_names, sc.question, sc.event_location FROM schedules sc JOIN board_items i ON i.schedule_id=sc.id WHERE i.id = ANY($1)`, [itemIds])).rows : [];
  const caps = itemIds.length ? (await query(`SELECT id, capacity FROM board_items WHERE id = ANY($1)`, [itemIds])).rows : [];
  { const GA = await require("../questions").answersFor(goingAll.map((g) => g.id)); for (const g of goingAll) g.answers = GA[g.id] || []; }
  for (const c of claims) {
    c.going = goingAll.filter((g) => g.item_id === c.item_id);
    c.board = boardInfo.find((b) => b.id === c.schedule_id) || {};
    c.capacity = (caps.find((x) => x.id === c.item_id) || {}).capacity;
  }
  const familyIds = new Set(ids);
  const boards = await boardsFor(req.user, people);
  // each board's date range: its event dates, or the span of its sessions
  const spans = boards.length ? (await query(`SELECT schedule_id, min(starts_at) AS first, max(starts_at) AS last FROM board_items
    WHERE schedule_id = ANY($1) AND canceled_at IS NULL AND starts_at IS NOT NULL GROUP BY schedule_id`, [boards.map((b) => b.board.id)])).rows : [];
  for (const b of boards) b.span = spans.find((x) => x.schedule_id === b.board.id) || null;
  // extra open spots: one line per board + person (only where a limit is reached and leftover spots are open)
  const extra = [];
  for (const { board, who: ws } of boards) for (const p of ws) {
    if (!p.id) continue;
    const view = await E.personView(board.id, await asPerson(req.user, board.id, p.id));
    for (const r of view.items) if (r.leftover && r.canClaim && r.open > 0) extra.push({ board, person: p, row: r });
  }
  // the header line: who's signed in, and their family's upcoming claims
  const up = ids.length ? (await query(`SELECT count(*)::int AS n, min(i.starts_at) AS next FROM board_claims c JOIN board_items i ON i.id=c.item_id JOIN schedules sc ON sc.id=i.schedule_id
    WHERE c.athlete_id = ANY($1) AND c.status IN ('confirmed','waitlisted') AND sc.archived_at IS NULL AND i.canceled_at IS NULL AND (i.starts_at IS NULL OR i.starts_at > now())`, [ids])).rows[0] : { n: 0, next: null };
  const me = people.me, myName = me ? [me.first_name, me.last_name].filter(Boolean).join(" ").trim() : "";
  const top = { name: myName || req.user.email, upcoming: up.n, next: up.next, pics: await require("../appimages").urls() };
  // Coming soon: levels still hidden (Visible from) and claiming that hasn't opened (Claiming opens), soonest five
  const bids = boards.map((x) => x.board.id), soon = !bids.length ? [] : (await query(`
    SELECT 'visible' AS kind, coalesce(p.name || ' › ', '') || n.name AS name, s.name AS board, n.visible_from::timestamptz AS at FROM board_nodes n JOIN schedules s ON s.id=n.schedule_id LEFT JOIN board_nodes p ON p.id=n.parent_id
      WHERE n.schedule_id = ANY($1) AND n.visible_from IS NOT NULL AND n.visible_from::timestamptz > now()
    UNION ALL SELECT 'claim', coalesce(p.name || ' › ', '') || n.name, s.name, (n.settings->>'opens_at')::timestamptz FROM board_nodes n JOIN schedules s ON s.id=n.schedule_id LEFT JOIN board_nodes p ON p.id=n.parent_id
      WHERE n.schedule_id = ANY($1) AND (n.settings->>'opens_at') IS NOT NULL AND (n.settings->>'opens_at')::timestamptz > now()
    UNION ALL SELECT 'claim', NULL, s.name, (s.settings->>'opens_at')::timestamptz FROM schedules s
      WHERE s.id = ANY($1) AND (s.settings->>'opens_at') IS NOT NULL AND (s.settings->>'opens_at')::timestamptz > now()
    ORDER BY at LIMIT 5`, [bids]).catch(() => ({ rows: [] }))).rows;
  res.send(v.homePage({ soon, top, user: req.user, flash: flashFrom(req), claims, boards, extra, admin: auth.isAdmin(req.user),
    coach: !!req.user.is_coach, family, familyIds, who: req.query.who === "me" ? "me" : who, when, more,
    tab: req.query.tab === "vol" ? "vol" : "", allBoards: req.query.boards === "all" }));
}));

router.get("/b/:sid", wrap(async (req, res, next) => {
  const sid = int(req.params.sid);
  if (req.query.preview === "1" && auth.isAdmin(req.user)) {
    const board = (await query(`SELECT * FROM schedules WHERE id=$1`, [sid])).rows[0];
    if (!board) return go(res, "/admin/settings", { err: "Not found." });
    const members = (await query(`SELECT a.id, a.first_name, a.last_name, a.email, m.group_name, m.tags FROM schedule_members m JOIN athletes a ON a.id=m.athlete_id
      WHERE m.schedule_id=$1 AND a.archived_at IS NULL ORDER BY lower(a.last_name), lower(a.first_name)`, [sid])).rows;
    const asId = req.query.as === "0" ? 0 : int(req.query.as) || (members[0] ? members[0].id : 0);
    const m = members.find((x) => x.id === asId) || null;
    const person = m ? { id: m.id, first_name: m.first_name, last_name: m.last_name, group_name: m.group_name } : { id: 0, first_name: "Someone", last_name: "not on the list" };
    const view = await E.personView(sid, { athleteId: m ? m.id : 0, userId: null, member: m ? { group_name: m.group_name, tags: m.tags } : null }, new Date(), { preview: true });
    const span = (await query(`SELECT min(starts_at) AS first, max(starts_at) AS last FROM board_items WHERE schedule_id=$1 AND canceled_at IS NULL AND starts_at IS NOT NULL`, [sid])).rows[0];
    req.user.can_reports = true;
    const rsvp = require("../rsvp").isRsvp(board) ? { answers: m ? await require("../rsvp").answersFor(sid, m.id) : new Map(), counts: await require("../rsvp").countsFor(sid) } : null;
    return res.send(v.boardPage({ qmap: view ? await require("../questions").mapFor((view.board || {}).id || 0, (view.items || []).map((r) => r.item.id)) : {}, rsvp, user: req.user, flash: flashFrom(req), board, person, who: [], view, span, admin: true,
      mode: ["list", "cal"].includes(req.query.v) ? req.query.v : "list", group: req.query.g === "day" ? "day" : "activity",
      filters: { act: str(req.query.act), grp: str(req.query.grp), show: req.query.show === "open" ? "open" : "", when: req.query.when === "all" ? "all" : "" },
      month: /^\d{4}-\d{2}$/.test(str(req.query.m)) ? str(req.query.m) : null, day: null,
      preview: { members, as: m ? m.id : 0, published: !!board.published_at, archived: !!board.archived_at } }));
  }
  const people = await myPeople(req.user);
  const all = await boardsFor(req.user, people);
  const entry = all.find((x) => x.board.id === sid);
  if (!entry) return go(res, "/dashboard", { err: "That board isn't open to you right now." });
  const ck = `ci_p_${sid}`;
  // who's signing up: the one asked for, else who they picked last time here; anyone who no longer fits is dropped first,
  // then if there's only one person they can sign up for, it's them (no asking)
  const fits = (x) => x && (x === "me" ? entry.who.some((p) => p.self_user_id || !p.id) : entry.who.some((p) => p.id === x));
  let pid = req.query.p === "me" ? "me" : int(req.query.p);
  if (!fits(pid)) pid = null;
  if (!pid && req.cookies && req.cookies[ck]) { const c = req.cookies[ck] === "me" ? "me" : int(req.cookies[ck]); if (fits(c)) pid = c; }   // who they picked last time
  if (!pid && entry.who.length === 1) pid = entry.who[0].id || "me";
  const viewMode0 = ["list", "cal"].includes(req.query.v) ? req.query.v : req.cookies && req.cookies.ci_view === "cal" ? "cal" : "list";
  if (!pid) { req.user.can_reports = await PP.canReports(req.user);
    return res.send(v.boardPage({ qmap: {} /* the "who are you signing up?" picker: no sessions yet */, user: req.user, flash: flashFrom(req), board: entry.board, person: null, who: entry.who, view: null, mode: viewMode0, filters: {}, admin: auth.isAdmin(req.user) })); }
  res.cookie(ck, String(pid), { maxAge: 180 * 864e5, sameSite: "lax" });
  if (pid === "me") {   // claiming for themselves: make sure they have a record
    if (!people.me) people.me = (await PP.ensureAdult(req.user.email)).person;
    pid = people.me.id;
  }
  const person = entry.who.find((p) => p.id === pid) || (people.me && people.me.id === pid ? people.me : null);
  if (!person) return go(res, `/b/${sid}`, { err: "Pick who's signing up." });
  const view = await E.personView(sid, await asPerson(req.user, sid, pid));
  const viewMode = ["list", "cal"].includes(req.query.v) ? req.query.v : req.cookies && req.cookies.ci_view === "cal" ? "cal" : "list";
  if (req.query.v) res.cookie("ci_view", viewMode, { maxAge: 365 * 864e5, sameSite: "lax" });
  req.user.can_reports = await PP.canReports(req.user);
  const span = (await query(`SELECT min(starts_at) AS first, max(starts_at) AS last FROM board_items WHERE schedule_id=$1 AND canceled_at IS NULL AND starts_at IS NOT NULL`, [sid])).rows[0];
  const filters = { act: str(req.query.act), grp: str(req.query.grp), show: ["open", "mine"].includes(req.query.show) ? req.query.show : "", when: req.query.when === "all" ? "all" : "" };   // when: upcoming (default) or all dates
  // Group by activity (default) or day; remembered like List/Calendar
  const group = ["activity", "day"].includes(req.query.g) ? req.query.g : req.cookies && req.cookies.ci_group === "day" ? "day" : "activity";
  if (req.query.g) res.cookie("ci_group", group, { maxAge: 365 * 864e5, sameSite: "lax" });
  const rsvp = require("../rsvp").isRsvp(entry.board) ? { answers: await require("../rsvp").answersFor(sid, person.id), counts: await require("../rsvp").countsFor(sid) } : null;
  if (view && person) { const own = new Set((await query(`SELECT i.id FROM board_items i WHERE (i.settings->>'helper_claim')::int IN (SELECT id FROM board_claims WHERE athlete_id=$1 AND status<>'canceled')`, [person.id])).rows.map((r) => r.id));
    if (own.size) view.items = view.items.filter((r) => !own.has(r.item.id)); }   // your own helper spots aren't for you
  res.send(v.boardPage({ qmap: view ? await require("../questions").mapFor((view.board || {}).id || 0, (view.items || []).map((r) => r.item.id)) : {}, rsvp, user: req.user, flash: flashFrom(req), board: entry.board, person, who: entry.who, view, mode: viewMode, span, filters, group, admin: auth.isAdmin(req.user),
    month: /^\d{4}-\d{2}$/.test(str(req.query.m)) ? str(req.query.m) : null, day: /^\d{4}-\d{2}-\d{2}$/.test(str(req.query.d)) ? str(req.query.d) : null }));
}));

router.post("/b/:sid/claim", wrap(async (req, res) => {
  if (!(await require("../roles").forUser(req.user)).has("family.signup")) return go(res, req.get("referer") && /^\/(dashboard|b\/)/.test(new URL(req.get("referer"), "http://x").pathname) ? new URL(req.get("referer"), "http://x").pathname : "/dashboard", { err: "Your role doesn't include signing up. Ask an admin if you need it." });
  const sid = int(req.params.sid), pid = int(req.body.p), itemId = int(req.body.item);
  const back = str(req.body.back).startsWith(`/b/${sid}`) ? str(req.body.back) : `/b/${sid}?p=${pid}`;
  const people = await myPeople(req.user);
  const mineIds = [...people.kids.map((k) => k.id), ...(people.me ? [people.me.id] : [])];
  if (!mineIds.includes(pid)) return go(res, back, { err: "You can only claim for yourself or your own family." });
  try {
    const c = await E.claim({ itemId, athleteId: pid, userId: req.user.id, note: req.body.note, answers: require("../questions").fromBody(req.body) });
    const it = (await query(`SELECT * FROM board_items WHERE id=$1`, [itemId])).rows[0];
    const who = people.kids.find((k) => k.id === pid) || people.me;
    const label = require("../time").slotName(it);
    await require("../engine/notify").claimed(c, req.user);
    go(res, back, { ok: c.status === "waitlisted" ? `${nameOf(who)} is on the waitlist for ${label}. We'll email you if a spot opens.` : `Claimed ${label} for ${nameOf(who)}. A confirmation email is on its way.` });
  } catch (e) { if (e instanceof E.ClaimError) return go(res, back, { err: e.message }); throw e; }
}));

// RSVP boards: Going / Can't make it, with an optional note (can be changed until the event starts)
router.post("/b/:sid/rsvp", wrap(async (req, res) => {
  if (!(await require("../roles").forUser(req.user)).has("family.signup")) return go(res, req.get("referer") && /^\/(dashboard|b\/)/.test(new URL(req.get("referer"), "http://x").pathname) ? new URL(req.get("referer"), "http://x").pathname : "/dashboard", { err: "Your role doesn't include signing up. Ask an admin if you need it." });
  const sid = int(req.params.sid), pid = int(req.body.p), itemId = int(req.body.item);
  const back = str(req.body.back).startsWith(`/b/${sid}`) ? str(req.body.back) : `/b/${sid}?p=${pid}`;
  const people = await myPeople(req.user);
  if (![...people.kids.map((k) => k.id), ...(people.me ? [people.me.id] : [])].includes(pid)) return go(res, back, { err: "You can only answer for yourself or your own family." });
  try {
    const going = req.body.answer === "yes";
    await require("../rsvp").answer({ itemId, athleteId: pid, userId: req.user.id, going, note: req.body.note });
    const it = (await query(`SELECT * FROM board_items WHERE id=$1`, [itemId])).rows[0], who = people.kids.find((k) => k.id === pid) || people.me;
    go(res, back + `#i${itemId}`, { ok: `${going ? "Going" : "Can't make it"}: ${nameOf(who)}, ${require("../time").slotName(it)}.` });
  } catch (e) { if (e instanceof E.ClaimError) return go(res, back, { err: e.message }); throw e; }
}));

// Add to calendar from the app: the calendar file (Apple Calendar, desktop Outlook), or Google / Outlook on the web
router.get("/claims/:id/calendar", wrap(async (req, res) => {
  const CAL = require("../calendar"), d = await CAL.eventOf(int(req.params.id));
  const people = await myPeople(req.user), mine = d && ([...people.kids.map((k) => k.id), ...(people.me ? [people.me.id] : [])].includes(d.athlete_id) || auth.isAdmin(req.user));
  if (!d || !mine || !d.starts_at) return go(res, "/dashboard", { err: "That session can't be added to a calendar." });
  if (req.query.to === "google") return res.redirect((await CAL.links(d.id, d)).google_calendar_link);
  if (req.query.to === "outlook" || req.query.to === "office") return res.redirect(CAL.outlookLink(d, req.query.to === "office"));
  const file = await CAL.ics(d.id); const nm = String(`${d.title || d.level || "session"} ${new Date(d.starts_at).toISOString().slice(0, 10)}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  res.setHeader("Content-Type", "text/calendar; charset=utf-8"); res.setHeader("Content-Disposition", `attachment; filename="${nm || "session"}.ics"`); res.send(file);
}));

router.post("/claims/:id/answers", wrap(async (req, res) => {
  if (!(await require("../roles").forUser(req.user)).has("family.answers")) return go(res, req.get("referer") && /^\/(dashboard|b\/)/.test(new URL(req.get("referer"), "http://x").pathname) ? new URL(req.get("referer"), "http://x").pathname : "/dashboard", { err: "Your role doesn't include changing answers. Ask an admin if you need it." });
  const id = int(req.params.id), people = await myPeople(req.user), mine = new Set([...people.kids.map((k) => k.id), ...(people.me ? [people.me.id] : [])]);
  const c = (await query(`SELECT c.*, i.starts_at FROM board_claims c JOIN board_items i ON i.id=c.item_id WHERE c.id=$1`, [id])).rows[0];
  if (!c || !mine.has(c.athlete_id) || c.status === "canceled") return go(res, "/dashboard", { err: "That claim isn't yours to change." });
  if (c.starts_at && new Date(c.starts_at) <= new Date()) return go(res, "/dashboard", { err: "That session has already started." });
  const Qm = require("../questions"); let cl;
  const qs = await Qm.forItem(c.item_id);
  try { cl = Qm.clean(qs, Qm.fromBody(req.body)); } catch (e) { return go(res, "/dashboard", { err: e.message }); }
  await Qm.save(c.id, cl, undefined, qs); await Qm.afterClaim(c.id);   // answers to follow-ups no longer asked are cleared
  go(res, "/dashboard", { ok: "Answers saved." });
}));
router.post("/claims/:id/cancel", wrap(async (req, res) => {
  if (!(await require("../roles").forUser(req.user)).has("family.release")) return go(res, req.get("referer") && /^\/(dashboard|b\/)/.test(new URL(req.get("referer"), "http://x").pathname) ? new URL(req.get("referer"), "http://x").pathname : "/dashboard", { err: "Your role doesn't include releasing spots. Ask an admin if you need it." });
  const id = int(req.params.id);
  const back = str(req.body.back).startsWith("/") ? str(req.body.back) : "/dashboard";
  const c = (await query(`SELECT c.* FROM board_claims c WHERE c.id=$1`, [id])).rows[0];
  const people = await myPeople(req.user);
  const mineIds = [...people.kids.map((k) => k.id), ...(people.me ? [people.me.id] : [])];
  if (!c || !mineIds.includes(c.athlete_id)) return go(res, back, { err: "That isn't one of your claims." });
  try {
    const r = await E.cancel({ claimId: id });
    await require("../engine/notify").canceled(r, req.user);
    go(res, back, { ok: "Canceled. The spot is open for someone else now." });
  } catch (e) { if (e instanceof E.ClaimError) return go(res, back, { err: e.message }); throw e; }
}));

module.exports = router;
