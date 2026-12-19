/* eToro Public API client and mapping to Copy Dashboard's view model.
   Runs only on the server (Vercel functions). Keys come from environment variables and are
   never sent to the browser. Docs: https://api-portal.etoro.com
   Every call is a GET (read-only). This app never calls eToro's write endpoints
   (close position, start or stop a copy, detach). */
const crypto = require("crypto");

const BASE = "https://public-api.etoro.com";
// With eToro sign-in, each request runs with the signed-in user's access token (see _sso.js and withToken).
const { AsyncLocalStorage } = require("async_hooks");
const tokenStore = new AsyncLocalStorage();
const withToken = (token, fn, account) => tokenStore.run({ token, account: account === "demo" ? "demo" : "real" }, fn);
// Which eToro account is read: "real" (default) or "demo" (virtual money), chosen per request with withToken.
const acct = () => { const s = tokenStore.getStore(); return s && s.account === "demo" ? "demo" : "real"; };

/* Real data needs all four settings. PROTECTION_CONFIRMED=yes is a deliberate second switch:
   set it only after the site is behind a sign-in (Vercel Deployment Protection or company SSO),
   because /api/portfolio returns the account's real copies to whoever can open the site. */
function enabled() {
  return process.env.DATA_SOURCE === "etoro" && process.env.PROTECTION_CONFIRMED === "yes" &&
    !!process.env.ETORO_API_KEY && !!process.env.ETORO_USER_KEY;
}

async function get(path, query) {
  const url = new URL(BASE + path);
  Object.keys(query || {}).forEach((k) => { if (query[k] !== undefined && query[k] !== null && query[k] !== "") url.searchParams.set(k, query[k]); });
  const t = tokenStore.getStore();
  // A Bearer token and the key pair are never sent together: eToro rejects requests that carry both.
  const headers = t && t.token
    ? { "x-request-id": crypto.randomUUID(), authorization: "Bearer " + t.token, accept: "application/json" }
    : { "x-request-id": crypto.randomUUID(), "x-api-key": process.env.ETORO_API_KEY, "x-user-key": process.env.ETORO_USER_KEY, accept: "application/json" };
  const res = await fetch(url, { method: "GET", headers });
  if (!res.ok) {
    const err = new Error("eToro API answered " + res.status + " for " + path);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/* ---- Endpoints used (all GET) ---- */
// Account PnL and portfolio details: clientPortfolio.mirrors[] and their positions[]
const getPortfolio = () => get("/api/v1/trading/info/" + acct() + "/pnl");
// Asset type from instrumentTypeID, and sector from stocksIndustryId. Names come from eToro's own lookup
// endpoints; ASSET_TYPES is the fallback if the type list can't be read.
const ASSET_TYPES = { 1: "Currencies", 2: "Commodities", 4: "Indices", 5: "Stocks", 6: "ETFs", 10: "Crypto" };
// Instrument types: instrumentTypes[] (instrumentTypeID, instrumentTypeDescription)
const getInstrumentTypes = () => get("/api/v1/market-data/instrument-types");
// Stock industries: stocksIndustries[] (industryID, industryName)
const getIndustries = () => get("/api/v1/market-data/stocks-industries");
// Instrument display data: instrumentDisplayDatas[] (symbolFull, instrumentDisplayName, images[])
const getInstruments = (ids) => get("/api/v1/market-data/instruments", { instrumentIds: ids.join(",") });
// Live rates, at most 100 IDs a call: rates[] (instrumentID, bid, ask, lastExecution)
const getRates = (ids) => get("/api/v1/market-data/instruments/rates", { instrumentIds: ids.slice(0, 100).join(",") });
// People: users[] (username, avatars[].url, aboutMeShort, isPi)
const getPeople = (usernames) => get("/api/v1/user-info/people", { usernames: usernames.join(",") });
// Ranking row for one investor: data.copiers, data.riskScore, data.gain (fraction, period CurrYear)
const getRanking = (username) => get("/api/v2/portfolios/" + encodeURIComponent(username) + "/rankings", { period: "CurrYear" });
// Closed trades since minDate (under 1 year): netProfit, closeRate, closeTimestamp, takeProfitRate, stopLossRate, isBuy, instrumentId
const getTradeHistory = (minDate) => get(acct() === "demo" ? "/api/v1/trading/info/demo/trade/history" : "/api/v1/trading/info/trade/history", { minDate: minDate, pageSize: 500 });
// Candles: candles[0].candles[] (fromDate, close)
const getCandles = (id, interval, count) =>
  get("/api/v1/market-data/instruments/" + encodeURIComponent(id) + "/history/candles/asc/" + interval + "/" + count);

/* ---- Dividends (Projected income): see _dividends.js (Massive, formerly Polygon) ---- */
const { getDividends } = require("./_dividends");

/* ---- Mapping ---- */
const PALETTE = ["#2f6fde", "#d9822b", "#7c4dcc", "#0f9d8a", "#c0392b", "#3f8f1f", "#6b4f2a", "#e08a00"];
const colour = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const pick = (o, a, b) => (o[a] !== undefined ? o[a] : o[b]); // the docs show both positionID and positionId casing
// Dividends: eToro's totalFees on a position is "overnight fees and dividends charged/paid on the
// position in USD. Negative amount represents refund." A negative total is a net credit, which
// is how dividends show up, so the dividend figure is that credit (net of any overnight fees).
const credit = (p) => (typeof p.totalFees === "number" && p.totalFees < 0 ? -p.totalFees : 0);
const fmtDate = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }); };

