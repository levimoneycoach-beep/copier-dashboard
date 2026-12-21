/* Monthly returns on eToro for up to 12 investors you copy ("Biggest drop and recovery" on Copy insights),
   or with ?market=1 the S&P 500's last daily closes and latest price (market context there). Read-only.
   One function for both, since the Hobby plan allows 12 functions. */
const { enabled, investorGains, market, withToken } = require("./_etoro");
const sso = require("./_sso");
const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 30)) return;
  res.setHeader("Cache-Control", "private, max-age=21600");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  if ((req.query || {}).market === "1") {
    try {
      if (sso.ssoEnabled()) {
        const token = await sso.accessToken(req, res);
        if (!token) return res.status(401).json({ error: "Sign in with eToro" });
        return res.status(200).json(await withToken(token, () => market()));
      }
      if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
      return res.status(200).json(await market());
    } catch (e) { console.error("market", e.status || "", e.message); return res.status(502).json({ error: "Market prices could not be loaded" }); }
  }
  const names = String((req.query || {}).u || "").split(",").filter((x) => /^[A-Za-z0-9_.-]{1,40}$/.test(x)).slice(0, 12);
  if (!names.length) return res.status(400).json({ error: "u must be eToro user names" });
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro" });
      return res.status(200).json(await withToken(token, () => investorGains(names)));
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await investorGains(names));
  } catch (e) {
    console.error("investor gain", e.status || "", e.message);
    res.status(502).json({ error: "Investor records could not be loaded" });
  }
};
