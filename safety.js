/* Copy position safety card on each investor page: plain facts about how spread out and how
   leveraged this copy position is. Rendering only; no advice. Adds a section to the page app.js draws. */
var cdBaseInvestor = renderInvestor;
/* Category colours: distinct, and never green or red (those mean gain and loss). */
var SPREAD_COLOURS = ["#2f6fde", "#d9822b", "#7c4dcc", "#0f9d8a", "#e0b000", "#3949ab", "#8d6e63", "#4fa3d1", "#a25ca8", "#5b5f66", "#c9a26b", "#a0a4a8"];
function cdSpread(title, parts, tot) {
  var keys = Object.keys(parts).sort(function (a, b) { return parts[b] - parts[a]; });
  if (!tot || !keys.length) return '<div class="spread"><p class="sptitle">' + title + "</p><p class=\"spna\">n/a</p></div>";
  var bar = keys.map(function (k, i) { return '<i style="width:' + (parts[k] / tot * 100).toFixed(2) + "%;background:" + SPREAD_COLOURS[i % SPREAD_COLOURS.length] + '"></i>'; }).join("");
  var leg = keys.map(function (k, i) { return '<span><b style="background:' + SPREAD_COLOURS[i % SPREAD_COLOURS.length] + '"></b>' + esc(k) + " " + sharePct(parts[k] / tot * 100) + "</span>"; }).join("");
  return '<div class="spread"><p class="sptitle">' + title + '</p><div class="alloc">' + bar + '</div><div class="legend">' + leg + "</div></div>";
}
renderInvestor = function (n) {
  var html = cdBaseInvestor(n), c = copyOf(n), mark = '<section class="sec"><div class="sechead"><h2>What this copy position holds';
  if (!c || html.indexOf(mark) < 0) return html;
  var all = COPIES.reduce(function (s, x) { return s + x[2]; }, 0), rows = POS.filter(function (p) { return p[1] === n; });
  var by = {}, types = {}, secs = {}, tot = 0, win = 0, buys = 0, sells = 0, lev = 0, maxLev = null, levKnown = 0;
  rows.forEach(function (p) {
    var I = INS[p[0]], v = p[3] * I.p;
    by[p[0]] = (by[p[0]] || 0) + v; tot += v; if (I.p >= p[4]) win++;
    types[I.type || "Other"] = (types[I.type || "Other"] || 0) + v;
    secs[I.sec || "Other"] = (secs[I.sec || "Other"] || 0) + v;
    if (p[8] === true) buys++; else if (p[8] === false) sells++;
    if (p[7] !== null && p[7] !== undefined) { levKnown++; if (p[7] > 1) lev++; maxLev = Math.max(maxLev || 1, p[7]); }
  });
  var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; })[0];
  var f = function (label, val, note) { return "<div><span>" + label + "</span><b>" + val + "</b>" + (note ? "<em>" + note + "</em>" : "") + "</div>"; };
  var levVal = levKnown ? (lev ? lev + " of " + rows.length : "None") : "n/a";
  var levNote = levKnown ? (lev ? "positions use leverage, highest " + maxLev + "x" : "every position is 1x") : "";
  var card = '<section class="sec safety"><div class="sechead"><h2>Copy position safety</h2><p>Facts about how spread out this copy position is</p></div><div class="sgrid">' +
    f("Share of your copied money", all ? (c[2] / all * 100).toFixed(1) + "%" : "n/a", money(c[2]) + " of " + money(all)) +
    f("Largest holding", top ? top : "n/a", top && tot ? (by[top] / tot * 100).toFixed(1) + "% of this copy position's holdings" : "") +
    f("Different instruments", String(Object.keys(by).length), rows.length + " open position" + (rows.length === 1 ? "" : "s")) +
    f("Positions in profit", rows.length ? win + " of " + rows.length : "n/a", "") +
    f("Leveraged positions", levVal, levNote) +
    f("Buys and sells", buys + sells ? buys + " buy" + (buys === 1 ? "" : "s") + ", " + sells + " sell" + (sells === 1 ? "" : "s") : "n/a", sells ? "a sell gains when the price falls" : (buys ? "no sell (short) positions" : "")) +
    f("Copy stop-loss", (function () { var sl = slInfo(c); return sl.slv === null || isNaN(sl.slv) || !c[1] ? "n/a" : Math.max(0, (1 - sl.slv / c[1]) * 100).toFixed(0) + "%"; })(), "below the amount invested, at " + money(slInfo(c).slv)) +
    '</div><div class="spreads">' + cdSpread("By asset type", types, tot) + cdSpread("By sector", secs, tot) + "</div></section>";
  html = html.replace(mark, card + mark);
  // Phones: the stop-loss and safety cards fold behind one button so the page is shorter.
  var sl = html.indexOf('<section class="sec"><div class="sechead"><h2>Your copy stop-loss'), at = html.indexOf(mark);
  if (sl >= 0 && at > sl) html = html.slice(0, sl) + '<p class="mmorebtn"><button type="button" data-mmore>Show stop-loss and how spread out it is</button></p><div class="mmore">' + html.slice(sl, at) + "</div>" + html.slice(at);
  return html;
};
