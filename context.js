/* Copy insights: each copy position in context, so one red day reads against the whole story.
   Since you started, today's move next to the S&P 500's, money from closed trades and dividends, and simple milestones.
   Facts from eToro, not advice. */
function ctxStart(c) {
  if (c[12]) return { t: c[12], sure: true };
  var t = 0; POS.forEach(function (r) { if (r[1] === c[0] && r[11] && (!t || r[11] < t)) t = r[11]; });
  return t ? { t: t, sure: false } : null;
}
function ctxMonthsSince(t) { var a = new Date(t), b = new Date(); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0); }
function ctxSpan(m) { var y = Math.floor(m / 12), r = m % 12; return (y ? y + (y === 1 ? " year" : " years") : "") + (y && r ? " " : "") + (r || !y ? r + (r === 1 ? " month" : " months") : ""); }
function ctxSigned(v) { return Math.abs(v) < 0.5 ? money(0, 0) : (v > 0 ? "+" : "-") + money(Math.abs(v), 0); }
function ctxPct(x) { if (Math.abs(x) < 0.0005) return "0.0%"; return (x > 0 ? "+" : "") + (x * 100).toFixed(1) + "%"; }
function ctxCls(x) { return x > 0.00005 ? "up" : x < -0.00005 ? "down" : ""; }
/* Milestones: plain facts about time and where the copy stands against the money put in. */
function ctxChips(c) {
  var out = [], s = ctxStart(c);
  if (s) { var m = ctxMonthsSince(s.t); if (m >= 1) out.push((s.sure ? "" : "At least ") + ctxSpan(m) + " copying"); else out.push("Started this month"); }
  if (c[1] > 0) out.push(c[2] >= c[1] ? "Above what you put in" : ctxPct((c[2] - c[1]) / c[1]).replace("-", "") + " below what you put in");
  return out.map(function (x) { return '<span class="ctxchip">' + esc(x) + "</span>"; }).join("");
}
function ctxCard(c, today) {
  var res = c[2] - c[1], pctAll = c[1] > 0 ? res / c[1] : 0, closed = c[11], div = c[5] || 0, s = ctxStart(c);
  var t = today && today[c[0]];
  return '<div class="ctxinv"><div class="ddhead">' + person(c[0]) + '<span class="ctxchips">' + ctxChips(c) + "</span></div>" +
    '<div class="ddcards"><div><span>Since you started</span><b class="' + ctxCls(res) + '">' + ctxSigned(res) + "</b><em>" + ctxPct(pctAll) + " on " + money(c[1], 0) + " put in</em></div>" +
    "<div><span>" + (t ? t.label : "Today") + "</span><b class=\"" + (t ? ctxCls(t.v) : "") + '">' + (t ? ctxSigned(t.v) : "…") + "</b><em>" + (t ? ctxPct(t.p) + " of its value" : "working it out") + "</em></div>" +
    "<div><span>Closed trades so far</span><b class=\"" + ctxCls(closed || 0) + '">' + (closed === null || closed === undefined ? "–" : ctxSigned(closed)) + "</b><em>" +
    (div ? "plus " + money(div, 0) + " in dividends" : CD.account === "demo" ? "no dividends in demo data" : "no dividends yet") + "</em></div></div>" +
    (s ? '<p class="ctxnote">' + (s.sure ? "Copying since " : "Oldest position still open: ") + new Date(s.t).getDate() + " " + MON[new Date(s.t).getMonth()] + " " + new Date(s.t).getFullYear() + ".</p>" : "") + "</div>";
}
function ctxWrap(mkt, today) {
  var list = COPIES.slice().sort(function (a, b) { return (b[2] || 0) - (a[2] || 0); });
  var cards = list.map(function (c) { return ctxCard(c, today); });
  return '<div class="sechead"><h2>Your copy positions, the whole story</h2><p>Facts, not advice</p></div>' +
    (mkt ? '<p class="ctxmkt">' + mkt + "</p>" : "") +
    cards.slice(0, 3).join("") + (cards.length > 3 ? '<details class="ddmore"><summary>Show the other copy positions</summary>' + cards.slice(3).join("") + "</details>" : "") +
    '<p class="rbnote">"Since you started" is the value now against the money put in (deposits minus withdrawals), as eToro counts it. "Closed trades so far" is eToro\'s own total for trades closed inside the copy position. ' +
    (CD.source === "etoro" ? "The day's move is rebuilt from eToro prices for the positions held now, so treat it as an estimate." : "Sample data.") + "</p>";
}
/* The day's move for each copy position and in total, from the rebuilt daily values. prevDate: the day to compare with (yyyy-mm-dd). */
function ctxToday(prevDate, label) {
  var days = rbDays(), k = days.indexOf(prevDate); if (k < 0) k = days.length - 2;
  var out = {}, tot = 0, base = 0;
  COPIES.forEach(function (c) {
    var d = rbSeries(c[0]).d, v = d[d.length - 1] - d[k];
    out[c[0]] = { v: v, p: d[k] ? v / d[k] : 0, label: label }; tot += v; base += d[k];
  });
  out._all = { v: tot, p: base ? tot / base : 0 };
  return out;
}
function ctxDay(ds) { var d = new Date(ds + "T12:00:00Z"); return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()]; }
function fillContext() {
  var box = document.getElementById("ctxsec"); if (!box || !COPIES.length) return;
  if (CD.source !== "etoro") {
    var today = {}, tot = 0, base = 0;
    COPIES.forEach(function (c) { var d = series("c" + c[0], c[1], c[2], 0.06).d, v = d[d.length - 1] - d[d.length - 2]; today[c[0]] = { v: v, p: v / d[d.length - 2], label: "Since yesterday" }; tot += v; base += d[d.length - 2]; });
    setTimeout(cdFold, 0); box.innerHTML = ctxWrap("Since yesterday: the S&amp;P 500 moved -0.8%, and your copy positions moved " + ctxPct(tot / base) + " (" + ctxSigned(tot) + "). Sample data.", today);
    return;
  }
  box.innerHTML = ctxWrap("", null); cdFold();
  var mkt = cdJson("/api/gain?market=1").catch(function () { return null; });
  var prices = new Promise(function (ok) { rbLoad(rbIds(""), null, ok); });
  Promise.all([mkt, prices]).then(function (got) {
    var m = got[0], todayStr = new Date().toISOString().slice(0, 10), line = "", prev = null, label = "Since yesterday";
    if (m && m.closes && m.closes.length >= 2) {
      var cl = m.closes.slice(), last = cl[cl.length - 1];
      if (last[0] === todayStr) cl.pop();
      prev = cl[cl.length - 1];
      label = "Since " + ctxDay(prev[0]) + "'s close";
    }
    var today = ctxToday(prev ? prev[0] : null, label), all = today._all;
    if (prev && m.now) {
      var sp = (m.now - prev[1]) / prev[1];
      line = label + ": the S&amp;P 500 moved <b class=\"" + ctxCls(sp) + "\">" + ctxPct(sp) + "</b>, and your copy positions moved <b class=\"" + ctxCls(all.p) + "\">" + ctxPct(all.p) + "</b> (" + ctxSigned(all.v) + ")." +
        (Math.abs(sp) < 0.0005 ? " The US market hasn't moved since then, so most of today's change is from crypto and markets that are open." : "");
    } else line = label + ": your copy positions moved <b class=\"" + ctxCls(all.p) + "\">" + ctxPct(all.p) + "</b> (" + ctxSigned(all.v) + "). The S&amp;P 500's move couldn't be loaded just now.";
    box.innerHTML = ctxWrap(line, today); cdFold();
  });
}

