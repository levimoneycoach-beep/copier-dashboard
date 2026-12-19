/* Returns the signed-in account's copies from eToro's Public API, mapped to the view model.
   With eToro sign-in set up, it uses that user's own access token; otherwise the server's keys. */
const { enabled, buildViewModel, withToken } = require("./_etoro");
const sso = require("./_sso");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro to see your copy positions" });
      return res.status(200).json(await withToken(token, buildViewModel));
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await buildViewModel());
  } catch (e) {
    console.error("portfolio", e.status || "", e.message);
    res.status(502).json({ error: "eToro data could not be loaded" });
  }
};
