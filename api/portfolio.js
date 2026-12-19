/* Returns the signed-in account's copies from eToro's Public API, mapped to the view model. */
const { enabled, buildViewModel } = require("./_etoro");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Only GET is allowed" });
  if (!enabled()) return res.status(404).json({ error: "Real data is not switched on" });
  try {
    res.status(200).json(await buildViewModel());
  } catch (e) {
    console.error("portfolio", e.status || "", e.message);
    res.status(502).json({ error: "eToro data could not be loaded" });
  }
};