/* Copy insights is long, so most sections start folded: a title and one line, tap to open.
   Open by default: Since your last visit and the whole-story section. Each person's choice is kept in this browser. */
var FOLD = {
  "Since your last visit": { open: true },
  "ctxsec": { open: true },
  "About your positions": { sum: "Your biggest holdings, overlap between investors, leverage and cash" },
  "ddsec": { sum: "Each investor's biggest fall in 5 years, and how long it took to get back" },
  "Your investors, side by side": { sum: "Risk score, their return this year and your result, per investor" },
  "Distance to your copy stop-loss": { sum: "How far each copy position can fall before eToro closes it" },
  "Month by month": { sum: "Positions opened and closed each month" }
};
function foldKey(s) { var h = s.querySelector(".sechead h2"); return s.id && FOLD[s.id] ? s.id : h ? (h.getAttribute("data-en") || h.textContent.trim()) : ""; }
function cdFold() {
  if (location.pathname.replace(/\/$/, "") !== "/insights") return;
  var view = document.getElementById("view"); if (!view) return;
  Array.prototype.forEach.call(view.querySelectorAll("section.sec"), function (s) {
    var k = foldKey(s), f = FOLD[k]; if (!f) return;
    if (!s.classList.contains("foldable")) {
      var saved = null; try { saved = localStorage.getItem("cd_fold_" + k); } catch (e) {}
      s.classList.add("foldable");
      if (saved ? saved === "closed" : !f.open) s.classList.add("fold");
      if (f.sum) s.setAttribute("data-sum", f.sum);
    }
    var head = s.querySelector(".sechead");
    if (head && !head.hasAttribute("role")) { head.setAttribute("role", "button"); head.setAttribute("tabindex", "0"); }
    if (head) head.setAttribute("aria-expanded", s.classList.contains("fold") ? "false" : "true");
  });
  var top = view.querySelector("section.sec .lede");
  if (top && !view.querySelector(".foldall")) top.insertAdjacentHTML("afterend", '<p class="foldall"><a href="#" data-foldall="open">Open all</a> · <a href="#" data-foldall="close">Close all</a></p>');
}
function foldSet(s, closed) {
  s.classList.toggle("fold", closed);
  try { localStorage.setItem("cd_fold_" + foldKey(s), closed ? "closed" : "open"); } catch (e) {}
  var head = s.querySelector(".sechead"); if (head) head.setAttribute("aria-expanded", closed ? "false" : "true");
}
document.addEventListener("click", function (e) {
  var all = e.target.closest && e.target.closest("[data-foldall]");
  if (all) { e.preventDefault(); Array.prototype.forEach.call(document.querySelectorAll("#view section.foldable"), function (s) { foldSet(s, all.getAttribute("data-foldall") === "close"); }); return; }
  var head = e.target.closest && e.target.closest("section.foldable > .sechead");
  if (!head || (e.target.closest("a") && !e.target.closest("a").hasAttribute("data-foldall"))) return;
  foldSet(head.parentNode, !head.parentNode.classList.contains("fold"));
});
document.addEventListener("keydown", function (e) {
  if (e.key !== "Enter" && e.key !== " ") return;
  var head = e.target.closest && e.target.closest("section.foldable > .sechead");
  if (head) { e.preventDefault(); foldSet(head.parentNode, !head.parentNode.classList.contains("fold")); }
});
