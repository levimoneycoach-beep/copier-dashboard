/* Daily closing prices with dates for up to 10 instruments, used to rebuild past values on the graphs. */
const { enabled, priceHistory, withToken } = require("./_etoro");
const sso = require("./_sso");
const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 120)) return;
  res.setHeader("Cache-Control", "private, max-age=3600");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  const ids = String((req.query || {}).ids || "").split(",").filter((x) => /^[0-9]{1,9}$/.test(x)).slice(0, 10);
  if (!ids.length) return res.status(400).json({ error: "ids must be instrument numbers" });
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro" });
      return res.status(200).json(await withToken(token, () => priceHistory(ids)));
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await priceHistory(ids));
  } catch (e) {
    console.error("price history", e.status || "", e.message);
    res.status(502).json({ error: "Prices could not be loaded" });
  }
};
