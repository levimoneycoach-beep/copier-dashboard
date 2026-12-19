/* Tells the browser which data source is on. Never returns keys or any other setting.
   With eToro sign-in set up, real data is shown only to a signed-in user, and only their own. */
const { enabled } = require("./_etoro");
const sso = require("./_sso");
module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (sso.ssoEnabled()) {
    const signedIn = !!sso.readSession(req);
    return res.status(200).json({ source: signedIn ? "etoro" : "sample", sso: true, signedIn });
  }
  res.status(200).json({ source: enabled() ? "etoro" : "sample" });
};
