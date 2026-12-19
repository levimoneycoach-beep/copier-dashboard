/* Records that the visitor accepted the terms: sets a cookie in this browser for a year.
   One of the app's two POST routes (the other change of state is signing out). Nothing else is written. */
const VERSION = "v1";
module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Only POST is allowed" }); }
  const origin = req.headers.origin, host = req.headers.host;
  if (origin && host && origin !== "https://" + host && origin !== "http://" + host) return res.status(403).json({ error: "Cross-site request refused" });
  res.setHeader("Set-Cookie", "cd_terms=" + VERSION + "; Path=/; Max-Age=31536000; SameSite=Lax" + (host && !/^localhost|^127\./.test(host) ? "; Secure" : ""));
  res.status(200).json({ accepted: VERSION });
};
module.exports.VERSION = VERSION;
