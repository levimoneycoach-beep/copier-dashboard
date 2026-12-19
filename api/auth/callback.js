/* eToro sends the user back here after sign-in (the registered redirect URI). */
const sso = require("../_sso");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!sso.ssoEnabled()) return res.status(404).json({ error: "eToro sign-in is not switched on" });
  try { await sso.finishLogin(req, res); } catch (e) { console.error("callback", e.message); res.statusCode = 302; res.setHeader("Location", "/?signin=failed"); res.end(); }
};
