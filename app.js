/* Copy Dashboard: page rendering. Data comes from the data layer in data.js (CD.load). */

/* Numbers follow the chosen language: $1,234.56 in English, 1.234,56 $ in Spanish and Italian, 1 234,56 $ in French. */
var CD_LOC = { en: "en-GB", es: "es-ES", fr: "fr-FR", it: "it-IT" }[typeof CD_LANG === "string" ? CD_LANG : "en"] || "en-GB";
function cdN(v, d) { return Number(v).toLocaleString(CD_LOC, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }); }
function money(v, d) {
  if (v === null || v === undefined || isNaN(v)) return "n/a";
  d = d === undefined ? 2 : d;
  var s = cdN(Math.abs(v), d);
  if (CD_LOC === "en-GB") return (v < 0 ? "-$" : "$") + s;
  return (v < 0 ? "-" : "") + s + "\u00a0$";
}
function signed(v) { if (v === null || v === undefined || isNaN(v)) return "n/a"; if (Math.abs(v) < 0.005) return money(0); return (v > 0 ? "+" : "-") + money(Math.abs(v)); }
function num(v) { return v === null || v === undefined ? "n/a" : Number(v).toLocaleString(CD_LOC); }
function cdPct(s) { return CD_LOC === "fr-FR" || CD_LOC === "es-ES" ? s + "\u00a0%" : s + "%"; }
function pct(v) { if (v === null || v === undefined || !isFinite(v)) return "n/a"; if (Math.abs(v) < 0.05) return cdPct(cdN(0, 1)); return (v > 0 ? "+" : "") + cdPct(cdN(v, 1)); }
function sharePct(v) { return v > 0 && v < 0.5 ? "<" + cdPct("1") : cdPct(cdN(v, 0)); }
function units(u) { return cdN(u, u < 1 ? 4 : 2); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function initials(n) { var m = n.replace(/[^A-Za-z]/g, " ").trim().split(/\s+/); var s = n.match(/[A-Z]/g) || [n[0]]; return (s[0] + (s[1] || "")).toUpperCase(); }
/* Pictures: eToro's own picture over a coloured letter square. If the picture is missing or fails to
   load (income.js removes a broken one), the letter square underneath shows instead. */
function pic(u) { return u ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : ""; }
function avatar(n) { var i = INV[n]; return '<span class="av" style="background:' + i.c + '" title="' + esc(n) + '">' + initials(n) + pic(i.img) + "</span>"; }
function ilink(n) { return "/investor?u=" + encodeURIComponent(n); }
function person(n, extra) { return '<a class="who" href="' + ilink(n) + '">' + avatar(n) + '<span><span class="inv">' + esc(n) + "</span>" + (extra || "") + "</span></a>"; }
function badge(t) { return '<span class="tk" style="background:' + INS[t].c + '">' + t.slice(0, 1) + pic(INS[t].img) + "</span>"; }
function pill(v, txt) { return '<span class="pill ' + (v >= 0 ? "pos" : "neg") + '">' + txt + "</span>"; }

function holdings() {
  var h = {};
  POS.forEach(function (r) {
    var t = r[0], x = h[t] || (h[t] = { t: t, u: 0, cost: 0, inv: [] });
    x.u += r[3]; x.cost += r[3] * r[4];
    if (x.inv.indexOf(r[1]) < 0) x.inv.push(r[1]);
  });
  return Object.keys(h).map(function (t) {
    var x = h[t], p = INS[t].p; x.avg = x.cost / x.u; x.val = x.u * p; x.pl = x.val - x.cost; x.plp = x.pl / x.cost * 100; return x;
  }).sort(function (a, b) { return b.val - a.val; });
}

function feedList(items, dated) {
  return '<ul class="feed">' + items.map(function (f) {
    return "<li>" + '<a href="' + ilink(f[0]) + '">' + avatar(f[0]) + '</a><div class="what"><div class="who2"><a href="' + ilink(f[0]) + '">' + esc(f[0]) + '</a> <span class="act ' + (f[1] === "bought" ? "buy" : "sell") + '">' + f[1] + "</span> " +
      '<a href="/instrument?s=' + f[2] + '">' + f[2] + "</a>" + (f[3] ? ' <span class="tag ' + (f[3] === "Stop loss" ? "sl" : "tp") + '">' + f[3] + "</span>" : "") +
      '</div><div class="sub2">' + esc(INS[f[2]].n) + " · " + esc(f[4]) + '</div></div><div class="when">' + (dated && f[6] ? esc(f[6].replace(/ \d{4}$/, "")) + "<br>" : "") + esc(f[5]) + "</div></li>";
  }).join("") + "</ul>";
}
function copyOf(n) { for (var i = 0; i < COPIES.length; i++) if (COPIES[i][0] === n) return COPIES[i]; }
function slInfo(c) { var slv = c[7] !== null && c[7] !== undefined ? c[7] : c[1] * (1 - c[3] / 100), room = c[2] - slv; return { slv: slv, room: room, pct: room / c[2] * 100 }; }

function renderHome() {
  if (!COPIES.length) {
    var kind = typeof cdKind === "function" ? cdKind() : "all";
    return '<section class="hero empty"><p class="label">Total value of your copy positions</p><p class="big">' + money(0) + '</p><p class="sub">' +
      (kind !== "all" ? "This " + (CD.account === "demo" ? "demo" : "real") + " account has no " + (kind === "smart" ? "Smart Portfolios" : "copy positions with Pro Investors") + ". Choose All above to see everything you copy." :
      "This " + (CD.account === "demo" ? "demo" : "real") + " account has no copy positions right now. When you copy a Pro Investor on eToro, your copy positions show here." + (CD.account === "real" ? " Your demo account can be shown with the Real / Demo switch above." : "")) + "</p></section>";
  }
  var H = holdings(), tot = H.reduce(function (s, x) { return s + x.val; }, 0);
  var inv = 0, val = 0, div = 0;
  COPIES.forEach(function (c) { inv += c[1]; val += c[2]; div = (div === null || c[5] === null) ? null : div + c[5]; });
  var pl = val - inv, oa = 0, op = 0, hasOpen = false;
  COPIES.forEach(function (c) { if (c[8] !== null && c[8] !== undefined) { hasOpen = true; oa += c[8]; op += c[9] || 0; } });
  /* Allocation bar: the 8 biggest holdings, then everything else as "Other". */
  var top = H.slice(0, 8), restVal = H.slice(8).reduce(function (s, x) { return s + x.val; }, 0);
  var bars = top.map(function (x) { return { k: x.t, v: x.val, c: INS[x.t].c }; }).concat(restVal > 0 ? [{ k: "Other (" + (H.length - 8) + ")", v: restVal, c: "#9aa0a6" }] : []);
  var alloc = bars.map(function (x) { return '<i style="width:' + (x.v / tot * 100).toFixed(2) + "%;background:" + x.c + '" title="' + esc(x.k) + '"></i>'; }).join("");
  var legend = bars.map(function (x) { return '<span><b style="background:' + x.c + '"></b>' + esc(x.k) + " " + sharePct(x.v / tot * 100) + "</span>"; }).join("");

  var out = '<section class="hero"><div class="hero-main"><p class="label">Total value of your copy positions</p><p class="big">' + money(val) +
    '</p><p class="sub"><span class="' + (pl >= 0 ? "gain" : "loss") + '">' + signed(pl) + " (" + pct(pl / inv * 100) + ")</span> all time</p><p class=\"sub2x\">On " + money(inv, 0) + " you put in, open and closed trades included.</p>" +
    (ACCT && ACCT.totalInvested && (typeof cdKind !== "function" || cdKind() === "all") ? '<p class="sub2x">Whole ' + (CD.account === "demo" ? "demo " : "") + "account, as eToro counts Total invested: " + money(ACCT.totalInvested) + " (copy positions and your own trades).</p>" : "") +
    "</div>" +
    '<div class="stats"><div><span>Pro investors</span><b>' + COPIES.length + '</b></div><div><span>Instruments</span><b>' + H.length +
    '</b></div><div><span>Dividends received</span><b class="gold">' + money(div) + '</b><em class="stnote">' + (div ? "So far, on positions you still hold" : CD.account === "demo" ? "None in eToro's data for a demo account" : "None paid on these positions yet") + '</em></div><div><span>Closed this month</span><b>' + (CLOSED.tp[0] + CLOSED.sl[0] + CLOSED.other[0]) + '</b></div></div>' +
    (typeof cdInvestorBar === "function" ? '<p class="barlabel">Your copied money by Pro Investor</p>' + cdInvestorBar() : '<div class="alloc">' + alloc + '</div><div class="legend">' + legend + "</div>") + "</section>";
  /* Changes: since your last visit, latest changes and closed trades this month. Shown after your positions. */
  var changes = "";
  var net = CLOSED.tp[1] + CLOSED.sl[1] + CLOSED.other[1];
  changes += '<div class="cols">' + (typeof cdRecent === "function" ? cdRecent() : '<section class="sec"><div class="sechead"><h2>Latest moves</h2><p><a href="/changes">See all latest moves</a></p></div>' + feedList(FEED.slice(0, 4), true) + "</section>") +
    '<section class="sec"><div class="sechead"><h2>Closed trades this month</h2></div><div class="counts">' +
    '<div class="c-tp"><b>' + CLOSED.tp[0] + '</b><span>Take profit</span><em class="' + (CLOSED.tp[1] ? "up" : "") + '">' + signed(CLOSED.tp[1]) + '</em></div>' +
    '<div class="c-sl"><b>' + CLOSED.sl[0] + '</b><span>Stop loss</span><em class="' + (CLOSED.sl[1] ? "down" : "") + '">' + signed(CLOSED.sl[1]) + '</em></div>' +
    '<div><b>' + CLOSED.other[0] + '</b><span>Other closes</span><em class="' + (CLOSED.other[1] > 0 ? "up" : CLOSED.other[1] < 0 ? "down" : "") + '">' + signed(CLOSED.other[1]) + "</em></div></div>" +
    '<div class="net ' + (net > 0 ? "pos" : net < 0 ? "neg" : "") + '"><span>Net from closed trades</span><b>' + signed(net) + "</b></div>" +
    (ACCT && ACCT.closedNet !== null && ACCT.closedNet !== undefined && (typeof cdKind !== "function" || cdKind() === "all") ? '<p class="secnote">All time, eToro counts ' + signed(ACCT.closedNet) + " from trades closed in your copy positions.</p>" : "") + "</section></div>";

  // First visit only: a one-line tip on how the dashboard works (dismissed for good in this browser).
  var tipSeen = false; try { tipSeen = localStorage.getItem("cd_tip") === "1"; } catch (e) {}
  if (!tipSeen) out += '<div class="firsttip"><p><b>Tip:</b> tap any instrument or investor to see every position behind it. <b>Manage position</b> opens it in your eToro portfolio, where you make any change.</p><button type="button" data-tipok>Got it</button></div>';
  out += '<section class="sec"><div class="sechead"><h2>Everything you hold</h2><p>' + H.length + " instruments across your " + COPIES.length +
    " Pro Investors. Click any instrument to see every position.</p></div>" + '<details class="spreadbox"><summary>Positions by sector and asset type</summary>' + (typeof cdSpreadLine === "function" ? cdSpreadLine(H, tot) : "") + homeSpread(H, tot) + "</details>" +
    '<div class="holdtools"><input type="search" data-holdsearch placeholder="Find an instrument, e.g. NVDA" aria-label="Find an instrument">' + (typeof cdCsvButton === "function" ? cdCsvButton("holdings") : "") + "</div>" +
    '<table class="hold"><thead><tr><th>Instrument</th><th class="hide-sm">Units</th><th class="hide-sm">Avg buy</th><th class="hide-sm">Price</th><th class="hide-sm">Value</th><th>P&amp;L $</th><th class="hide-sm">P&amp;L %</th><th></th></tr></thead><tbody>';
  H.forEach(function (x, i) {
    var href = "/instrument?s=" + x.t;
    out += '<tr class="link' + (i >= 15 ? " xtra" : "") + '" data-href="' + href + '" data-find="' + esc((x.t + " " + INS[x.t].n).toLowerCase()) + '"><td><a href="' + href + '" class="ins">' + badge(x.t) + '<span><span class="title"><span class="sym">' + x.t + '</span> ' + esc(shortName(INS[x.t].n)) + '</span>' +
      '<span class="heldby"><span class="stack">' + x.inv.map(avatar).join("") + '</span><span>Held by ' + x.inv.length + (x.inv.length > 1 ? " investors" : " investor") + '</span></span>' +
      '<span class="units only-sm">' + units(x.u) + ' units · Val ' + money(x.val, 0) + '</span></span></a></td>' +
      '<td class="hide-sm">' + units(x.u) + '</td><td class="hide-sm">' + money(x.avg) + '</td><td class="hide-sm">' + money(INS[x.t].p) +
      '</td><td class="hide-sm">' + money(x.val) + '</td><td class="plc">' + pill(x.pl, signed(x.pl)) + '<span class="pp only-sm ' + (x.pl >= 0 ? "up" : "down") + '">' + pct(x.plp) +
      '</span></td><td class="hide-sm"><span class="pp ' + (x.pl >= 0 ? "up" : "down") + '">' + pct(x.plp) + '</span></td><td class="go"><a href="' + href + '"><span class="hide-sm">View positions </span>&rsaquo;</a></td></tr>';
  });
  out += '</tbody></table><p class="secnote nofind" hidden>No instrument matches that.</p>' + (H.length > 15 ? '<p class="showall"><button type="button" data-showall>Show all ' + H.length + " instruments</button></p>" : "") + "</section>";
  out += changes;
  var income = typeof incomeSection === "function" ? '<div class="mmore">' + incomeSection() + "</div>" : "";

  if (typeof cdHomeInvestors === "function") out += cdHomeInvestors() + income; else {
  out += '<section class="sec"><div class="sechead"><h2>Your Pro Investors</h2><p>Click an investor to see your copy position</p></div>' +
    '<table class="hold"><thead><tr><th>Investor</th><th class="hide-sm">Invested</th><th>Value</th><th class="hide-sm">Return</th><th class="hide-sm">Dividends received</th><th></th></tr></thead><tbody>';
  COPIES.forEach(function (c) {
    var r = (c[2] - c[1]) / c[1] * 100, href = ilink(c[0]);
    out += '<tr class="link" data-href="' + href + '"><td>' + person(c[0], '<span class="nm">' + esc(INV[c[0]].style) + "</span>") + '</td><td class="hide-sm">' + money(c[1], 0) + "</td><td>" + money(c[2]) +
      '<span class="pp only-sm ' + (r >= 0 ? "up" : "down") + '">' + pct(r) + ' return</span></td><td class="hide-sm">' + pill(r, pct(r)) + '</td><td class="hide-sm gold">' + money(c[5]) + '</td><td class="go"><a href="' + href + '"><span class="hide-sm">View copy position </span>&rsaquo;</a></td></tr>';
  });
  out += "</tbody></table></section>" + income;
  }

  // Phones: Projected income stays folded until asked for.
  out += '<p class="mmorebtn"><button type="button" data-mmore>Show more: projected income</button></p>';
  return out;
}

/* Everything you hold split by asset type and by sector, across all copy positions (same bars as the safety card). */
/* Copy insights page: facts about the positions, distance to each copy stop-loss, month by month, since your last visit. */
function renderInsights() {
  var H = holdings(), tot = H.reduce(function (s, x) { return s + x.val; }, 0);
  var visit = typeof cdSinceLastVisit === "function" ? cdSinceLastVisit() : "";
  if (!visit && CD.source === "etoro") visit = '<section class="sec visit"><div class="sechead"><h2>Since your last visit</h2></div><p class="secnote">This visit is now saved in this browser. From your next visit, the change in value shows here.</p></section>';
  return '<section class="sec"><h1>Copy insights</h1><p class="lede">Plain facts about your copy positions. Not investment advice.</p></section>' + visit +
    '<section class="sec" id="ctxsec"></section>' + insightFacts(H, tot) + '<section class="sec" id="ddsec"></section>' + investorFacts() +
    (typeof cdStopLossList === "function" ? cdStopLossList() : "") + (typeof cdMonthly === "function" ? cdMonthly() : "");
}
/* Per investor: their eToro risk score and return this year next to your money with them, your result, and how many open positions are in profit. */
function investorFacts() {
  if (!COPIES.length) return "";
  var val = COPIES.reduce(function (s, c) { return s + (c[2] || 0); }, 0) || 1, now = Date.now();
  var rows = COPIES.slice().sort(function (a, b) { return (b[2] || 0) - (a[2] || 0); }).map(function (c) {
    var i = INV[c[0]] || {}, ps = POS.filter(function (r) { return r[1] === c[0] && INS[r[0]]; });
    var win = ps.filter(function (r) { return (r[8] === false ? -1 : 1) * (INS[r[0]].p - r[4]) > 0; }).length;
    var ages = ps.map(function (r) { return r[11] ? (now - r[11]) / 864e5 : null; }).filter(function (x) { return x !== null; });
    return { n: c[0], risk: i.risk, yr: i.yr, share: (c[2] || 0) / val * 100, ret: c[1] ? ((c[2] - c[1]) / c[1] * 100) : null, win: win, cnt: ps.length,
      age: ages.length ? ages.reduce(function (s, x) { return s + x; }, 0) / ages.length : null };
  });
  var rated = rows.filter(function (r) { return r.risk !== null && r.risk !== undefined; });
  var wRisk = rated.length ? rated.reduce(function (s, r) { return s + r.risk * r.share; }, 0) / rated.reduce(function (s, r) { return s + r.share; }, 0) : null;
  var all = POS.filter(function (r) { return INS[r[0]]; }), allWin = all.filter(function (r) { return (r[8] === false ? -1 : 1) * (INS[r[0]].p - r[4]) > 0; }).length;
  var ages = all.map(function (r) { return r[11] ? (now - r[11]) / 864e5 : null; }).filter(function (x) { return x !== null; });
  var f = [];
  if (wRisk !== null) f.push("Your money-weighted eToro risk score across the investors you copy is " + wRisk.toFixed(1) + " (eToro scores 1 to 10).");
  if (all.length) f.push(allWin + " of your " + all.length + " open positions (" + (allWin / all.length * 100).toFixed(0) + "%) are in profit right now.");
  if (ages.length) f.push("Open positions have been held " + Math.round(ages.reduce(function (s, x) { return s + x; }, 0) / ages.length) + " days on average.");
  if (rated.length > 1) {
    var hi = rated.slice().sort(function (a, b) { return b.risk - a.risk; })[0], lo = rated.slice().sort(function (a, b) { return a.risk - b.risk; })[0];
    var top = function (n) { return H_top(n); };
    if (hi.n !== lo.n) f.push("Highest risk score: " + hi.n + " (" + hi.risk + "), biggest holdings " + top(hi.n) + ". Lowest: " + lo.n + " (" + lo.risk + "), biggest holdings " + top(lo.n) + ".");
  }
  return '<section class="sec"><div class="sechead"><h2>Your investors, side by side</h2><p>Risk score and return this year from eToro</p></div>' +
    (f.length ? '<ul class="facts">' + f.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
    '<table class="hold ifacts"><thead><tr><th>Investor</th><th>Your money</th><th class="hide-sm">Risk</th><th class="hide-sm">Their return this year</th><th>Your result</th><th class="hide-sm">In profit</th></tr></thead><tbody>' +
    rows.map(function (r) {
      return '<tr class="link" data-href="' + ilink(r.n) + '"><td>' + person(r.n, '<span class="nm only-sm">Risk ' + num(r.risk) + " · " + r.win + "/" + r.cnt + " in profit</span>") + "</td><td>" + (r.share > 0 && r.share < 1 ? "<1" : r.share.toFixed(0)) + "%</td>" +
        '<td class="hide-sm">' + num(r.risk) + '</td><td class="hide-sm">' + (r.yr === null || r.yr === undefined ? "n/a" : pct(r.yr)) + "</td><td>" + (r.ret === null ? "n/a" : pill(r.ret, pct(r.ret))) + '</td><td class="hide-sm">' + r.win + " of " + r.cnt + "</td></tr>";
    }).join("") + "</tbody></table></section>";
}
/* The three biggest instruments, by your money, in one investor's copy. */
function H_top(n) {
  var by = {}; POS.forEach(function (r) { if (r[1] === n && INS[r[0]]) by[r[0]] = (by[r[0]] || 0) + r[3] * INS[r[0]].p; });
  return Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 3).join(", ") || "none";
}
/* Facts about the positions, for Copy insights. Descriptive only: no suggestion to buy, sell or change a copy. */
/* About your positions: a few facts as tiles (big number, short label, one line), grouped so they scan at a glance. */
function insightFacts(H, tot) {
  if (!H.length || !tot) return "";
  var share = function (x) { return Math.round(x / tot * 100); };
  var tile = function (big, label, sub, opt) {
    opt = opt || {};
    return '<div class="ftile' + (opt.tone ? " " + opt.tone : "") + '"><b>' + big + "</b><span>" + label + "</span>" +
      (opt.bar !== undefined ? '<i class="fbar"><i style="width:' + Math.max(2, Math.min(100, opt.bar)) + '%"></i></i>' : "") +
      (sub ? "<em>" + sub + "</em>" : "") + "</div>";
  };
  var spread = [], moves = [];
  var top5 = H.slice(0, 5).reduce(function (s, x) { return s + x.val; }, 0), p5 = share(top5);
  spread.push(tile(p5 + "%", "In your 5 biggest holdings", H.slice(0, 5).map(function (x) { return esc(x.t); }).join(", "), { bar: p5 }));
  var multi = H.filter(function (x) { return x.inv.length > 1; });
  if (multi.length) { var pm = share(multi.reduce(function (s, x) { return s + x.val; }, 0)); spread.push(tile(pm + "%", "Held by 2+ of your investors", multi.length + " of " + H.length + " instruments", { bar: pm })); }
  var val = 0, cash = 0; COPIES.forEach(function (c) { val += c[2] || 0; if (c[8] !== null && c[8] !== undefined) cash += (c[2] || 0) - (c[8] || 0) - (c[9] || 0); });
  var big = COPIES.slice().sort(function (a, b) { return (b[2] || 0) - (a[2] || 0); })[0];
  if (big && val) { var pb = Math.round((big[2] || 0) / val * 100); spread.push(tile(pb + "%", "In your largest copy position", esc(big[0]), { bar: pb })); }
  if (val && cash > 0) { var pcash = Math.round(cash / val * 100); spread.push(tile(pcash + "%", "Cash not yet invested", money(cash, 0), { bar: pcash })); }
  var byPl = H.slice().sort(function (a, b) { return b.pl - a.pl; });
  var whole = function (v) { return (v > 0 ? "+" : "-") + money(Math.abs(v), 0); };
  if (byPl[0] && byPl[0].pl > 0) moves.push(tile(whole(byPl[0].pl), "Biggest gain", esc(byPl[0].t) + " · " + esc(shortName(INS[byPl[0].t].n).replace(/[,.\s]+$/, "")), { tone: "up" }));
  var low = byPl[byPl.length - 1]; if (low && low.pl < 0) moves.push(tile(whole(low.pl), "Biggest loss", esc(low.t) + " · " + esc(shortName(INS[low.t].n).replace(/[,.\s]+$/, "")), { tone: "down" }));
  var inProfit = POS.filter(function (r) { return INS[r[0]] && (r[8] === false ? -1 : 1) * (INS[r[0]].p - r[4]) > 0; }).length;
  if (POS.length) moves.push(tile(Math.round(inProfit / POS.length * 100) + "%", "Open positions in profit", inProfit + " of " + POS.length, { bar: inProfit / POS.length * 100 }));
  var lev = POS.filter(function (r) { return (r[7] || 1) > 1; }).length, shorts = POS.filter(function (r) { return r[8] === false; }).length;
  moves.push(tile(String(POS.length), "Open positions", lev + " with leverage · " + shorts + " short"));
  return '<section class="sec"><div class="sechead"><h2>About your positions</h2><p>Facts, not advice</p></div>' +
    '<p class="fgroup">How your money is spread</p><div class="ftiles">' + spread.join("") + "</div>" +
    '<p class="fgroup">Gains, losses and positions</p><div class="ftiles">' + moves.join("") + "</div></section>";
}
function homeSpread(H, tot) {
  if (typeof cdSpread !== "function" || !tot) return "";
  var types = {}, secs = {};
  H.forEach(function (x) { var I = INS[x.t], ty = I.type || "Other", se = I.sec || "Other"; types[ty] = (types[ty] || 0) + x.val; secs[se] = (secs[se] || 0) + x.val; });
  return '<div class="spreads homespread">' + cdSpread("By asset type", types, tot) + cdSpread("By sector", secs, tot) + "</div>";
}

function renderInstrument(t) {
  if (!INS[t]) return '<h1>Not found</h1><p class="lede">That instrument is not in your copy positions. <a href="/">Back to Home</a></p>';
  var I = INS[t], rows = POS.filter(function (r) { return r[0] === t; });
  var u = 0, cost = 0, by = {};
  rows.forEach(function (r) {
    u += r[3]; cost += r[3] * r[4];
    var b = by[r[1]] || (by[r[1]] = { u: 0, cost: 0, n: 0 }); b.u += r[3]; b.cost += r[3] * r[4]; b.n++;
  });
  var val = u * I.p, pl = val - cost, win = rows.filter(function (r) { return I.p >= r[4]; }).length, nInv = Object.keys(by).length;
  var out = '<p class="crumb"><a href="/">Home</a> / ' + t + "</p>" +
    '<section class="hero"><a class="btn ext" href="' + esc(CD.links.market(t)) + '" target="_blank" rel="noopener noreferrer">' + t + ' on eToro &#8599;</a><div class="hero-main"><p class="label"><span class="tkbig" style="background:' + I.c + '">' + t.slice(0, 1) + pic(I.img) + "</span>" + t + " · " + esc(I.n) +
    '</p><p class="big">' + money(val) + '</p><p class="sub"><span class="' + (pl >= 0 ? "gain" : "loss") + '">' + signed(pl) + " (" + pct(pl / cost * 100) + ")</span> across all your copy positions</p></div>" +
    '<div class="stats"><div><span>Total units</span><b>' + units(u) + "</b></div><div><span>Avg buy</span><b>" + money(cost / u) + "</b></div><div><span>Price now</span><b>" + money(I.p) +
    "</b></div><div><span>Positions in profit</span><b>" + win + " of " + rows.length + "</b></div></div></section>";
  out += '<section class="sec"><div class="sechead"><h2>' + esc(I.n) + " held by " + nInv + (nInv > 1 ? " investors" : " investor") + '</h2><p>Your share of ' + t + ' in each copy position</p></div><div class="cards">';
  Object.keys(by).forEach(function (n) {
    var b = by[n], v = b.u * I.p, p = v - b.cost;
    out += '<div class="card clk" style="border-top-color:' + INV[n].c + '">' + person(n) +
      '<p class="cv">' + money(v) + "</p><p>" + pill(p, signed(p) + " " + pct(p / b.cost * 100)) + '</p><p class="cm">' + units(b.u) + " units · avg " + money(b.cost / b.u) + " · " + b.n + (b.n > 1 ? " positions" : " position") + "</p>" +
      '<p class="cact"><a class="cmanage" href="' + esc(CD.links.copyAsset(n, t)) + '" target="_blank" rel="noopener noreferrer" title="Opens ' + t + ' in this copy position in your eToro portfolio">Manage position &#8599;</a><a class="cview" href="' + ilink(n) + '">View copy position &rsaquo;</a></p></div>';
  });
  out += "</div></section>";
  out += '<section class="sec"><div class="sechead"><h2>All your ' + t + ' positions</h2><p>Every open position across your copy positions</p></div>' + EDIT_NOTE + posTable(byInvestorRows(rows), true);
  return out + "</section>";
}

/* One row per copy position (investor) on an instrument page: total units, average open price, and the
   earliest open date with how many positions it combines. */
function byInvestorRows(rows) {
  var g = {}, order = [];
  rows.forEach(function (r) {
    var x = g[r[1]];
    if (!x) { x = g[r[1]] = r.slice(); x.n = 1; x.cost = r[3] * r[4]; order.push(r[1]); return; }
    x.n++; x[3] += r[3]; x.cost += r[3] * r[4];
  });
  return order.map(function (n) { var x = g[n]; x[4] = x.cost / x[3]; if (x.n > 1) x[2] = x.n + " positions"; return x; });
}
var EDIT_NOTE = '<p class="editnote">Copy Dashboard only shows your copy positions. <b>Manage position</b> opens it in your eToro portfolio, where you can close it or move it out of the copy position so it is yours.</p>';
/* Where "Manage position" goes: that asset inside its copy position in the eToro portfolio.
   r = [symbol, username, opened, units, openRate, positionID, mirrorID]. */
function manageLink(r) { return CD.links.copyAsset(r[1], r[0]); }
/* Short instrument names for lists: drop issuer and legal words ("iShares $ Treasury Bond 0-1yr UCITS ETF" -> "$ Treasury 0-1yr ETF"). */
function shortName(n) {
  var t = String(n || "").replace(/\b(iShares|Vanguard|SPDR|Xtrackers|Amundi|Invesco|JPMorgan|Betabuilders|UCITS|Bond|Corporation|Corp\.?|Incorporated|Inc\.?|Holdings|Holding|Platforms|Group|plc|PLC|Ltd\.?|Limited|Class [A-C]|N\.V\.|S\.A\.|AG|SE|Co\.?|Company|\(Acc\)|\(Dist\)|Acc|Dist|USD|Months)\b\.?/g, "").replace(/\s+/g, " ").replace(/\s+,/g, ",").trim();
  return t.length > 28 ? t.slice(0, 27).trim() + "…" : (t || n);
}
/* One copy position's holdings, one row per instrument (several positions in the same instrument are added up). */
function holdTable(n) {
  var by = {};
  POS.forEach(function (r) {
    if (r[1] !== n || !INS[r[0]]) return;
    var g = by[r[0]] || (by[r[0]] = { t: r[0], u: 0, cost: 0, pl: 0, k: 0, r: r });
    var dir = r[8] === false ? -1 : 1;
    g.u += r[3]; g.cost += r[3] * r[4]; g.pl += dir * (INS[r[0]].p - r[4]) * r[3]; g.k++;
  });
  var G = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return (b.cost + b.pl) - (a.cost + a.pl); });
  return '<table class="hold"><thead><tr><th>Instrument</th><th class="hide-sm">Positions</th><th class="hide-sm">Units</th><th class="hide-sm">Avg open</th><th>Value</th><th>P&amp;L $</th><th class="hide-sm">P&amp;L %</th></tr></thead><tbody>' +
    G.map(function (g) {
      var v = g.cost + g.pl, pp = g.cost ? g.pl / g.cost * 100 : 0;
      return '<tr><td><a class="ins" href="/instrument?s=' + g.t + '">' + badge(g.t) + '<span><span class="title"><span class="sym">' + g.t + "</span> " + esc(shortName(INS[g.t].n)) + '</span><span class="nm only-sm">' + g.k + (g.k === 1 ? " position · " : " positions · ") + units(g.u) + " units</span></span></a>" +
        '<span class="acts"><a href="' + esc(manageLink(g.r)) + '" target="_blank" rel="noopener noreferrer" title="Opens this asset in this copy position in your eToro portfolio">Manage position &#8599;</a></span></td>' +
        '<td class="hide-sm">' + g.k + '</td><td class="hide-sm">' + units(g.u) + '</td><td class="hide-sm">' + money(g.u ? g.cost / g.u : 0) + "</td><td>" + money(v) + "</td><td>" + pill(g.pl, signed(g.pl)) +
        '<span class="pp only-sm ' + (g.pl >= 0 ? "up" : "down") + '">' + pct(pp) + '</span></td><td class="hide-sm"><span class="pp ' + (g.pl >= 0 ? "up" : "down") + '">' + pct(pp) + "</span></td></tr>";
    }).join("") + "</tbody></table>";
}
function posTable(rows, showInv) {
  var out = '<table><thead><tr><th>' + (showInv ? "Investor" : "Instrument") + '</th><th class="hide-sm">Opened</th><th>Units</th><th class="hide-sm">Open price</th><th class="hide-sm">Value</th><th>P&amp;L $</th><th class="hide-sm">P&amp;L %</th></tr></thead><tbody>';
  rows.slice().sort(function (a, b) { return (INS[b[0]].p - b[4]) * b[3] - (INS[a[0]].p - a[4]) * a[3]; }).forEach(function (r) {
    var p0 = INS[r[0]].p, v = r[3] * p0, p = v - r[3] * r[4];
    var sub = '<span class="nm only-sm">Opened ' + esc(r[2]) + " at " + money(r[4]) + "</span>";
    var first = showInv ? person(r[1], sub) : '<a class="ins" href="/instrument?s=' + r[0] + '">' + badge(r[0]) + '<span><span class="title"><span class="sym">' + r[0] + "</span> " + esc(INS[r[0]].n) + "</span>" + sub + "</span></a>";
    var acts = '<span class="acts"><a href="' + esc(manageLink(r)) + '" target="_blank" rel="noopener noreferrer" title="Opens this asset in this copy position in your eToro portfolio">Manage position &#8599;</a></span>';
    out += "<tr><td>" + first + acts + '</td><td class="hide-sm">' + esc(r[2]) + "</td><td>" + units(r[3]) + '</td><td class="hide-sm">' + money(r[4]) + '</td><td class="hide-sm">' + money(v) + "</td><td>" + pill(p, signed(p)) +
      '<span class="pp only-sm ' + (p >= 0 ? "up" : "down") + '">' + pct(p / (r[3] * r[4]) * 100) + ' return</span></td><td class="hide-sm"><span class="pp ' + (p >= 0 ? "up" : "down") + '">' + pct(p / (r[3] * r[4]) * 100) + "</span></td></tr>";
  });
  return out + "</tbody></table>";
}

