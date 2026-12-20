/* Trade history page: rendering only, using the helpers in app.js and HIST from the data layer. */
function hdate(d) { var p = d.split("-"); return Number(p[2]) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(p[1]) - 1] + " " + p[0]; }
function renderHistory(q) {
  var fu = q.get("u") || "", fs = (q.get("s") || "").toUpperCase(), ft = q.get("t") || "";
  if (!INV[fu]) fu = ""; if (!INS[fs]) fs = ""; if (ft !== "open" && ft !== "close") ft = "";
  var out = '<h1>Transaction history</h1><p class="lede">Every trade in your copy positions, newest first: positions opened and positions closed, with the profit or loss on each close.</p>';
  if (!HIST.length) return '<section class="sec">' + out + '<p class="editnote">Transaction history will show here once your eToro data is connected.</p></section>';
  var sel = function (name, label, opts, cur) {
    return '<label class="filt"><span>' + label + '</span><select data-filter="' + name + '"><option value="">All</option>' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></label>";
  };
  out += '<div class="filters">' + sel("u", "Investor", Object.keys(INV).sort().map(function (n) { return [n, n]; }), fu) +
    sel("s", "Instrument", Object.keys(INS).sort().map(function (t) { return [t, t + " " + INS[t].n]; }), fs) +
    sel("t", "Type", [["open", "Opened"], ["close", "Closed"]], ft) + "</div>";
  var rows = HIST.filter(function (h) { return (!fu || h[1] === fu) && (!fs || h[3] === fs) && (!ft || h[2] === ft); })
    .sort(function (a, b) { return a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0; });
  var closes = rows.filter(function (h) { return h[2] === "close"; }), net = closes.reduce(function (s, h) { return s + (h[7] || 0); }, 0);
  /* When eToro lists no closed trades for these copies (its Demo history leaves copied trades out), show eToro's
     own per-copy total of closed trades instead, so it is clear closes happened. */
  if (!HIST.some(function (h) { return h[2] === "close"; })) {
    var withClosed = COPIES.filter(function (c) { return c[11] !== null && c[11] !== undefined && c[11] !== 0 && (!fu || c[0] === fu); });
    if (withClosed.length) out += '<div class="editnote"><p>eToro\'s trade history' + (CD.account === "demo" ? " for a demo account" : "") + " doesn't list the trades closed inside your copy positions, so they can't be shown one by one. eToro's own totals for them:</p><p>" +
      withClosed.map(function (c) { return '<a href="' + ilink(c[0]) + '">' + esc(c[0]) + '</a> <b class="' + (c[11] >= 0 ? "up" : "down") + '">' + signed(c[11]) + "</b>"; }).join(" &middot; ") + "</p></div>";
  }
  out += '<p class="hsum"><b>' + rows.length + "</b> trade" + (rows.length === 1 ? "" : "s") + (closes.length ? ' &middot; Net on ' + closes.length + ' closed: <b class="' + (net >= 0 ? "up" : "down") + '">' + signed(net) + "</b>" : "") + "</p>";
  if (!rows.length) return '<section class="sec">' + out + '<p class="editnote">No trades match these filters.</p></section>';
  if (FEES) {
    var feeTot = FEES.openChg + FEES.closedChg, divTot = FEES.openDiv + FEES.closedDiv;
    out += '<div class="feebox"><div><span>Total fees</span><b class="' + (feeTot ? "loss" : "") + '">' + (feeTot ? "-" + money(feeTot) : money(0)) + '</b><em>Overnight fees: ' + money(FEES.openChg) + " on open positions, " + money(FEES.closedChg) + " on trades closed in the past year</em></div>" +
      '<div><span>Dividends</span><b class="' + (divTot ? "gain" : "") + '">' + (divTot ? "+" + money(divTot) : money(0)) + '</b><em>' + money(FEES.openDiv) + " on open positions, " + money(FEES.closedDiv) + " on trades closed in the past year</em></div></div>" +
      '<p class="secnote">eToro reports overnight fees and dividends together, per position. An amount in your favour counts as a dividend, an amount charged counts as a fee.</p>';
  }
  out += (typeof cdCsvButton === "function" ? '<p class="histtools">' + cdCsvButton("history") + "</p>" : "");
  out += '<table class="hist"><thead><tr><th>Trade</th><th class="hide-sm">Date</th><th class="hide-sm">Investor</th><th>Units</th><th class="hide-sm">Price</th><th class="hide-sm">Amount</th><th>P&amp;L</th></tr></thead><tbody>';
  rows.forEach(function (h, idx) {
    var kind = h[2] === "open" ? '<span class="kind open">Opened</span>' : '<span class="kind close">Closed' + (h[8] ? " &middot; " + h[8] : "") + "</span>";
    var who = h[1] ? '<a href="' + ilink(h[1]) + '">' + esc(h[1]) + "</a>" : '<span title="eToro\'s trade history does not say which copy position this trade was in">Copy position</span>';
    var sub = '<span class="nm only-sm">' + hdate(h[0]) + " &middot; " + (h[1] ? esc(h[1]) : "Copy position") + "</span>";
    out += '<tr' + (idx >= 100 ? ' class="xtra"' : "") + ' data-href="/instrument?s=' + h[3] + '"><td><a class="ins" href="/instrument?s=' + h[3] + '">' + badge(h[3]) + '<span><span class="title"><span class="sym">' + h[3] + "</span> " + kind + "</span>" + sub + "</span></a></td>" +
      '<td class="hide-sm">' + hdate(h[0]) + '</td><td class="hide-sm">' + who + "</td><td>" + units(h[4]) + '</td><td class="hide-sm">' + money(h[5]) + '</td><td class="hide-sm">' + money(h[6]) +
      "</td><td>" + (h[2] === "close" && h[7] !== null ? pill(h[7], signed(h[7])) : '<span class="muted">Open</span>') + "</td></tr>";
  });
  return '<section class="sec">' + out + "</tbody></table>" + (rows.length > 100 ? '<p class="showall"><button type="button" data-showall>Show all ' + rows.length + " trades</button></p>" : "") + "</section>";
}

VIEWS.history = function () { return renderHistory(new URLSearchParams(location.search)); };
