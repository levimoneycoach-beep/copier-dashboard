/* Home additions and small tools, all read-only and descriptive:
   what each copy holds, how spread out your money is, distance to each copy stop-loss, changes since your
   last visit, the last 24 hours, month by month, charges, instrument search, FAQ search, CSV download and the terms screen.
   Uses the helpers in app.js (money, signed, pct, esc, avatar, person, ilink, slInfo) and SPREAD_COLOURS from safety.js. */

var CASH_COLOUR = "#c9ccd1";

/* Asset types in one fixed order (largest first, across all copies), so every copy's bar uses the same colours. */
function cdTypeOrder() {
  var tot = {};
  POS.forEach(function (r) { var I = INS[r[0]]; if (!I) return; var t = I.type || "Other"; tot[t] = (tot[t] || 0) + r[3] * I.p; });
  return Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; });
}
function cdTypeColour(order, t) { var i = order.indexOf(t); return SPREAD_COLOURS[(i < 0 ? order.length : i) % SPREAD_COLOURS.length]; }

/* One copy: value by asset type, and cash not yet invested (value minus open positions as eToro shows them). */
function cdCopyMix(c) {
  var types = {}, held = 0;
  POS.forEach(function (r) { if (r[1] !== c[0] || !INS[r[0]]) return; var t = INS[r[0]].type || "Other", v = r[3] * INS[r[0]].p; types[t] = (types[t] || 0) + v; held += v; });
  var cash = c[8] !== null && c[8] !== undefined ? Math.max(0, c[2] - c[8] - (c[9] || 0)) : Math.max(0, c[2] - held);
  return { types: types, cash: cash, held: held };
}

function cdMixBar(mix, order) {
  var tot = mix.held + mix.cash; if (!tot) return "";
  var parts = order.filter(function (t) { return mix.types[t] > 0; }).map(function (t) { return [t, mix.types[t], cdTypeColour(order, t)]; });
  if (mix.cash > 0) parts.push(["Cash", mix.cash, CASH_COLOUR]);
  return '<span class="mixbar">' + parts.map(function (p) { return '<i style="width:' + (p[1] / tot * 100).toFixed(2) + "%;background:" + p[2] + '" title="' + esc(p[0]) + " " + sharePct(p[1] / tot * 100) + '"></i>'; }).join("") + "</span>";
}
function cdMixKey(order) {
  return '<div class="legend mixkey">' + order.map(function (t) { return '<span><b style="background:' + cdTypeColour(order, t) + '"></b>' + esc(t) + "</span>"; }).join("") +
    '<span><b style="background:' + CASH_COLOUR + '"></b>Cash not invested yet</span></div>';
}

/* Your Pro Investors on Home: one row per copy with what it holds, its cash, dividends and charges. */
function cdHomeInvestors() {
  var order = cdTypeOrder(), anyDiv = COPIES.some(function (c) { return c[5] > 0; }), anyChg = COPIES.some(function (c) { return c[10] > 0; });
  var out = '<section class="sec"><div class="sechead"><h2>Your Pro Investors</h2><p>What each copy position holds. Click an investor to see it.</p></div>' + cdMixKey(order) +
    '<table class="hold invmix"><thead><tr><th>Investor</th><th class="hide-sm">Invested</th><th>Value</th><th class="hide-sm">Return</th><th class="hide-sm">Cash</th>' +
    (anyDiv ? '<th class="hide-sm">Dividends</th>' : "") + (anyChg ? '<th class="hide-sm">Charges</th>' : "") + "<th></th></tr></thead><tbody>";
  var cashTot = 0, chgTot = 0;
  COPIES.forEach(function (c) {
    var r = (c[2] - c[1]) / c[1] * 100, href = ilink(c[0]), mix = cdCopyMix(c);
    cashTot += mix.cash; chgTot += c[10] || 0;
    out += '<tr class="link" data-href="' + href + '"><td>' + person(c[0], cdMixBar(mix, order) + '<span class="nm only-sm">Cash ' + money(mix.cash) + "</span>") + '</td><td class="hide-sm">' + money(c[1], 0) + "</td><td>" + money(c[2]) +
      '<span class="pp only-sm ' + (r >= 0 ? "up" : "down") + '">' + pct(r) + ' return</span></td><td class="hide-sm">' + pill(r, pct(r)) + '</td><td class="hide-sm">' + money(mix.cash) + "</td>" +
      (anyDiv ? '<td class="hide-sm gold">' + money(c[5]) + "</td>" : "") + (anyChg ? '<td class="hide-sm">' + (c[10] > 0 ? "-" + money(c[10]) : money(0)) + "</td>" : "") +
      '<td class="go"><a href="' + href + '"><span class="hide-sm">View copy position </span>&rsaquo;</a></td></tr>';
  });
  out += "</tbody></table>";
  var notes = [money(cashTot) + " of your copied money is cash your investors have not invested yet."];
  if (!anyDiv) notes.push(CD.account === "demo" ? "eToro's data has no dividends for this demo account." : "No dividends paid on these positions yet.");
  if (anyChg) notes.push("Charges are overnight fees on open positions, as eToro reports them: " + money(chgTot) + " in all.");
  return out + '<p class="secnote">' + notes.join(" ") + "</p></section>";
}

