/* Daily and hourly closing prices for one instrument, for the graphs. */
const { enabled, candles } = require("./_etoro");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "private, max-age=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
  const id = String(req.query.instrumentId || "");
  if (!/^[0-9]{1,9}$/.test(id)) return res.status(400).json({ error: "instrumentId must be a number" });
  try {
    res.status(200).json(await candles(id));
  } catch (e) {
    console.error("candles", e.status || "", e.message);
    res.status(502).json({ error: "Prices could not be loaded" });
  }
};
