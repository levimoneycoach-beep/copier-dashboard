/* Copy Dashboard data layer.
   Every page gets its data through CD.load(). There are two sources:
   - "sample": the made-up data in SAMPLE below. Used until real eToro API access is set up.
   - "etoro":  real data from eToro's Public API (https://public-api.etoro.com), fetched by this
               site's own server functions in /api. The API keys live only on the server
               (Vercel environment variables). The browser never sees a key and never calls eToro.
   The server picks the source (DATA_SOURCE env var); the browser asks /api/config which one is on.
   Both sources fill the same view model, so the pages never need to know where data came from.
   Field-by-field mapping to the eToro Public API: see api/_etoro.js and api-field-mapping.md. */

/* View model (filled by CD.load):
   INV[username]  = { c: colour, style, risk, copiers, chg, yr, img, profile }
   INS[symbol]    = { n: name, p: current price, c: colour, id: eToro instrumentID, img, type: asset type, sec: sector }
   POS[]          = [symbol, username, opened, units, openRate, positionID, mirrorID, leverage, isBuy]
   COPIES[]       = [username, invested, current value, copy stop-loss %, open positions, dividends, mirrorID, stop-loss amount, open amount $, open P&L $]
   FEED[]         = [username, "bought"|"sold", symbol, tag, size, time, day]
   CLOSED         = { tp: [count, $], sl: [count, $], other: [count, $] }
   HIST           = [[date YYYY-MM-DD, investor, "open"|"close", symbol, units, price, amount $, P&L $ or null, reason]]
   DIVS[symbol]   = [[ex-dividend date, pay date, cash per share $]]: the past 12 months plus any announced
   DIVON          = true when dividend data is available (sample data, or a Massive key on the server)
   A value the API cannot give is null, and the pages show "n/a" for it. */
var FEES = null, INV = {}, INS = {}, POS = [], COPIES = [], FEED = [], CLOSED = { tp: [0, 0], sl: [0, 0], other: [0, 0] }, HIST = [], DIVS = {}, DIVON = false;

var CD = { source: "sample", error: null };

/* Links that open eToro. Copy Dashboard is read-only: any change (closing a position, moving a
   copied position into your own portfolio, stopping a copy) is done by the user on eToro. */
CD.ETORO = "https://www.etoro.com";
CD.links = {
  profile: function (username) { return CD.ETORO + "/people/" + encodeURIComponent(String(username).toLowerCase()); },
  market: function (symbol) { return CD.ETORO + "/markets/" + encodeURIComponent(String(symbol).toLowerCase()); },
  portfolio: function () { return CD.ETORO + "/portfolio"; },
  // One copy position in the eToro portfolio, and one asset inside it (addresses as eToro shows them).
  copy: function (username) { return CD.ETORO + "/portfolio/breakdown/" + encodeURIComponent(String(username)); },
  copyAsset: function (username, symbol) { return CD.links.copy(username) + "/" + encodeURIComponent(String(symbol)); }
};

