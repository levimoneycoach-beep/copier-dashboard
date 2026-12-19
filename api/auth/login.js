/* Starts "Sign in with eToro". Off until the eToro client ID and secret are set. */
const sso = require("../_sso");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!sso.ssoEnabled()) return res.status(404).json({ error: "eToro sign-in is not switched on" });
  try { await sso.startLogin(req, res); } catch (e) { console.error("login", e.message); res.status(502).json({ error: "eToro sign-in could not start" }); }
};
