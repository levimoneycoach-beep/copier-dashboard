/* Daily snapshot of every copy and every open copied position, run by Vercel Cron at 12:00 GMT
   (vercel.json). Off until real data and the database are both set up. When on, it only runs
   for a caller that sends Vercel's CRON_SECRET. */
const { enabled, snapshotRows } = require("./_etoro");
const { storeEnabled, saveSnapshot } = require("./_store");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  if (!enabled() || !storeEnabled()) return res.status(200).json({ skipped: "Snapshots are off until eToro data and the database are set up" });
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== "Bearer " + secret) return res.status(401).json({ error: "Not allowed" });
  try {
    const date = new Date().toISOString().slice(0, 10);
    const { copies, positions } = await snapshotRows(date);
    await saveSnapshot(copies, positions);
    res.status(200).json({ saved: date, copies: copies.length, positions: positions.length });
  } catch (e) {
    console.error("snapshot", e.message);
    res.status(502).json({ error: "Snapshot failed" });
  }
};