/* ---- Sample adapter: made-up data only ---- */
var SAMPLE = (function () {
  var INV = {
  "QuietCompounder": { c: "#2f6fde", style: "Long-term US stocks", risk: 4, copiers: 1284, chg: 36, yr: 21.3, img: "", profile: "" },
  "Mara.Lund": { c: "#d9822b", style: "Growth stocks", risk: 5, copiers: 842, chg: -12, yr: 14.9, img: "", profile: "" },
  "NorthRidgeCap": { c: "#7c4dcc", style: "Mixed stocks and ETFs", risk: 5, copiers: 2031, chg: 8, yr: 17.6, img: "", profile: "" },
  "AtlasYield": { c: "#0f9d8a", style: "Dividends and crypto", risk: 3, copiers: 517, chg: 0, yr: 10.2, img: "", profile: "" }
};
  var INS = {
  NVDA: { n: "Nvidia", p: 148.90, c: "#3f8f1f" },
  MSFT: { n: "Microsoft", p: 431.20, c: "#2b7bb9" },
  AAPL: { n: "Apple", p: 236.75, c: "#5b5f66" },
  AMZN: { n: "Amazon", p: 214.10, c: "#c97a12" },
  GOOGL: { n: "Alphabet", p: 181.90, c: "#3a6fd8" },
  TSLA: { n: "Tesla", p: 301.45, c: "#c0392b" },
  JPM: { n: "JPMorgan Chase", p: 229.40, c: "#6b4f2a" },
  BTC: { n: "Bitcoin", p: 96150, c: "#e08a00" }
};
/* [ticker, investor, opened, units, open price] */
  var POS = [
  ["NVDA", "QuietCompounder", "12 Mar 2026", 6.20, 104.80], ["NVDA", "QuietCompounder", "18 Dec 2026", 2.00, 148.10],
  ["NVDA", "Mara.Lund", "02 Jul 2026", 4.12, 131.80], ["NVDA", "NorthRidgeCap", "21 Sep 2026", 6.10, 156.40],
  ["MSFT", "QuietCompounder", "09 Jan 2026", 2.40, 388.20], ["MSFT", "NorthRidgeCap", "18 Dec 2026", 1.50, 430.90],
  ["MSFT", "NorthRidgeCap", "14 May 2026", 0.90, 401.70], ["MSFT", "Mara.Lund", "30 Oct 2026", 1.30, 438.60],
  ["AAPL", "QuietCompounder", "04 Feb 2026", 5.60, 198.30], ["AAPL", "AtlasYield", "11 Aug 2026", 4.20, 228.90],
  ["AMZN", "Mara.Lund", "17 Dec 2026", 4.80, 212.70], ["AMZN", "Mara.Lund", "22 Apr 2026", 2.65, 176.40],
  ["AMZN", "NorthRidgeCap", "03 Jun 2026", 2.80, 189.90],
  ["GOOGL", "NorthRidgeCap", "15 Mar 2026", 5.10, 158.20], ["GOOGL", "Mara.Lund", "19 Nov 2026", 3.50, 186.40],
  ["TSLA", "Mara.Lund", "26 Aug 2026", 4.30, 338.90],
  ["JPM", "AtlasYield", "07 Oct 2026", 5.10, 236.80],
  ["BTC", "AtlasYield", "14 Dec 2026", 0.0121, 88400]
];
  var COPIES = [
  ["QuietCompounder", 8000, 9310.40, 40, 18, 71.20],
  ["Mara.Lund", 7000, 7826.00, 35, 22, 54.90],
  ["NorthRidgeCap", 6000, 6906.00, 25, 21, 38.10],
  ["AtlasYield", 4000, 4370.20, 30, 12, 22.20]
];
/* [investor, action, ticker, tag, size, time, day] */
  var FEED = [
  ["QuietCompounder", "bought", "NVDA", "", "2.1% of the copy position", "10:42", "Today"],
  ["Mara.Lund", "sold", "TSLA", "Take profit", "1.4% of the copy position", "09:15", "Today"],
  ["NorthRidgeCap", "bought", "MSFT", "", "3.0% of the copy position", "09:02", "Today"],
  ["AtlasYield", "sold", "JPM", "Stop loss", "1.8% of the copy position", "16:20", "Yesterday"],
  ["QuietCompounder", "sold", "AAPL", "Take profit", "2.5% of the copy position", "15:47", "Yesterday"],
  ["Mara.Lund", "bought", "AMZN", "", "2.2% of the copy position", "11:05", "Yesterday"],
  ["NorthRidgeCap", "sold", "GOOGL", "", "1.2% of the copy position", "17:31", "Mon 14 Dec"],
  ["AtlasYield", "bought", "BTC", "", "4.0% of the copy position", "10:12", "Mon 14 Dec"]
];
/* closed trades this month: [count, profit or loss in $] */
  var CLOSED = { tp: [7, 642.30], sl: [3, -218.70], other: [12, 156.20] };
  /* sample instrument IDs, position IDs and mirror IDs are made up too */
  var ids = { NVDA: 1137, MSFT: 1004, AAPL: 1001, AMZN: 1005, GOOGL: 1002, TSLA: 1111, JPM: 1009, BTC: 100000 };
  var meta = { NVDA: ["Stocks", "Technology"], MSFT: ["Stocks", "Technology"], AAPL: ["Stocks", "Technology"], AMZN: ["Stocks", "Consumer"], GOOGL: ["Stocks", "Communication"], TSLA: ["Stocks", "Consumer"], JPM: ["Stocks", "Financials"], BTC: ["Crypto", "Crypto"] };
  /* The instruments are real, so they use eToro's real logos. The investors are made up, so they keep letter squares. */
  Object.keys(INS).forEach(function (t) { INS[t].id = ids[t]; INS[t].img = "https://etoro-cdn.etorostatic.com/market-avatars/" + t.toLowerCase() + "/150x150.png"; INS[t].type = meta[t][0]; INS[t].sec = meta[t][1]; });
  var mirror = {}; COPIES.forEach(function (c, i) { c[6] = 900001 + i; c[7] = c[1] * (1 - c[3] / 100); mirror[c[0]] = c[6]; });
  POS.forEach(function (r, i) { r[5] = 3100000001 + i; r[6] = mirror[r[1]]; r[7] = (r[0] === "TSLA" || i === 3) ? 2 : 1; r[8] = true; });
  /* Sample trade history: every open position's opening trade, plus made-up closed trades.
     This month's closes add up to the CLOSED totals above, so the pages agree with each other. */
  var MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  var HIST = [], seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  POS.forEach(function (r) { var d = r[2].split(" "); HIST.push([d[2] + "-" + MON[d[1]] + "-" + d[0], r[1], "open", r[0], r[3], r[4], r[3] * r[4], null, ""]); });
  var tick = Object.keys(INS), who = COPIES.map(function (c) { return c[0]; });
  var addClose = function (day, reason, pnl) {
    var t = tick[Math.floor(rnd() * tick.length)], amt = 150 + Math.round(rnd() * 550), px = INS[t].p * (0.9 + rnd() * 0.2), u = amt / px;
    HIST.push([day, who[Math.floor(rnd() * who.length)], "close", t, u, px, amt + pnl, pnl, reason]);
  };
  [["tp", "Take profit"], ["sl", "Stop loss"], ["other", ""]].forEach(function (k) {
    var n = CLOSED[k[0]][0], tot = CLOSED[k[0]][1], w = [], ws = 0, i, sum;
    for (i = 0; i < n; i++) { w.push(0.5 + rnd()); ws += w[i]; }
    for (i = 0, sum = 0; i < n; i++) {
      var pnl = tot * w[i] / ws;
      if (k[0] === "other") pnl = i % 3 === 1 ? -Math.abs(pnl) * 0.6 : Math.abs(pnl) * 1.3;
      pnl = i === n - 1 ? tot - sum : Math.round(pnl * 100) / 100; sum += pnl;
      addClose("2026-12-" + ("0" + (1 + Math.floor(rnd() * 18))).slice(-2), k[1], Math.round(pnl * 100) / 100);
    }
  });
  for (var j = 0; j < 14; j++) addClose("2026-" + (rnd() < 0.5 ? "10" : "11") + "-" + ("0" + (1 + Math.floor(rnd() * 28))).slice(-2), rnd() < 0.3 ? "Take profit" : rnd() < 0.2 ? "Stop loss" : "", Math.round((rnd() - 0.4) * 30000) / 100);
  /* Sample dividends per share (made up), paid on the same months every year: the past 12 months are
     built from today's date, so the Projected income section always has a year of history to project. */
  var DIVS = {}, payPlan = { AAPL: [0.26, [2, 5, 8, 11]], MSFT: [0.91, [3, 6, 9, 12]], NVDA: [0.01, [1, 4, 7, 10]], GOOGL: [0.21, [3, 6, 9, 12]], JPM: [1.50, [1, 4, 7, 10]] };
  var today = new Date(), iso = function (d) { return d.toISOString().slice(0, 10); };
  Object.keys(payPlan).forEach(function (t) {
    DIVS[t] = [];
    for (var k = 12; k >= 0; k--) {
      var pay = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - k, 12));
      if (payPlan[t][1].indexOf(pay.getUTCMonth() + 1) < 0 || pay > today) continue;
      DIVS[t].push([iso(new Date(pay.getTime() - 14 * 864e5)), iso(pay), payPlan[t][0]]);
    }
  });
  return { INV: INV, INS: INS, POS: POS, COPIES: COPIES, FEED: FEED, CLOSED: CLOSED, HIST: HIST, DIVS: DIVS, DIVON: true };
})();

