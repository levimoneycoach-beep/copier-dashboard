/* Value history for the graphs, built from the daily snapshots: one point per day from the first
   snapshot to today, for all copies together ("home") and for each copy. Days without a
   snapshot repeat the day before. There is no history before the first snapshot. */
const { enabled } = require("./_etoro");
const { storeEnabled, readCopyHistory } = require("./_store");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  if (!enabled() || !storeEnabled()) return res.status(404).json({ error: "History is not switched on" });
  try {
    const since = new Date(Date.now() - 366 * 864e5).toISOString().slice(0, 10);
    const rows = (await readCopyHistory(since)) || [];
    if (!rows.length) return res.status(200).json({ first: null, home: { d: [], h: [] }, copies: {} });
    const byDay = {};
    rows.forEach((r) => { (byDay[r.snapshot_date] = byDay[r.snapshot_date] || {})[r.parent_username] = Number(r.value); });
    const names = [...new Set(rows.map((r) => r.parent_username))];
    const first = rows[0].snapshot_date, days = [];
    for (let t = new Date(first + "T00:00:00Z"); t <= new Date(); t.setUTCDate(t.getUTCDate() + 1)) days.push(t.toISOString().slice(0, 10));
    const last = {}, copies = {}, home = [];
    names.forEach((n) => { copies[n] = { d: [], h: [] }; });
    days.forEach((day) => {
      let total = 0;
      names.forEach((n) => {
        const v = byDay[day] && byDay[day][n] !== undefined ? byDay[day][n] : last[n];
        if (v !== undefined) { last[n] = v; total += v; }
        copies[n].d.push(v === undefined ? null : v);
      });
      home.push(total);
    });
    names.forEach((n) => { const k = copies[n].d.findIndex((v) => v !== null); copies[n].d = k < 0 ? [] : copies[n].d.slice(k); });
    res.status(200).json({ first, home: { d: home, h: [] }, copies });
  } catch (e) {
    console.error("history", e.message);
    res.status(502).json({ error: "History could not be loaded" });
  }
};