/* How spread out your money is, in plain numbers. */
function cdSpreadLine(H, tot) {
  if (!tot || H.length < 2) return "";
  var n = Math.min(10, H.length), top = H.slice(0, n).reduce(function (s, x) { return s + x.val; }, 0), small = H.filter(function (x) { return x.val / tot < 0.005; }).length;
  return '<p class="spreadline">Your ' + (n === H.length ? n : n + " largest") + " holdings are <b>" + sharePct(top / tot * 100) + "</b> of the money in your open positions." +
    (small ? " " + small + " holding" + (small === 1 ? " is" : "s are") + " under 0.5% each." : "") + "</p>";
}

/* Hero bar: your copied money split by Pro Investor. */
function cdInvestorBar() {
  var tot = COPIES.reduce(function (s, c) { return s + Math.max(0, c[2]); }, 0); if (!tot) return "";
  var list = COPIES.slice().sort(function (a, b) { return b[2] - a[2]; });
  // One colour per investor, by size order, so no two investors share a colour (up to 12).
  var col = function (i) { return SPREAD_COLOURS[i % SPREAD_COLOURS.length]; };
  return '<div class="alloc">' + list.map(function (c, i) { return '<i style="width:' + (c[2] / tot * 100).toFixed(2) + "%;background:" + col(i) + '" title="' + esc(c[0]) + '"></i>'; }).join("") + "</div>" +
    '<div class="legend">' + list.map(function (c, i) { return '<span><b style="background:' + col(i) + '"></b>' + esc(c[0]) + " " + sharePct(c[2] / tot * 100) + "</span>"; }).join("") + "</div>";
}

/* Distance to each copy stop-loss, smallest first. */
function cdStopLossList() {
  var rows = COPIES.filter(function (c) { return c[2] > 0; }).map(function (c) { return [c, slInfo(c)]; }).filter(function (x) { return isFinite(x[1].pct); })
    .sort(function (a, b) { return a[1].pct - b[1].pct; });
  if (!rows.length) return "";
  return '<section class="sec"><div class="sechead"><h2>Distance to your copy stop-loss</h2><p>How far each copy position can fall before eToro closes it. Smallest distance first.</p></div><div class="sllist">' +
    rows.map(function (x) {
      var c = x[0], sl = x[1];
      return '<a class="slrow" href="' + ilink(c[0]) + '">' + avatar(c[0]) + '<span class="slname">' + esc(c[0]) + '</span><span class="slbar"><span class="slfill" style="width:' + Math.max(0, Math.min(100, sl.pct)).toFixed(1) + '%"></span></span>' +
        '<span class="sltext">can fall ' + money(Math.max(0, sl.room), 0) + " (" + Math.max(0, sl.pct).toFixed(1) + "%)</span></a>";
    }).join("") + "</div></section>";
}

