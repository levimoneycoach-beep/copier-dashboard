/* Signs out: revokes the eToro refresh token and clears the session cookie.
   Only a POST from this site's own pages signs out, so another site cannot sign a user out with a link. */
const sso = require("../_sso");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const host = String(req.headers.host || ""), origin = String(req.headers.origin || ""), site = String(req.headers["sec-fetch-site"] || "");
  const sameSite = origin ? origin === "https://" + host : site === "same-origin";
  if (req.method !== "POST" || !sameSite || !sso.ssoEnabled()) { res.statusCode = 303; res.setHeader("Location", "/"); return res.end(); }
  await sso.logout(req, res);
};
