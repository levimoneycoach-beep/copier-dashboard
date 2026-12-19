/* eToro Public API client and mapping to Copy Dashboard's view model.
   Runs only on the server (Vercel functions). Keys come from environment variables and are
   never sent to the browser. Docs: https://api-portal.etoro.com
   Every call is a GET (read-only). This app never calls eToro's write endpoints
   (close position, start or stop a copy, detach). */
const crypto = require("crypto");

const BASE = "https://public-api.etoro.com";
const RANK_CACHE = new Map();
const sleep = (ms) => new Promise((ok) => setTimeout(ok, Math.min(ms, 8000)));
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
    const ra = Number(res.headers.get("retry-after"));
    if (ra > 0) err.retryAfter = ra * 1000;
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
const pickAny = (o, keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };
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
  const heldIds = [...new Set(mirrors.flatMap((m) => (m.positions || []).map((p) => pick(p, "instrumentID", "instrumentId"))))];
  // Closed trades of the last year (eToro keeps up to a year here), for the History page and Closed this month.
  let trades = [];
  try {
    const yearAgo = new Date(Date.now() - 364 * 864e5).toISOString().slice(0, 10);
    const h = await getTradeHistory(yearAgo);
    trades = Array.isArray(h) ? h : h.trades || h.items || h.data || h.closedPositions || [];
    console.log("trade history: " + trades.length + " closed trades (answer keys: " + (Array.isArray(h) ? "array" : Object.keys(h).join(",")) + "; trade keys: " + Object.keys(trades[0] || {}).join(",") + ")");
  } catch (e) { console.error("trade history", e.status || "", e.message); }
  const mirrorUser = {}; mirrors.forEach((m) => { mirrorUser[m.mirrorID] = m.parentUsername; });
  // Closed trades carry no mirrorID; a copied trade has a parentPositionId (the investor's own position).
  // Match it to a copy through any open copied position with the same parent position.
  const parentUser = {};
  mirrors.forEach((m) => (m.positions || []).forEach((p) => { const pp = pickAny(p, ["parentPositionID", "parentPositionId"]); if (pp) parentUser[pp] = m.parentUsername; }));
  const tradeParent = (t) => Number(pickAny(t, ["parentPositionId", "parentPositionID"]) || 0);
  const tradeUser = (t) => mirrorUser[pickAny(t, ["mirrorID", "mirrorId", "MirrorID"])] || parentUser[tradeParent(t)] || null;
  const isCopied = (t) => !!tradeUser(t) || tradeParent(t) > 0;
  const tradeInst = (t) => pickAny(t, ["instrumentID", "instrumentId", "InstrumentID"]);
  const closedIds = [...new Set(trades.filter(isCopied).map(tradeInst).filter((x) => x !== undefined))];
  const instIds = heldIds.concat(closedIds.filter((x) => heldIds.indexOf(x) < 0));
  const [instData, rateData, typeData, indData] = instIds.length
    ? await Promise.all([getInstruments(instIds), getRates(heldIds), getInstrumentTypes().catch((e) => { console.error("instrument types", e.status || "", e.message); return {}; }), getIndustries().catch((e) => { console.error("stocks industries", e.status || "", e.message); return {}; })])
    : [{ instrumentDisplayDatas: [] }, { rates: [] }, {}, {}];
  const typeName = {}, industryName = {};
  (typeData.instrumentTypes || []).forEach((t) => { typeName[t.instrumentTypeID] = t.instrumentTypeDescription; });
  const indList = indData.stocksIndustries || indData.industries || indData.items || (Array.isArray(indData) ? indData : []);
  indList.forEach((x) => { const id = pickAny(x, ["industryID", "industryId", "stocksIndustryID", "stocksIndustryId", "id"]); const nm = pickAny(x, ["industryName", "name", "description", "industryDescription"]); if (id !== undefined && nm) industryName[id] = nm; });
  const stockIndId = (d) => pickAny(d, ["stocksIndustryId", "stocksIndustryID", "industryId", "industryID", "stockIndustryId", "stockIndustryID"]);
  const symById = {}, INS = {};
  (instData.instrumentDisplayDatas || []).forEach((d) => {
    const img = (d.images || [])[0] || {};
    symById[d.instrumentID] = d.symbolFull;
    INS[d.symbolFull] = { n: d.instrumentDisplayName, p: null, c: img.backgroundColor || colour(d.symbolFull), id: d.instrumentID, img: img.uri || "", type: ASSET_TYPES[d.instrumentTypeID] || typeName[d.instrumentTypeID] || "Other",
      // Stocks get their eToro industry; everything else (ETFs, crypto, commodities, currencies) is labelled by its type.
      sec: d.instrumentTypeID === 5 ? (industryName[stockIndId(d)] || "Other") : (ASSET_TYPES[d.instrumentTypeID] || typeName[d.instrumentTypeID] || "Other") };
  });
  { // Diagnostics (field names and counts only, no account data): why stocks may lack a sector.
    const st = (instData.instrumentDisplayDatas || []).filter((d) => d.instrumentTypeID === 5);
    const withId = st.filter((d) => stockIndId(d) !== undefined), named = st.filter((d) => industryName[stockIndId(d)]);
    console.log("sectors: industries listed " + Object.keys(industryName).length + " (list keys: " + Object.keys(indData).join(",") + "; item keys: " + Object.keys(indList[0] || {}).join(",") + "); stocks " + st.length + ", with an industry id " + withId.length + ", named " + named.length + "; stock record keys: " + Object.keys(st[0] || {}).join(","));
  }
  (rateData.rates || []).forEach((r) => { const s = symById[r.instrumentID]; if (s) INS[s].p = r.lastExecution || r.bid; });

  // Investors you copy
  const names = mirrors.map((m) => m.parentUsername).filter(Boolean);
  const people = names.length ? await getPeople(names) : { users: [] };
  // Rankings one investor at a time, with one retry after a short wait when eToro answers 429 (too many requests).
  // Rankings are public figures, so a good answer is kept for 6 hours (per server instance) and reused.
  const ranks = [];
  for (const n of names) {
    const hit = RANK_CACHE.get(n.toLowerCase());
    if (hit && Date.now() - hit.t < 6 * 3600e3) { ranks.push(hit.v); continue; }
    let rk = {};
    for (let tries = 0; tries < 3; tries++) {
      try { const r = await getRanking(n); rk = r.data || r || {}; RANK_CACHE.set(n.toLowerCase(), { t: Date.now(), v: rk }); break; }
      catch (e) { if (e.status === 429 && tries < 2) { await sleep(e.retryAfter || (tries + 1) * 1500); continue; } console.error("ranking", e.status || "", e.message.replace(/portfolios\/[^/]+/, "portfolios/{investor}")); break; }
    }
    ranks.push(rk);
    await sleep(250);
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
        typeof p.leverage === "number" ? p.leverage : null, typeof p.isBuy === "boolean" ? p.isBuy : null,
        // r[9..11] for the rebuilt value history: amount in USD, open rate in the instrument's own currency, opened (ms)
        p.amount || 0, p.openRate || null, new Date(p.openDateTime).getTime() || null]);
    });
    const invested = m.initialInvestment + (m.depositSummary || 0) - (m.withdrawalSummary || 0);
    // c[8], c[9]: the same figures eToro's portfolio shows for open positions: amount invested and unrealised P&L (USD).
    COPIES.push([m.parentUsername, invested, (m.availableAmount || 0) + open, m.stopLossPercentage, (m.positions || []).length, Math.round(div * 100) / 100, m.mirrorID, m.stopLossAmount,
      Math.round(openAmt * 100) / 100, Math.round(openPnl * 100) / 100]);
  });
  // The whole account, from the same answer: positions you opened yourself (not in a copy) and cash.
  const own = cp.positions || [];
  let ownAmt = 0, ownPnl = 0;
  own.forEach((p) => { ownAmt += p.amount || 0; ownPnl += (p.unrealizedPnL && p.unrealizedPnL.pnL) || 0; });
  const ACCT = { ownAmt: Math.round(ownAmt * 100) / 100, ownPnl: Math.round(ownPnl * 100) / 100, own: own.length,
    cash: typeof cp.credit === "number" ? Math.round(cp.credit * 100) / 100 : null };
  { // Diagnostics (field names and counts only): where dividends show up.
    const all = mirrors.flatMap((m) => m.positions || []).concat(own);
    const fees = all.filter((p) => typeof p.totalFees === "number"), neg = fees.filter((p) => p.totalFees < 0);
    const feeKeys = [...new Set(all.flatMap((p) => Object.keys(p).filter((k) => /fee|div|tax|interest/i.test(k))))];
    console.log("dividends: positions " + all.length + ", with totalFees " + fees.length + ", negative " + neg.length + ", positive " + fees.filter((p) => p.totalFees > 0).length + "; fee-like keys: " + feeKeys.join(",") + "; portfolio keys: " + Object.keys(cp).join(",") + "; position keys: " + Object.keys(all[0] || {}).join(","));
  }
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
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const ymd = (x) => { const d = new Date(x); return isNaN(d) ? "" : d.toISOString().slice(0, 10); };
  // History: positions opened (from the open positions) and closed (from trade history, only those that belong to a copy position).
  const HIST = [], anyMirror = trades.some((t) => pickAny(t, ["mirrorID", "mirrorId", "MirrorID"]) !== undefined);
  POS.forEach((r) => { if (r[11]) HIST.push([ymd(r[11]), r[1], "open", r[0], r[3], r[4], r[9], null, ""]); });
  trades.forEach((t) => {
    const user = tradeUser(t), sym = symById[tradeInst(t)];
    const closedAt = pickAny(t, ["closeTimestamp", "closeDateTime", "closeDate"]);
    const tp = t.takeProfitRate && (t.isBuy ? t.closeRate >= t.takeProfitRate : t.closeRate <= t.takeProfitRate);
    const sl = t.stopLossRate && (t.isBuy ? t.closeRate <= t.stopLossRate : t.closeRate >= t.stopLossRate);
    if ((anyMirror ? user : isCopied(t)) && new Date(closedAt) >= start) { const k = tp ? "tp" : sl ? "sl" : "other"; CLOSED[k][0]++; CLOSED[k][1] += t.netProfit || 0; }
    if (!isCopied(t) || !sym || !ymd(closedAt)) return;
    const units = pickAny(t, ["units", "Units"]) || 0, amt = pickAny(t, ["investment", "amount", "initialInvestment", "Amount"]) || 0;
    const ct = new Date(closedAt);
    if (user && ct.getTime() >= weekAgo) FEED.push([user, "sold", sym, tp ? "Take profit" : sl ? "Stop loss" : "", "closed the position", ct.toISOString().slice(11, 16), fmtDate(closedAt), ct.getTime()]);
    HIST.push([ymd(closedAt), user, "close", sym, units, t.closeRate || 0, amt, typeof t.netProfit === "number" ? Math.round(t.netProfit * 100) / 100 : null, tp ? "Take profit" : sl ? "Stop loss" : ""]);
  });
  FEED.sort((a, b) => b[7] - a[7]);
  console.log("history rows: " + HIST.length + " (closed trades in copy positions: " + HIST.filter((h) => h[2] === "close").length + ")");

  // Projected income: dividends per share for held stocks and ETFs. Optional: the page loads without it.
  let DIVS = {}, DIVON = false;
  try {
    const held = POS.filter((p) => INS[p[0]] && (INS[p[0]].type === "Stocks" || INS[p[0]].type === "ETFs")).map((p) => p[0]);
    const d = await getDividends(held);
    if (d) { DIVS = d; DIVON = true; }
  } catch (e) { /* dividend data is optional */ }

  return { INV, INS, POS, COPIES, FEED, CLOSED, HIST, DIVS, DIVON, ACCT, ACCOUNT: acct() };
}

async function candles(id) {
  const [d, h] = await Promise.all([getCandles(id, "OneDay", 366), getCandles(id, "OneHour", 169)]);
  const closes = (r) => (((r.candles || [])[0] || {}).candles || []).map((c) => c.close);
  return { d: closes(d), h: closes(h) };
}

/* Daily closes with dates, for rebuilding past values: { id: [[yyyy-mm-dd, close], ...] }. One instrument at a time. */
async function priceHistory(ids) {
  const out = {};
  for (const id of ids) {
    for (let tries = 0; tries < 3; tries++) {
      try {
        const r = await getCandles(id, "OneDay", 366);
        out[id] = (((r.candles || [])[0] || {}).candles || []).map((c) => [String(c.fromDate).slice(0, 10), c.close]);
        break;
      } catch (e) { if (e.status === 429 && tries < 2) { await sleep(e.retryAfter || (tries + 1) * 1500); continue; } console.error("price history", e.status || "", e.message.replace(/instruments\/[^/]+/, "instruments/{id}")); break; }
    }
    await sleep(150);
  }
  return out;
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

module.exports = { enabled, buildViewModel, candles, priceHistory, snapshotRows, withToken };
