/* The S&P 500's last daily closes and latest price, for market context on Copy insights. Read-only. */
const { enabled, market, withToken } = require("./_etoro");
const sso = require("./_sso");
const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 60)) return;
  res.setHeader("Cache-Control", "private, max-age=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro" });
      return res.status(200).json(await withToken(token, () => market()));
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await market());
  } catch (e) {
    console.error("market", e.status || "", e.message);
    res.status(502).json({ error: "Market prices could not be loaded" });
  }
};