function renderInvestor(n) {
  var c = copyOf(n);
  if (!c) return '<h1>Not found</h1><p class="lede">You have no copy position with that investor. <a href="/pro-investors">Back to Your Pro Investors</a></p>';
  var i = INV[n], r = (c[2] - c[1]) / c[1] * 100, sl = slInfo(c);
  var prof = CD.source === "etoro" ? '<a class="btn" href="' + esc(CD.links.profile(n)) + '" target="_blank" rel="noopener noreferrer">View eToro profile &rsaquo;</a>' :
    '<span class="btn off" title="Sample names are made up, so this opens their eToro profile only once real data is connected">View eToro profile &rsaquo;</span>';
  var out = '<p class="crumb"><a href="/pro-investors">Your Pro Investors</a> / ' + esc(n) + "</p>" +
    '<section class="hero"><div class="phead">' + avatar(n) + '<div><p class="pname">' + esc(n) + '</p><p class="pstyle">' + esc(i.style) + "</p></div>" + prof + "</div>" +
    '<p class="manage"><a href="' + esc(CD.links.copy(n)) + '" target="_blank" rel="noopener noreferrer">Manage this copy position in your eToro portfolio &#8599;</a></p>' +
    '<p class="label" style="margin-top:18px">Your copy position is worth</p><p class="big">' + money(c[2]) + '</p><p class="sub"><span class="' + (r >= 0 ? "gain" : "loss") + '">' + signed(c[2] - c[1]) + " (" + pct(r) + ")</span> all time on " + money(c[1], 0) + " invested</p>" +
    '<div class="stats"><div><span>Dividends received</span><b class="gold">' + money(c[5]) + "</b><em class=\"stnote\">So far, on positions still open in this copy position</em></div><div><span>Copiers</span><b>" + num(i.copiers) + "</b></div><div><span>Their return this year</span><b>" + pct(i.yr) +
    "</b></div><div><span>Risk score</span><b>" + num(i.risk) + "</b></div></div></section>";
  out += '<section class="sec"><div class="sechead"><h2>Your copy stop-loss</h2><p>How far your copy position is from the stop-loss you set</p></div><div class="slbox">' +
    '<p class="slmain">Your copy position can fall <b>' + money(sl.room) + " (" + sl.pct.toFixed(1) + "%)</b> before it reaches your copy stop-loss.</p>" +
    '<div class="slbar"><span class="slfill" style="width:' + Math.min(100, sl.pct) + '%"></span></div>' +
    '<div class="sllab"><span>Stop-loss at ' + money(sl.slv) + " (" + Math.max(0, (1 - sl.slv / c[1]) * 100).toFixed(0) + "% below " + money(c[1], 0) + ' invested)</span><span>Now ' + money(c[2]) + "</span></div></div></section>";
  out += '<section class="sec"><div class="sechead"><h2>What this copy position holds</h2><p>Click an instrument to see it across all your copy positions</p></div>' + EDIT_NOTE + holdTable(n) + "</section>";
  var mine = FEED.filter(function (f) { return f[0] === n; });
  if (mine.length) out += '<section class="sec"><div class="sechead"><h2>Latest moves</h2></div>' + feedList(mine, true) + "</section>";
  return out;
}

