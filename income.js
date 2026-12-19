/* Projected income on Home: the dividends you would receive over the next 12 months if nothing changes.
   For each dividend-paying holding: dividends already announced (pay date from today on), plus each payment
   of the past 12 months moved forward one year, times the units held now across all copy positions.
   Sell (short) positions are left out, because a short position pays dividends rather than receiving them.
   It is an estimate before tax. Rendering only; it reads DIVS from the data layer. */
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function cdDay(s) { var p = s.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
function cdProjectIncome() {
  var now = new Date(), start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  var end = new Date(Date.UTC(start.getUTCFullYear() + 1, start.getUTCMonth(), start.getUTCDate()));
  var units = {}, months = [], byStock = {}, total = 0;
  POS.forEach(function (p) { if (p[8] !== false) units[p[0]] = (units[p[0]] || 0) + p[3]; });
  for (var m = 0; m < 12; m++) months.push({ d: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, 1)), v: 0 });
  Object.keys(units).forEach(function (t) {
    var list = DIVS[t]; if (!list || !list.length) return;
    var pays = [], lastAnnounced = start;
    list.forEach(function (x) { var d = cdDay(x[1]); if (d >= start) { pays.push([d, x[2]]); if (d > lastAnnounced) lastAnnounced = d; } });
    list.forEach(function (x) {
      var d = cdDay(x[1]); if (d >= start) return;
      var f = new Date(Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate()));
      if (f > lastAnnounced) pays.push([f, x[2]]);
    });
    pays.forEach(function (x) {
      if (x[0] < start || x[0] >= end) return;
      var amt = x[1] * units[t], i = (x[0].getUTCFullYear() - start.getUTCFullYear()) * 12 + x[0].getUTCMonth() - start.getUTCMonth();
      if (i < 0 || i > 11) return;
      months[i].v += amt; total += amt;
      var s = byStock[t] || (byStock[t] = { t: t, v: 0, next: null, n: 0 });
      s.v += amt; s.n++; if (!s.next || x[0] < s.next) s.next = x[0];
    });
  });
  return { months: months, total: total, stocks: Object.keys(byStock).map(function (k) { return byStock[k]; }).sort(function (a, b) { return b.v - a.v; }) };
}
function incomeSection() {
  var head = '<section class="sec income"><div class="sechead"><h2>Projected income</h2><p>Dividends you would receive over the next 12 months if nothing changes. An estimate, before tax.</p></div>';
  if (!DIVON) return head + '<p class="editnote">Projected income will show here once dividend data is connected.</p></section>';
  var P = cdProjectIncome();
  if (!P.total) return head + '<p class="editnote">None of your holdings is expected to pay a dividend in the next 12 months.</p></section>';
  var max = Math.max.apply(null, P.months.map(function (m) { return m.v; })) || 1;
  var bars = P.months.map(function (m) {
    var lab = MONTHS[m.d.getUTCMonth()] + (m.d.getUTCMonth() === 0 ? " " + String(m.d.getUTCFullYear()).slice(2) : "");
    return '<div class="ibar" title="' + MONTHS[m.d.getUTCMonth()] + " " + m.d.getUTCFullYear() + ": " + money(m.v) + '"><span class="iv">' + (m.v ? money(m.v, m.v < 100 ? 2 : 0) : "") + '</span><i style="height:' + (m.v / max * 100).toFixed(1) + '%"></i><span class="im">' + lab + "</span></div>";
  }).join("");
  var top = P.stocks.slice(0, 5).map(function (s) {
    return '<tr class="link" data-href="/instrument?s=' + s.t + '"><td><a class="ins" href="/instrument?s=' + s.t + '">' + badge(s.t) + '<span><span class="title"><span class="sym">' + s.t + "</span> " + esc(INS[s.t].n) + '</span></span></a></td><td class="hide-sm">' + s.n + (s.n === 1 ? " payment" : " payments") +
      '</td><td class="hide-sm">' + s.next.getUTCDate() + " " + MONTHS[s.next.getUTCMonth()] + " " + s.next.getUTCFullYear() + '</td><td class="gold">' + money(s.v) + "</td></tr>";
  }).join("");
  var more = P.stocks.length > 5 ? '<p class="imore">And ' + (P.stocks.length - 5) + " more dividend-paying holdings.</p>" : "";
  return head + '<div class="ibox"><div class="itot"><span>Next 12 months</span><b class="gold">' + money(P.total) + '</b><em>About ' + money(P.total / 12) + ' a month on average</em></div><div class="ibars">' + bars + "</div></div>" +
    '<table class="hold"><thead><tr><th>Paid by</th><th class="hide-sm">Payments</th><th class="hide-sm">Next payment</th><th>Next 12 months</th></tr></thead><tbody>' + top + "</tbody></table>" + more + "</section>";
}

/* A picture that fails to load is removed, so the letter square under it shows (inline onerror is blocked by the CSP). */
document.addEventListener("error", function (e) {
  var t = e.target;
  if (t && t.tagName === "IMG" && t.parentNode && /(^| )(av|tk|tkbig)( |$)/.test(t.parentNode.className)) t.parentNode.removeChild(t);
}, true);
