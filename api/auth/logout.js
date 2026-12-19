/* Signs out: revokes the eToro refresh token and clears the session cookie. */
const sso = require("../_sso");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!sso.ssoEnabled()) { res.statusCode = 302; res.setHeader("Location", "/"); return res.end(); }
  await sso.logout(req, res);
};