function renderChanges() {
  var out = '<h1>Latest moves</h1><p class="lede">Every buy and sell the investors you copy made, newest first. Trades closed by a take profit or stop loss are marked.</p>' + movesAsOf(), day = null, grp = [];
  FEED.concat([[null]]).forEach(function (f) {
    if (f[0] === null || f[6] !== day) { if (grp.length) out += '<p class="day">' + esc(day) + "</p>" + feedList(grp); grp = []; day = f[6]; }
    if (f[0] !== null) grp.push(f);
  });
  return '<section class="sec">' + out + "</section>";
}

/* When the data was last read from eToro, and how long since the newest trade, so a quiet feed reads as quiet, not stale. */
function movesAsOf() {
  if (CD.source !== "etoro" || !CD.asOf) return "";
  var mins = Math.floor((Date.now() - CD.asOf) / 60e3), when = mins < 1 ? "just now" : mins === 1 ? "1 minute ago" : mins + " minutes ago";
  var last = 0; FEED.forEach(function (f) { if (f[7] > last) last = f[7]; });
  var quiet = last && Date.now() - last > 864e5 ? (function () { var d = new Date(last); return " No new trades by your investors since " + d.getDate() + " " + MON[d.getMonth()] + "."; })() : "";
  return '<p class="asof">Checked with eToro ' + when + "." + quiet + ' Tap <b>↻</b> at the top to check again.</p>';
}

