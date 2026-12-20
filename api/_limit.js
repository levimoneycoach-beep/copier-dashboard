/* A small per-visitor limit on the data routes (per server instance): at most 120 requests a minute
   from one address, so a script can't use the app to hammer eToro. Real users stay far below it. */
const HITS = new Map();
module.exports = function limited(req, res, max) {
  const ip = String(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "").split(",")[0].trim() || "unknown";
  const now = Date.now(), h = HITS.get(ip) || { t: now, n: 0 };
  if (now - h.t > 60e3) { h.t = now; h.n = 0; }
  h.n++; HITS.set(ip, h);
  if (HITS.size > 5000) HITS.delete(HITS.keys().next().value);
  if (h.n > (max || 120)) { res.setHeader("Retry-After", "60"); res.status(429).json({ error: "Too many requests, try again in a minute" }); return true; }
  return false;
};