async function buildViewModel() {
  const pnl = await getPortfolio();
  const cp = pnl.clientPortfolio || {};
  const mirrors = cp.mirrors || [];

  // Instruments held inside copies
  const instIds = [...new Set(mirrors.flatMap((m) => (m.positions || []).map((p) => pick(p, "instrumentID", "instrumentId"))))];
  const [instData, rateData, typeData, indData] = instIds.length
    ? await Promise.all([getInstruments(instIds), getRates(instIds), getInstrumentTypes().catch((e) => { console.error("instrument types", e.status || "", e.message); return {}; }), getIndustries().catch((e) => { console.error("stocks industries", e.status || "", e.message); return {}; })])
    : [{ instrumentDisplayDatas: [] }, { rates: [] }, {}, {}];
  const typeName = {}, industryName = {};
  (typeData.instrumentTypes || []).forEach((t) => { typeName[t.instrumentTypeID] = t.instrumentTypeDescription; });
  (indData.stocksIndustries || []).forEach((x) => { industryName[x.industryID] = x.industryName; });
  const symById = {}, INS = {};
  (instData.instrumentDisplayDatas || []).forEach((d) => {
    const img = (d.images || [])[0] || {};
    symById[d.instrumentID] = d.symbolFull;
    INS[d.symbolFull] = { n: d.instrumentDisplayName, p: null, c: img.backgroundColor || colour(d.symbolFull), id: d.instrumentID, img: img.uri || "", type: ASSET_TYPES[d.instrumentTypeID] || typeName[d.instrumentTypeID] || "Other",
      // Stocks get their eToro industry; everything else (ETFs, crypto, commodities, currencies) is labelled by its type.
      sec: d.instrumentTypeID === 5 ? (industryName[d.stocksIndustryId] || "Other") : (ASSET_TYPES[d.instrumentTypeID] || typeName[d.instrumentTypeID] || "Other") };
  });
  (rateData.rates || []).forEach((r) => { const s = symById[r.instrumentID]; if (s) INS[s].p = r.lastExecution || r.bid; });

  // Investors you copy
  const names = mirrors.map((m) => m.parentUsername).filter(Boolean);
  const people = names.length ? await getPeople(names) : { users: [] };
  // Rankings one investor at a time, with one retry after a short wait when eToro answers 429 (too many requests).
  const ranks = [];
  for (const n of names) {
    let rk = {};
    for (let tries = 0; tries < 2; tries++) {
      try { const r = await getRanking(n); rk = r.data || r || {}; break; }
      catch (e) { if (e.status === 429 && tries === 0) { await new Promise((ok) => setTimeout(ok, 1200)); continue; } console.error("ranking", e.status || "", e.message.replace(/portfolios\/[^/]+/, "portfolios/{investor}")); break; }
    }
    ranks.push(rk);
  }
  const INV = {}, kinds = [];
  names.forEach((n, i) => {
    const u = (people.users || []).find((x) => String(x.username).toLowerCase() === n.toLowerCase()) || {};
    const rk = ranks[i];
    // Smart Portfolios are held as mirrors too. eToro's API has no documented flag for them, so a copied
    // account that is not a Popular Investor (only PIs can be copied as people) or has a fund type counts as one.
    const kind = u.fundType || u.isPi === false ? "smart" : "copy";
    kinds.push(kind + " (isPi=" + u.isPi + ", fundType=" + (u.fundType || "none") + ", accountType=" + u.accountType + ")");
    INV[n] = {
      c: colour(n),
      kind,
      style: u.aboutMeShort || (kind === "smart" ? "Smart Portfolio" : ""),
      risk: rk.riskScore !== undefined ? rk.riskScore : null,
      copiers: rk.copiers !== undefined ? rk.copiers : null,
      chg: null, // weekly change in copiers: not in the Public API
      yr: rk.gain !== undefined ? rk.gain * 100 : null,
      img: ((u.avatars || []).slice().sort((a, b) => b.width - a.width)[0] || {}).url || "",
      profile: "https://www.etoro.com/people/" + encodeURIComponent(n.toLowerCase())
    };
  });
  console.log("mirror kinds:", kinds.join("; "));

  // Copies and their open positions
  /* Prices are in each instrument's own currency (London stocks in pence), so values are worked out from
     eToro's own USD figures instead: per position, USD open price = amount x leverage / units, and
     USD price now = (amount x leverage +/- unrealised P&L) / units, averaged per instrument. */
  const POS = [], COPIES = [], usd = {};
  mirrors.forEach((m) => {
    let open = 0, div = 0, openAmt = 0, openPnl = 0;
    (m.positions || []).forEach((p) => {
      div += credit(p);
      const sym = symById[pick(p, "instrumentID", "instrumentId")];
      const pnlNow = (p.unrealizedPnL && p.unrealizedPnL.pnL) || 0;
      open += (p.amount || 0) + pnlNow; openAmt += p.amount || 0; openPnl += pnlNow;
      const lev = typeof p.leverage === "number" && p.leverage > 0 ? p.leverage : 1, units = p.units || 0, cost = (p.amount || 0) * lev;
      const openUsd = units > 0 && cost > 0 ? cost / units : p.openRate;
      if (sym && units > 0 && cost > 0) { const u = usd[sym] || (usd[sym] = { now: 0, units: 0 }); u.now += cost + (p.isBuy === false ? -pnlNow : pnlNow); u.units += units; }
      if (sym) POS.push([sym, m.parentUsername, fmtDate(p.openDateTime), units, openUsd, pick(p, "positionID", "positionId"), m.mirrorID,
        typeof p.leverage === "number" ? p.leverage : null, typeof p.isBuy === "boolean" ? p.isBuy : null]);
    });
    const invested = m.initialInvestment + (m.depositSummary || 0) - (m.withdrawalSummary || 0);
    // c[8], c[9]: the same figures eToro's portfolio shows for open positions: amount invested and unrealised P&L (USD).
    COPIES.push([m.parentUsername, invested, (m.availableAmount || 0) + open, m.stopLossPercentage, (m.positions || []).length, Math.round(div * 100) / 100, m.mirrorID, m.stopLossAmount,
      Math.round(openAmt * 100) / 100, Math.round(openPnl * 100) / 100]);
  });
  Object.keys(usd).forEach((s) => { if (INS[s] && usd[s].units > 0) INS[s].p = usd[s].now / usd[s].units; });

  // Feed: copied buys opened in the last 7 days. Sells cannot be tied to a copy (no mirrorID in trade history).
  const weekAgo = Date.now() - 7 * 864e5, FEED = [];
  mirrors.forEach((m) => {
    const equity = COPIES.find((c) => c[6] === m.mirrorID)[2] || 1;
    (m.positions || []).forEach((p) => {
      const t = new Date(p.openDateTime), sym = symById[pick(p, "instrumentID", "instrumentId")];
      if (sym && t.getTime() >= weekAgo)
        FEED.push([m.parentUsername, "bought", sym, "", ((p.amount / equity) * 100).toFixed(1) + "% of the copy position", t.toISOString().slice(11, 16), fmtDate(p.openDateTime), t.getTime()]);
    });
  });
  FEED.sort((a, b) => b[7] - a[7]);

  // Closed trades this month. Close reason is not in the API, so take profit and stop loss
  // are inferred from the close rate reaching the set take-profit or stop-loss rate.
  const CLOSED = { tp: [0, 0], sl: [0, 0], other: [0, 0] };
  const start = new Date(); start.setUTCDate(1);
  try {
    const hist = await getTradeHistory(start.toISOString().slice(0, 10));
    (Array.isArray(hist) ? hist : hist.trades || hist.items || []).forEach((t) => {
      const tp = t.takeProfitRate && (t.isBuy ? t.closeRate >= t.takeProfitRate : t.closeRate <= t.takeProfitRate);
      const sl = t.stopLossRate && (t.isBuy ? t.closeRate <= t.stopLossRate : t.closeRate >= t.stopLossRate);
      const k = tp ? "tp" : sl ? "sl" : "other";
      CLOSED[k][0]++; CLOSED[k][1] += t.netProfit || 0;
    });
  } catch (e) { /* history is optional: the page still loads */ }

  // Projected income: dividends per share for held stocks and ETFs. Optional: the page loads without it.
  let DIVS = {}, DIVON = false;
  try {
    const held = POS.filter((p) => INS[p[0]] && (INS[p[0]].type === "Stocks" || INS[p[0]].type === "ETFs")).map((p) => p[0]);
    const d = await getDividends(held);
    if (d) { DIVS = d; DIVON = true; }
  } catch (e) { /* dividend data is optional */ }

  return { INV, INS, POS, COPIES, FEED, CLOSED, DIVS, DIVON, ACCOUNT: acct() };
}

