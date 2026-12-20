/* Returns the signed-in account's copies from eToro's Public API, mapped to the view model.
   With eToro sign-in set up, it uses that user's own access token; otherwise the server's keys.
   ?account=real | demo | auto (default): auto shows the real account, or the demo account (virtual money)
   when the real one has no copy positions and the user granted demo access. */
const { enabled, buildViewModel, withToken } = require("./_etoro");
const sso = require("./_sso");
const crypto = require("crypto");
// Each answer is kept for 60 seconds per signed-in user and account (per server instance), so moving between
// pages doesn't ask eToro for everything again. The key is a hash of the token, never the token itself.
const MEMO = new Map();
async function view(token, account) {
  const k = crypto.createHash("sha256").update(token).digest("hex") + "|" + account, hit = MEMO.get(k);
  if (hit && Date.now() - hit.t < 60e3) return hit.v;
  const v = await withToken(token, buildViewModel, account);
  MEMO.set(k, { t: Date.now(), v });
  if (MEMO.size > 200) MEMO.delete(MEMO.keys().next().value);
  return v;
}
const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 60)) return;
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  // The terms must be accepted first (see api/terms/accept.js).
  if (!/(^|;\s*)cd_terms=v1(;|$)/.test(req.headers.cookie || "")) return res.status(403).json({ error: "Accept the terms first", terms: true });
  const want = ["real", "demo"].indexOf((req.query || {}).account) >= 0 ? req.query.account : "auto";
  try {
    if (sso.ssoEnabled()) {
      const token = await sso.accessToken(req, res);
      if (!token) return res.status(401).json({ error: "Sign in with eToro to see your copy positions" });
      if (want !== "auto") return res.status(200).json(await view(token, want));
      let real = null;
      try { real = await view(token, "real"); } catch (e) { console.error("portfolio real", e.status || "", e.message); }
      if (real && real.COPIES.length) return res.status(200).json(real);
      try { const demo = await view(token, "demo"); if (demo.COPIES.length || !real) return res.status(200).json(demo); } catch (e) { console.error("portfolio demo", e.status || "", e.message); }
      if (real) return res.status(200).json(real);
      throw new Error("Neither account could be read");
    }
    if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
    res.status(200).json(await buildViewModel());
  } catch (e) {
    console.error("portfolio", e.status || "", e.message);
    res.status(502).json({ error: "eToro data could not be loaded" });
  }
};