function renderPros() {
  var out = '<h1>Your Pro Investors</h1><p class="lede">The investors you copy, with the same facts for each one. Click one to see your copy position, what it holds and how far it is from your copy stop-loss.</p>' +
    '<table class="hold"><thead><tr><th>Investor</th><th class="hide-sm">Risk score</th><th>Copiers</th><th class="hide-sm">Return this year</th><th></th></tr></thead><tbody>';
  COPIES.forEach(function (c) {
    var n = c[0], i = INV[n], href = ilink(n);
    out += '<tr class="link" data-href="' + href + '"><td>' + person(n, '<span class="nm">' + esc(i.style) + "</span>") + '</td><td class="hide-sm">' + num(i.risk) + "</td><td class=\"copiers\">" + num(i.copiers) +
      '<span class="pct" style="color:var(--muted)">' + (i.chg === null || i.chg === undefined ? "" : (i.chg ? (i.chg > 0 ? "+" : "") + num(i.chg) : "No change") + '<span class="hide-sm"> since 1 Jan</span><span class="sm-only"> YTD</span>') + '</span></td><td class="hide-sm">' + pct(i.yr) + '</td><td class="go"><a href="' + href + '"><span class="hide-sm">View </span>&rsaquo;</a></td></tr>';
  });
  return '<section class="sec">' + out + "</tbody></table></section>";
}

