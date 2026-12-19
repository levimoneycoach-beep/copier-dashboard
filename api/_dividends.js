/* ---- Dividends (Projected income) ----
   eToro's Public API has no dividend data, so dividends per share come from Massive (formerly Polygon),
   free Stocks Basic plan, US-listed stocks and ETFs only. Off unless MASSIVE_API_KEY (or a variable named Massive) is set. One call
   covers up to 100 tickers, and results are kept for 12 hours, to stay inside the free plan's 5 calls a minute.
   GET /stocks/v1/dividends?ticker.any_of=..&ex_dividend_date.gte=..: results[] (ticker, ex_dividend_date, pay_date, cash_amount, currency) */
const MASSIVE_BASE = process.env.MASSIVE_API_BASE || "https://api.polygon.io";
let divCache = { key: "", at: 0, data: null };
async function getDividends(symbols) {
  const key = process.env.MASSIVE_API_KEY || process.env.Massive;
  const us = [...new Set(symbols)].filter((s) => /^[A-Z]{1,5}(\.[A-Z])?$/.test(s)).sort();
  if (!key || !us.length) return null;
  const cacheKey = us.join(",");
  if (divCache.key === cacheKey && Date.now() - divCache.at < 12 * 3600e3) return divCache.data;
  const since = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10), out = {};
  for (let i = 0; i < us.length; i += 100) {
    const url = new URL(MASSIVE_BASE + "/stocks/v1/dividends");
    url.searchParams.set("ticker.any_of", us.slice(i, i + 100).join(","));
    url.searchParams.set("ex_dividend_date.gte", since);
    url.searchParams.set("limit", "5000");
    url.searchParams.set("apiKey", key);
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error("Dividend data answered " + res.status);
    ((await res.json()).results || []).forEach((r) => {
      if (r.currency && r.currency !== "USD") return;
      if (!r.pay_date || !r.ex_dividend_date || typeof r.cash_amount !== "number") return;
      (out[r.ticker] = out[r.ticker] || []).push([r.ex_dividend_date, r.pay_date, r.cash_amount]);
    });
  }
  divCache = { key: cacheKey, at: Date.now(), data: out };
  return out;
}

module.exports = { getDividends };
