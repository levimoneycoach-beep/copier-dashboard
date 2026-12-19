/* Tells the browser which data source is on. Never returns keys or any other setting. */
const { enabled } = require("./_etoro");
module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ source: enabled() ? "etoro" : "sample" });
};
