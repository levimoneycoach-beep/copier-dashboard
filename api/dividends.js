/* GET /api/dividends: live dividends per share for the sample data's real US tickers, so Projected income
   shows real dividend amounts while the holdings are still sample data. Read-only, fixed list of tickers,
   no input from the browser. The key stays on the server. */
const { getDividends } = require("./_dividends");
const SAMPLE_TICKERS = ["AAPL", "AMZN", "GOOGL", "JPM", "MSFT", "NVDA", "TSLA"];

const limited = require("./_limit");
module.exports = async (req, res) => {
  if (limited(req, res, 60)) return;
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Read-only" });
  try {
    const d = await getDividends(SAMPLE_TICKERS);
    if (!d) return res.status(404).json({ error: "Dividend data is not connected" });
    res.status(200).json({ DIVS: d });
  } catch (e) {
    console.error("dividends:", e.message);
    res.status(502).json({ error: "Dividend data could not be read" });
  }
};