var FAQ = [
  ["dashboard", "About Copy Dashboard", [
    ["What is Copy Dashboard?", "A read-only view of all your eToro copy positions in one place: everything you hold across your Pro Investors, what they bought and sold, your closed trades, dividends and how far each copy position is from your copy stop-loss."],
    ["Where does this data come from?", "From eToro's Public API, read with your own eToro sign-in: your portfolio, your trade history, instrument prices and each investor's public profile. Before you sign in, the site shows sample data where every number, name and trade is made up. Sign-in keys stay on the server and are never sent to your browser."],
    ["Can it place, change or close trades?", "No. It never opens, closes or changes a trade or a copy position. Anything you want to change, you do in eToro."],
    ["Can I close a position or move it to my own portfolio?", "Yes, on eToro. Each position has a Manage position button that opens that asset inside its copy position in your eToro portfolio. There you can close a single copied position, or move it out of the copy position so it becomes your own and the investor can no longer close it. Copy Dashboard itself never does either."],
    ["Is this investment advice?", "No. It only shows what is already in your account. It does not suggest who to copy or what to do. Copy Dashboard is not endorsed by eToro."],
    ["Does it track me?", "Only anonymous counts. It counts page views and a few actions, such as signing in or downloading a CSV, with Vercel Web Analytics, to see how the app is used. No names, usernames, account numbers or amounts are sent, and addresses are sent without the part after the question mark."]
  ]],
  ["basics", "Copying basics", [
    ["Who can I copy?", "eToro only lets you copy Popular Investors."],
    ["How much do I need to copy someone?", "eToro's minimum is $200 per investor and the maximum is $2,000,000 per investor. Each copied position must be at least $0.50."],
    ["How many investors can I copy?", "Up to 100 at the same time."],
    ["What happens when I start copying?", "Your copy position opens positions that match the investor's current portfolio, all at the same time. After that, their new trades, stop losses, take profits and closes are copied into your account."],
    ["How big is each copied trade?", "Trades are sized by share of equity. If the investor puts 10% of their realised equity into a trade, your copy position puts 10% of its realised equity into it. Realised equity is cash plus invested funds."],
    ["What if they trade while the market is closed?", "The trade is placed as a market order and opens at the first available price when the market reopens."],
    ["Why does a new copy position start with a small loss?", "eToro explains this as the spread, the gap between the buy and sell price, which every newly opened position starts with."]
  ]],
  ["stoploss", "Copy stop-loss", [
    ["What is a copy stop-loss?", "A stop-loss for the whole copy position, set as a percentage of the amount you invested. If your copy position falls to that level, eToro closes every position in it and returns what is left to your cash balance."],
    ["What is the default, and can I change it?", "The default is 40% of the amount invested. You can set it anywhere from 5% to 95%, but not so tight that it would trigger straight away."],
    ["What happens when I add or remove funds?", "eToro recalculates the copy stop-loss as a percentage of the new copy position amount."],
    ["How do I spot trades closed by it?", "In your eToro history they are marked CSL."],
    ["What does the stop-loss part of an investor page show?", "How much your copy position could fall, in dollars and percent, before it reaches your copy stop-loss. For example, $8,000 invested with a 40% copy stop-loss has its stop-loss at $4,800."]
  ]],
  ["manage", "Managing a copy position", [
    ["Can I add or remove money?", "Yes. You can add funds at any time. You can remove funds as long as the copy position keeps eToro's minimum. Money you remove goes back to your cash balance."],
    ["What is a reallocation?", "When you add or remove funds, resume a paused copy position, or the investor deposits or withdraws, eToro rebalances your copy position. Positions may open or close, and profits or losses may be realised. It can take up to 7 business days, and during it you cannot add or remove funds, close single positions or pause the copy position."],
    ["What does pausing a copy position do?", "No new trades are opened, but existing positions still follow the investor's stop losses, take profits and closes. You can resume any time."],
    ["Can I close just one copied trade?", "Yes, you can close a single position without closing the whole copy position."],
    ["How do I stop copying?", "In the copy position's settings choose Stop copying. Sell All closes the whole copy position. Keep All moves the positions into your own portfolio, where you manage them yourself."]
  ]],
  ["reading", "Reading this dashboard", [
    ["What does Everything you hold add up?", "Every open position in every copy position, added up per instrument. If three investors you copy hold Nvidia, you see one row, Nvidia held by 3 investors, with your total units, blended average buy price and total profit. Click it to see each position."],
    ["What is in Closed trades this month?", "How many trades closed by take profit, by stop loss and in other ways, the profit or loss from each group, and the net of all of them."],
    ["What does Dividends received mean?", "The dividends already paid to you on positions you still hold in your copy positions. eToro reports dividends inside a position's overnight fees: an amount in your favour is a dividend, and Copy Dashboard adds those up. Dividends on trades that closed in the past year are on the Transaction history page. In sample mode the figures are made up."],
    ["What does Since your last visit show?", "How the value of your copy positions changed since you last opened Home, how many trades your investors made since then, and which instruments are new or no longer held. It is kept only in this browser, so another browser or device starts fresh."],
    ["What are Charges and Total fees?", "Overnight fees charged on positions in your copy positions, as eToro reports them per position. Charges on Home covers open positions; Total fees on the Transaction history page adds trades closed in the past year. Amounts in your favour count as dividends instead."],
    ["What is Cash not invested yet?", "Money inside a copy position that is not in an open position, for example after a trade closed or while the investor holds cash. It is part of the copy position's value."],
    ["How is Projected income worked out?", "For each dividend-paying stock or ETF you hold, it takes the dividends already announced, plus the payments of the past 12 months moved forward one year, and multiplies them by the units you hold now. It is an estimate before tax that assumes nothing changes: companies can change their dividends, and your investors can buy or sell. Dividend data comes from Massive (formerly Polygon) and covers US-listed stocks and ETFs."]
  ]]
];