/* Everything that reaches the pages passes these checks first, so a strange value from any
   source can't turn into markup, a style or a link: symbols and usernames must look like
   symbols and usernames, colours must be hex, pictures must be https, numbers must be numbers. */
var SYM = /^[A-Za-z0-9.\-]{1,20}$/, USER = /^[A-Za-z0-9._\-]{1,40}$/, HEX = /^#[0-9a-fA-F]{3,8}$/;
function cdNum(v) { return typeof v === "number" && isFinite(v) ? v : null; }
function cdImg(u) { return typeof u === "string" && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : ""; }
function cdText(s, max) { return typeof s === "string" ? s.slice(0, max || 200) : ""; }
function cdClean(d) {
  var out = { INV: {}, INS: {}, POS: [], COPIES: [], FEED: [], CLOSED: { tp: [0, 0], sl: [0, 0], other: [0, 0] }, HIST: [], DIVS: {}, DIVON: d.DIVON === true, ACCT: null };
  if (d.ACCT && typeof d.ACCT === "object") out.ACCT = { ownAmt: cdNum(d.ACCT.ownAmt), ownPnl: cdNum(d.ACCT.ownPnl), own: cdNum(d.ACCT.own), cash: cdNum(d.ACCT.cash), closedNet: cdNum(d.ACCT.closedNet), totalInvested: cdNum(d.ACCT.totalInvested) };
  Object.keys(d.INS || {}).forEach(function (t) {
    var x = d.INS[t]; if (!SYM.test(t)) return;
    out.INS[t] = { n: cdText(x.n, 80) || t, p: cdNum(x.p), c: HEX.test(x.c) ? x.c : "#5b5f66", id: cdNum(x.id), img: cdImg(x.img), type: cdText(x.type, 30) || null, sec: cdText(x.sec, 40) || null };
  });
  Object.keys(d.INV || {}).forEach(function (n) {
    var x = d.INV[n]; if (!USER.test(n)) return;
    out.INV[n] = { c: HEX.test(x.c) ? x.c : "#5b5f66", kind: x.kind === "smart" ? "smart" : "copy", style: cdText(x.style, 120), risk: cdNum(x.risk), copiers: cdNum(x.copiers), chg: cdNum(x.chg), yr: cdNum(x.yr), img: cdImg(x.img), profile: "" };
  });
  (d.COPIES || []).forEach(function (c) {
    if (out.INV[c[0]] && cdNum(c[1]) !== null && cdNum(c[2]) !== null)
      out.COPIES.push([c[0], c[1], c[2], cdNum(c[3]), cdNum(c[4]), cdNum(c[5]), cdNum(c[6]), cdNum(c[7]), cdNum(c[8]), cdNum(c[9]), cdNum(c[10]), cdNum(c[11]), cdNum(c[12])]);
  });
  (d.POS || []).forEach(function (r) {
    if (out.INS[r[0]] && out.INS[r[0]].p !== null && out.INV[r[1]] && cdNum(r[3]) !== null && cdNum(r[4]) !== null)
      out.POS.push([r[0], r[1], cdText(r[2], 20), r[3], r[4], cdNum(r[5]), cdNum(r[6]), cdNum(r[7]), typeof r[8] === "boolean" ? r[8] : null, cdNum(r[9]), cdNum(r[10]), cdNum(r[11])]);
  });
  (d.FEED || []).forEach(function (f) {
    if (out.INV[f[0]] && out.INS[f[2]] && (f[1] === "bought" || f[1] === "sold"))
      out.FEED.push([f[0], f[1], f[2], f[3] === "Take profit" || f[3] === "Stop loss" ? f[3] : "", cdText(f[4], 30), cdText(f[5], 10), cdText(f[6], 20), cdNum(f[7])]);
  });
  ["tp", "sl", "other"].forEach(function (k) { var x = (d.CLOSED || {})[k] || []; out.CLOSED[k] = [cdNum(x[0]) || 0, cdNum(x[1]) || 0]; });
  (d.HIST || []).forEach(function (h) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(h[0]) && (out.INV[h[1]] || (h[2] === "close" && h[1] === null)) && (h[2] === "open" || h[2] === "close") && out.INS[h[3]] && cdNum(h[4]) !== null && cdNum(h[5]) !== null && cdNum(h[6]) !== null)
      out.HIST.push([h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[2] === "close" ? cdNum(h[7]) : null, h[8] === "Take profit" || h[8] === "Stop loss" ? h[8] : ""]);
  });
  var DAY = /^\d{4}-\d{2}-\d{2}$/;
  Object.keys(d.DIVS || {}).forEach(function (t) {
    if (!out.INS[t] || !Array.isArray(d.DIVS[t])) return;
    out.DIVS[t] = d.DIVS[t].filter(function (x) { return x && DAY.test(x[0]) && DAY.test(x[1]) && cdNum(x[2]) !== null && x[2] > 0; })
      .map(function (x) { return [x[0], x[1], x[2]]; }).slice(0, 60);
  });
  return out;
}
var ACCT = null;
function cdApply(d) { var f = d && d.FEES; FEES = f && typeof f === "object" ? { openDiv: cdNum(f.openDiv) || 0, openChg: cdNum(f.openChg) || 0, closedDiv: cdNum(f.closedDiv) || 0, closedChg: cdNum(f.closedChg) || 0, closedN: cdNum(f.closedN) || 0 } : null; d = cdClean(d); ACCT = d.ACCT; INV = d.INV; INS = d.INS; POS = d.POS; COPIES = d.COPIES; FEED = d.FEED; CLOSED = d.CLOSED; HIST = d.HIST; DIVS = d.DIVS; DIVON = d.DIVON; }
function cdJson(url) {
  return fetch(url, { headers: { accept: "application/json" }, credentials: "same-origin" }).then(function (r) {
    if (!r.ok) throw new Error("The server answered " + r.status + " for " + url);
    return r.json();
  });
}

/* Loads the data for every page. In sample mode it never touches the network beyond /api/config,
   and if that check fails it stays on sample data. In eToro mode an error is shown, never sample data. */
CD.load = function () {
  return cdJson("/api/config").catch(function () { return { source: "sample" }; }).then(function (cfg) {
    if (cfg && cfg.source === "etoro") {
      CD.source = "etoro";
      return cdJson("/api/portfolio").then(cdApply);
    }
    CD.source = "sample";
    cdApply(SAMPLE);
  });
};