/* Since your last visit: kept only in this browser. The baseline moves on once a visit is more than 30 minutes old. */
var CD_VISIT = null;
function cdVisit() {
  if (CD_VISIT) return CD_VISIT;
  var key = "cd_visit_" + (CD.source === "etoro" ? CD.account || "real" : "sample") + "_" + (typeof cdKind === "function" ? cdKind() : "all"), now = Date.now(), st = {};
  try { st = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch (e) { st = {}; }
  var val = COPIES.reduce(function (s, c) { return s + c[2]; }, 0), syms = holdings().map(function (x) { return x.t; });
  var cur = { t: now, val: Math.round(val * 100) / 100, syms: syms };
  if (!st.cur || now - st.cur.t > 30 * 60e3) { st.prev = st.cur || null; st.cur = cur; } else st.cur.val = cur.val;
  try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {}
  CD_VISIT = { prev: st.prev, now: cur };
  return CD_VISIT;
}
function cdWhen(t) { var d = new Date(t); return d.getDate() + " " + MON[d.getMonth()] + ", " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
function cdSinceLastVisit() {
  var v = cdVisit(), p = v.prev; if (!p || !p.t) return "";
  var dv = v.now.val - p.val, trades = FEED.filter(function (f) { return f[7] && f[7] > p.t; });
  var bought = trades.filter(function (f) { return f[1] === "bought"; }).length, sold = trades.length - bought;
  var before = {}; (p.syms || []).forEach(function (s) { before[s] = 1; });
  var now = {}; v.now.syms.forEach(function (s) { now[s] = 1; });
  var added = v.now.syms.filter(function (s) { return !before[s]; }), gone = (p.syms || []).filter(function (s) { return !now[s]; });
  var list = function (a) { return a.slice(0, 6).map(function (s) { return '<a href="/instrument?s=' + encodeURIComponent(s) + '">' + esc(s) + "</a>"; }).join(", ") + (a.length > 6 ? " and " + (a.length - 6) + " more" : ""); };
  return '<section class="sec visit"><div class="sechead"><h2>Since your last visit</h2><p>' + cdWhen(p.t) + "</p></div><ul>" +
    "<li class=\"visitpl\">Value of your copy positions " + pill(dv, signed(dv) + (p.val ? " (" + pct(dv / p.val * 100) + ")" : "")) + " <span class=\"muted\">" + money(p.val) + " then, " + money(v.now.val) + " now</span></li>" +
    "<li>Your investors made " + (trades.length ? bought + " buy" + (bought === 1 ? "" : "s") + (sold ? " and " + sold + " sell" + (sold === 1 ? "" : "s") : "") + ' <a href="/changes">See them</a>' : "no new trades") + "</li>" +
    (added.length ? "<li>New in your holdings: " + list(added) + "</li>" : "") + (gone.length ? "<li>No longer held: " + list(gone) + "</li>" : "") + "</ul></section>";
}

/* Changes in the last 24 hours, or the latest few when there were none. */
function cdRecent() {
  var since = Date.now() - 864e5, day = FEED.filter(function (f) { return f[7] && f[7] >= since; });
  var items = day.length ? day.slice(0, 6) : FEED.slice(0, 4);
  return '<section class="sec"><div class="sechead"><h2>' + (day.length ? "Latest moves: last 24 hours" : "Latest moves") + '</h2><p>' + (day.length ? day.length + " move" + (day.length === 1 ? "" : "s") + " · " : "None in the last 24 hours · ") + '<a href="/changes">See all latest moves</a></p></div>' +
    (items.length ? feedList(items, true) : '<p class="secnote">No buys or sells by your investors in the past week.</p>') + "</section>";
}

/* Month by month, from the trade history: positions opened that you still hold, trades closed and their net result. */
function cdMonthly() {
  var by = {}, keys = [], d = new Date();
  for (var i = 0; i < 6; i++) { var k = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2); keys.push(k); by[k] = { o: 0, c: 0, net: 0 }; d.setDate(1); d.setMonth(d.getMonth() - 1); }
  HIST.forEach(function (h) { var b = by[h[0].slice(0, 7)]; if (!b) return; if (h[2] === "open") b.o++; else { b.c++; b.net += h[7] || 0; } });
  return '<section class="sec"><div class="sechead"><h2>Month by month</h2><p>From your trade history in these copy positions</p></div><table class="monthly"><thead><tr><th>Month</th><th>Opened, still held</th><th>Closed</th><th>Net from closes</th></tr></thead><tbody>' +
    keys.map(function (k) { var b = by[k], p = k.split("-"); return "<tr><td>" + MON[+p[1] - 1] + " " + p[0] + "</td><td>" + b.o + "</td><td>" + b.c + '</td><td class="' + (b.net > 0 ? "up" : b.net < 0 ? "down" : "") + '">' + (b.c ? signed(b.net) : "–") + "</td></tr>"; }).join("") +
    "</tbody></table><p class=\"secnote\">Opened counts positions that are still open; eToro's trade history covers closed trades of the past year.</p></section>";
}

/* CSV download of holdings or trade history, made in the browser. */
function cdCsv(rows) { return rows.map(function (r) { return r.map(function (x) { var s = x === null || x === undefined ? "" : String(x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(","); }).join("\n"); }
function cdDownload(kind) {
  var rows, name, day = new Date().toISOString().slice(0, 10);
  if (kind === "history") {
    rows = [["Date", "Investor", "Type", "Symbol", "Instrument", "Units", "Price (USD)", "Amount (USD)", "P&L (USD)", "Close reason"]].concat(HIST.map(function (h) {
      return [h[0], h[1] || "Copy position", h[2] === "open" ? "Opened" : "Closed", h[3], INS[h[3]] ? INS[h[3]].n : "", h[4], h[5], h[6], h[7], h[8]]; }));
    name = "copy-dashboard-history-" + day + ".csv";
  } else {
    rows = [["Symbol", "Instrument", "Asset type", "Held by", "Units", "Avg buy (USD)", "Price (USD)", "Value (USD)", "P&L (USD)", "P&L %"]].concat(holdings().map(function (x) {
      return [x.t, INS[x.t].n, INS[x.t].type || "", x.inv.join(" / "), +x.u.toFixed(6), +x.avg.toFixed(4), INS[x.t].p, +x.val.toFixed(2), +x.pl.toFixed(2), +x.plp.toFixed(2)]; }));
    name = "copy-dashboard-holdings-" + day + ".csv";
  }
  var url = URL.createObjectURL(new Blob(["\ufeff" + cdCsv(rows)], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}
function cdCsvButton(kind) { return '<button type="button" class="csvbtn" data-csv="' + kind + '">Download CSV</button>'; }

/* Terms screen, shown once per browser before any account data is read. */
function cdTermsAccepted() { return /(^|;\s*)cd_terms=v1(;|$)/.test(document.cookie); }
function renderTerms() {
  return '<section class="sec terms"><h1>Before you start</h1><p class="lede">Copy Dashboard shows the copy positions in your own eToro account, read-only.</p><ul>' +
    "<li><b>Read-only.</b> It never places, closes or changes a trade or a copy position. Anything you change, you change in eToro.</li>" +
    "<li><b>Not investment advice.</b> It shows facts about your account. It does not suggest who to copy or what to do.</li>" +
    "<li><b>Not endorsed by eToro.</b> It is an independent app that reads eToro's Public API with your own sign-in.</li>" +
    "<li><b>Your data.</b> It reads your portfolio when you open a page and keeps nothing about you on its server. A few settings, such as Real or Demo, stay in this browser.</li>" +
    "<li><b>Anonymous usage counts.</b> To see how the app is used, it counts page views and a few actions (such as signing in or downloading a CSV) with Vercel Web Analytics. No names, usernames, account numbers or amounts are sent.</li>" +
    "<li><b>Estimates.</b> Some figures, such as the value over time and projected income, are estimates and can differ from eToro's own.</li></ul>" +
    '<p class="secnote">Full terms and privacy notice: placeholders until the legal pages are written.</p>' +
    '<p><button type="button" class="accept" data-accept-terms>I understand and accept</button></p><p class="termserr" hidden></p></section>';
}

/* Page tools: accept terms, CSV, instrument search on Home, FAQ search. */
document.addEventListener("click", function (e) {
  var t = e.target.closest && e.target.closest("[data-accept-terms],[data-csv]");
  if (!t) return;
  if (t.hasAttribute("data-csv")) { if (typeof cdTrack === "function") cdTrack("CSV download", { kind: t.getAttribute("data-csv") }); return cdDownload(t.getAttribute("data-csv")); }
  t.disabled = true;
  if (typeof cdTrack === "function") cdTrack("Terms accepted");
  fetch("/api/terms/accept", { method: "POST", credentials: "same-origin", headers: { accept: "application/json" } }).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    location.reload();
  }).catch(function () {
    t.disabled = false; var m = document.querySelector(".termserr"); if (m) { m.hidden = false; m.textContent = "That did not work. Please try again."; }
  });
});
document.addEventListener("input", function (e) {
  var el = e.target;
  if (el.hasAttribute && (el.hasAttribute("data-holdsearch") || el.hasAttribute("data-faqsearch")) && !el.getAttribute("data-tracked") && typeof cdTrack === "function") {
    el.setAttribute("data-tracked", "1"); cdTrack("Search", { where: el.hasAttribute("data-faqsearch") ? "faq" : "holdings" });
  }
  if (el.hasAttribute && el.hasAttribute("data-holdsearch")) {
    var q = el.value.trim().toLowerCase(), sec = el.closest("section"), shown = 0;
    Array.prototype.forEach.call(sec.querySelectorAll("table.hold tbody tr"), function (r) {
      var hit = !q || r.getAttribute("data-find").indexOf(q) >= 0;
      r.classList.toggle("nohit", !hit); r.classList.toggle("found", !!q && hit); if (hit) shown++;
    });
    sec.classList.toggle("searching", !!q);
    var m = sec.querySelector(".nofind"); if (m) m.hidden = !q || shown > 0;
  }
  if (el.hasAttribute && el.hasAttribute("data-faqsearch")) {
    var f = el.value.trim().toLowerCase(), any = false;
    Array.prototype.forEach.call(document.querySelectorAll(".faqsec"), function (s) {
      var n = 0;
      Array.prototype.forEach.call(s.querySelectorAll("details"), function (d) { var hit = !f || d.textContent.toLowerCase().indexOf(f) >= 0; d.hidden = !hit; if (hit) n++; if (f && hit) d.open = true; });
      s.hidden = n === 0; if (n) any = true;
    });
    var nm = document.querySelector(".faqnone"); if (nm) nm.hidden = any;
  }
});
