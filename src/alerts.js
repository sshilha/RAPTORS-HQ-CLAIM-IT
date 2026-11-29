// Server errors email the administrators, so problems are known before families report them.
// At most one email per kind of error every 30 minutes (a repeating error can't flood the inbox). Staging (no Resend key) only logs.
const last = new Map();
async function serverError(err, req = null) {
  try {
    const key = String((err && err.message) || err).slice(0, 120), now = Date.now();
    if (last.has(key) && now - last.get(key) < 30 * 60e3) return; last.set(key, now);
    if (last.size > 200) for (const k of [...last.keys()].slice(0, 100)) last.delete(k);
    const env = (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim()).filter(Boolean);
    const db = await require("./db").query(`SELECT email FROM app_admins`).then((r) => r.rows.map((x) => x.email)).catch(() => []);
    const to = [...new Set([...env, ...db].map((e) => e.toLowerCase()))]; if (!to.length) return;
    const where = req ? `${req.method} ${req.originalUrl}${req.user ? ` (signed in as ${req.user.email})` : ""}` : "background job";
    const stack = String((err && err.stack) || err).split("\n").slice(0, 8).join("\n");
    for (const e of to) await require("./emailTemplates").send("server_error", e, { error: key, where, details: stack, when: new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }) }).catch(() => {});
  } catch (e) { console.error("alert failed:", e.message); }
}
module.exports = { serverError };