function renderFaq() {
  var out = '<section class="sec"><h1>FAQ</h1><p class="lede">Pick a section, then open a question. Copying rules come from eToro\'s CopyTrader page.</p><nav class="faqnav">' +
    FAQ.map(function (g) { return '<a href="#' + g[0] + '">' + esc(g[1]) + "</a>"; }).join("") + "</nav>" +
    '<input type="search" class="faqsearch" data-faqsearch placeholder="Search the questions" aria-label="Search the questions"><p class="secnote faqnone" hidden>No question matches that.</p>';
  FAQ.forEach(function (g) {
    out += '<div class="faqsec" id="' + g[0] + '"><h2>' + esc(g[1]) + "</h2>" + g[2].map(function (q) { return "<details><summary>" + esc(q[0]) + "</summary><p>" + esc(q[1]) + "</p></details>"; }).join("") + "</div>";
  });
  return out + "</section>";
}

var VIEWS = { "": renderHome, changes: renderChanges, insights: renderInsights, "pro-investors": renderPros, faq: renderFaq };
/* Renders the page for the current address. Called by main.js once the data layer has loaded. */
function renderPage() {
  var path = location.pathname.replace(/^\/|\/$|\.html$/g, "").replace(/^index$/, ""), m = document.getElementById("view"), q = new URLSearchParams(location.search), html, title = "";
  if (VIEWS[path]) { html = VIEWS[path](); title = { "": "Home", changes: "Latest moves", history: "Transaction history", insights: "Copy insights", "pro-investors": "Your Pro Investors", faq: "FAQ" }[path]; }
  else if (path === "instrument") { var s = (q.get("s") || "").toUpperCase().slice(0, 20); html = renderInstrument(s); title = INS[s] ? s : "Not found"; }
  else if (path === "investor") { var u = (q.get("u") || "").slice(0, 40); html = renderInvestor(u); title = copyOf(u) ? u : "Not found"; }
  else { html = '<h1>Not found</h1><p class="lede"><a href="/">Back to Home</a></p>'; title = "Not found"; }
  m.innerHTML = html;
  document.title = title + " · Copy Dashboard";
  var navPath = path === "investor" ? "pro-investors" : path === "instrument" ? "" : path;
  Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) { a.className = a.getAttribute("href") === "/" + navPath ? "on" : ""; });
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
}