async function candles(id) {
  const [d, h] = await Promise.all([getCandles(id, "OneDay", 366), getCandles(id, "OneHour", 169)]);
  const closes = (r) => (((r.candles || [])[0] || {}).candles || []).map((c) => c.close);
  return { d: closes(d), h: closes(h) };
}

/* Rows for the daily snapshot (api/snapshot.js): one per copy and one per open copied position. */
async function snapshotRows(date) {
  const cp = (await getPortfolio()).clientPortfolio || {};
  const mirrors = cp.mirrors || [];
  const copies = [], positions = [];
  mirrors.forEach((m) => {
    let open = 0, div = 0;
    (m.positions || []).forEach((p) => {
      const u = p.unrealizedPnL || {}, value = (p.amount || 0) + (u.pnL || 0);
      open += value; div += credit(p);
      positions.push({
        snapshot_date: date, position_id: pick(p, "positionID", "positionId"), mirror_id: m.mirrorID, parent_username: m.parentUsername,
        instrument_id: pick(p, "instrumentID", "instrumentId"), units: p.units, open_rate: p.openRate, close_rate: u.closeRate ?? null,
        amount: p.amount, value: value, pnl: u.pnL ?? null, total_fees: p.totalFees ?? null, open_date_time: p.openDateTime
      });
    });
    copies.push({
      snapshot_date: date, mirror_id: m.mirrorID, parent_username: m.parentUsername,
      invested: m.initialInvestment + (m.depositSummary || 0) - (m.withdrawalSummary || 0),
      available_amount: m.availableAmount, value: (m.availableAmount || 0) + open, dividends: div,
      stop_loss_amount: m.stopLossAmount, stop_loss_percentage: m.stopLossPercentage, positions: (m.positions || []).length
    });
  });
  return { copies, positions };
}

module.exports = { enabled, buildViewModel, candles, snapshotRows, withToken };
