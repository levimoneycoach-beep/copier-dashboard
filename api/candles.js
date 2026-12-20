/* Daily and hourly closing prices for one instrument, for the graphs. */
const { enabled, candles, withToken } = require("./_etoro");
const sso = require("./_sso");
const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 120)) return;
  res.setHeader("Cache-Control", "private, max-age=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  const id = String(req.query.instrumentId || "");
  if (!/^[0-9]{1,9}$/.test(id)) return res.status(400).json({ error: "instrumentId must be a number" });
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro" });
      return res.status(200).json(await withToken(token, () => candles(id), req.query.account === "demo" ? "demo" : "real"));
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await candles(id));
  } catch (e) {
    console.error("candles", e.status || "", e.message);
    res.status(502).json({ error: "Prices could not be loaded" });
  }
};
