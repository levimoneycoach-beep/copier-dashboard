/* ---- Over-time charts (sample data) ---- */
/* Sample mode draws made-up series. eToro mode draws real price candles for instruments
   (via /api/candles); eToro's Public API has no value history for your own copy positions yet,
   so Home and investor pages say so instead of drawing a made-up line. */
var CHARTS = {}, CH_D = 365, CH_H = 168, CH_END = new Date(); CH_END.setMinutes(0, 0, 0);
var RANGES = [["1D", 24, "h", "past day"], ["1W", 168, "h", "past week"], ["1M", 30, "d", "past month"], ["1Q", 91, "d", "past 3 months"], ["1Y", 365, "d", "past year"]];
var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], WD = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
function rng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }
function bridge(r, n) { var w = [0], k; for (k = 1; k <= n; k++) w.push(w[k - 1] + (r() - 0.5)); return w.map(function (x, k) { return x - w[n] * k / n; }); }
function series(seed, start, end, vol) {
  var r = rng(seed), b = bridge(r, CH_D), d = [], h = [], k, j, s = vol * Math.sqrt(52 / CH_D);
  for (k = 0; k <= CH_D; k++) d.push(start * Math.pow(end / start, k / CH_D) * (1 + s * b[k]));
  d[CH_D] = end;
  for (j = 0; j < 7; j++) {
    var a = d[CH_D - 7 + j], z = d[CH_D - 6 + j], bb = bridge(r, 24);
    for (k = (j ? 1 : 0); k <= 24; k++) h.push(a * Math.pow(z / a, k / 24) * (1 + vol * 0.15 * bb[k]));
  }
  return { d: d, h: h };
}
function chDate(unit, back) { var t = new Date(CH_END); if (unit === "h") t.setHours(t.getHours() - back); else t.setDate(t.getDate() - back); return t; }
function hh(t) { return ("0" + t.getHours()).slice(-2) + ":00"; }
function chLabel(t, rg, full) {
  if (rg[0] === "1D") return full ? WD[t.getDay()] + " " + t.getDate() + " " + MON[t.getMonth()] + ", " + hh(t) : hh(t);
  if (rg[0] === "1W") return full ? WD[t.getDay()] + " " + t.getDate() + " " + MON[t.getMonth()] + ", " + hh(t) : WD[t.getDay()] + " " + t.getDate();
  return t.getDate() + " " + MON[t.getMonth()] + (full ? " " + t.getFullYear() : "");
}
function chart(id, title, s, refs) {
  CHARTS[id] = { s: s, refs: refs || [], rg: 4 };
  return '<section class="sec chartsec"><div class="sechead"><h2>' + title + '</h2><p>Sample data</p></div><div class="chart" id="' + id + '">' +
    '<div class="chtop"><div class="chsum"></div><div class="chtabs">' + RANGES.map(function (t, i) { return t[2] === "h" && !(s.h && s.h.length > 1) ? "" : '<button type="button" data-r="' + i + '"' + (i === 4 ? ' class="on"' : "") + ">" + t[0] + "</button>"; }).join("") + "</div></div>" +
    '<div class="chplot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none"></svg><div class="chy"></div><div class="chrefs"></div><div class="chv"></div><div class="chtip"></div></div><div class="chx"></div>' +
    (refs && refs.length ? '<div class="chkey">' + refs.map(function (r) { return '<span class="' + r.cls + '"><i></i>' + r.label + "</span>"; }).join("") + "</div>" : "") + "</div></section>";
}
function drawChart(id) {
  var C = CHARTS[id], el = document.getElementById(id); if (!el) return;
  var rg = RANGES[C.rg], src = rg[2] === "h" ? C.s.h : C.s.d, v = src.slice(Math.max(0, src.length - 1 - rg[1])).filter(function (x) { return x !== null; }), n = v.length - 1;
  var vlo = Math.min.apply(null, v), vhi = Math.max.apply(null, v), sp = (vhi - vlo) || vhi * 0.01;
  var refs = C.refs.map(function (r) { return r.v >= vlo - sp * 0.6 && r.v <= vhi + sp * 0.6 ? r : null; });
  Array.prototype.forEach.call(el.querySelectorAll(".chkey span"), function (k, i) { k.style.display = refs[i] ? "" : "none"; });
  refs = refs.filter(Boolean);
  var all = v.concat(refs.map(function (r) { return r.v; }));
  var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.08 || hi * 0.05; lo -= pad; hi += pad;
  var X = function (k) { return k / n * 1000; }, Y = function (x) { return (1 - (x - lo) / (hi - lo)) * 300; };
  var d = v[n] - v[0], col = d >= 0 ? "#3d8f1f" : "#c0392b";
  var line = v.map(function (x, k) { return (k ? "L" : "M") + X(k).toFixed(1) + " " + Y(x).toFixed(1); }).join("");
  el.querySelector("svg").innerHTML = [0.25, 0.5, 0.75].map(function (f) { return '<line x1="0" x2="1000" y1="' + f * 300 + '" y2="' + f * 300 + '" class="grid" vector-effect="non-scaling-stroke"/>'; }).join("") +
    '<path d="' + line + 'L1000 300L0 300Z" fill="' + col + '" opacity=".10"/><path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>';
  el.querySelector(".chrefs").innerHTML = refs.map(function (r) { return '<div class="ref ' + r.cls + '" style="top:' + (Y(r.v) / 3).toFixed(2) + '%"><span>' + money(r.v, 0) + "</span></div>"; }).join("");
  el.querySelector(".chy").innerHTML = [hi - pad, lo + pad].filter(function (x) { return !refs.some(function (r) { return Math.abs(Y(r.v) - Y(x)) < 18; }); }).map(function (x) { return '<span style="top:' + (Y(x) / 3).toFixed(2) + '%">' + money(x, x < 1000 ? 2 : 0) + "</span>"; }).join("");
  var tAt = function (k) { return chDate(rg[2], n - k); };
  el.querySelector(".chx").innerHTML = [0, Math.round(n / 3), Math.round(2 * n / 3), n].map(function (k) { return "<span>" + (k === n ? "Now" : chLabel(tAt(k), rg)) + "</span>"; }).join("");
  el.querySelector(".chsum").innerHTML = '<b class="' + (d >= 0 ? "up" : "down") + '">' + signed(d) + " (" + (d >= 0 ? "+" : "") + (d / v[0] * 100).toFixed(Math.abs(d / v[0] * 100) < 1 ? 2 : 1) + "%)</b><span> " + rg[3] + "</span>";
  var plot = el.querySelector(".chplot"), vl = el.querySelector(".chv"), tip = el.querySelector(".chtip");
  function at(e) {
    var b = plot.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - b.left, k = Math.max(0, Math.min(n, Math.round(cx / b.width * n)));
    var px = k / n * 100; vl.style.left = px + "%"; vl.style.display = "block";
    tip.innerHTML = "<b>" + money(v[k]) + "</b>" + chLabel(tAt(k), rg, true); tip.style.display = "block";
    tip.style.left = Math.min(Math.max(px, 16), 84) + "%"; tip.style.top = Math.max(0, Y(v[k]) / 3 - 24) + "%";
  }
  plot.onmousemove = at; plot.ontouchstart = at; plot.ontouchmove = at;
  plot.onmouseleave = function () { vl.style.display = tip.style.display = "none"; };
}
function initCharts() {
  Object.keys(CHARTS).forEach(function (id) {
    var el = document.getElementById(id); if (!el) return; drawChart(id);
    Array.prototype.forEach.call(el.querySelectorAll(".chtabs button"), function (b) {
      b.onclick = function () { CHARTS[id].rg = +b.getAttribute("data-r"); Array.prototype.forEach.call(el.querySelectorAll(".chtabs button"), function (x) { x.className = x === b ? "on" : ""; }); drawChart(id); };
    });
  });
}
/* Adds the over-time chart under the summary panel on Home, instrument and investor pages. */
function chartNote(title, text) {
  return '<section class="sec chartsec"><div class="sechead"><h2>' + title + '</h2></div><div class="chart chnote"><p>' + text + "</p></div></section>";
}
/* While a chart's prices load: the same box, same height, so nothing below it moves when the line arrives. */
function chSkel(title, sub, note) {
  return '<section class="sec chartsec" aria-busy="true"><div class="sechead"><h2>' + title + "</h2><p>" + (sub || "&nbsp;") + '</p></div><div class="chart"><div class="chtop"><div class="chsum"><span>' + (note || sk("150px")) + '</span></div><div class="chtabs off">' +
    RANGES.slice(2).map(function (t) { return '<button type="button" disabled>' + t[0] + "</button>"; }).join("") + '</div></div><div class="chplot sk"></div><div class="chx"><span>&nbsp;</span></div><div class="chkey"></div></div></section>';
}
/* Real mode: rebuild past values from eToro's daily prices for the positions held now.
   Value on a day = cash in the copy positions today + each position valued at that day's close
   (amount x (1 + direction x leverage x (close / open rate - 1))), or its amount before the day it opened. */
var RB_NOTE = "An estimate, from eToro's daily prices for the positions you hold now. Closed positions and money added or taken out are not in it.";
function phKey(id) { return "cd_ph_" + new Date().toISOString().slice(0, 10) + "_" + id; }
function phGet(id) { try { var v = localStorage.getItem(phKey(id)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function phPut(id, rows) { try { localStorage.setItem(phKey(id), JSON.stringify(rows)); } catch (e) {} }
function phTidy() { try { var today = "cd_ph_" + new Date().toISOString().slice(0, 10) + "_"; Object.keys(localStorage).forEach(function (k) { if (k.indexOf("cd_ph_") === 0 && k.indexOf(today) !== 0) localStorage.removeItem(k); }); } catch (e) {} }
/* Shared by the value graph and the drawdown on Copy insights: daily closes per instrument, kept for the day. */
var RB_CLOSES = {}, RB_DAYS = null;
function rbDays() { if (!RB_DAYS) { RB_DAYS = []; for (var k = CH_D; k >= 0; k--) { var t = new Date(); t.setUTCDate(t.getUTCDate() - k); RB_DAYS.push(t.toISOString().slice(0, 10)); } } return RB_DAYS; }
function rbAlign(list) { var m = {}, out = [], last = null, first = null; list.forEach(function (x) { m[x[0]] = x[1]; if (first === null) first = x[1]; });
  rbDays().forEach(function (d) { if (m[d] !== undefined) last = m[d]; out.push(last !== null ? last : first); }); return out; }
function rbRows(user) { return POS.filter(function (r) { return (!user || r[1] === user) && INS[r[0]] && r[9] !== null && r[9] !== undefined; }); }
function rbNowVal(r) { var dir = r[8] === false ? -1 : 1; return Math.max(0, r[9] + dir * (INS[r[0]].p - r[4]) * r[3]); }
function rbIds(user) { var byId = {}; rbRows(user).forEach(function (r) { var i = INS[r[0]].id; byId[i] = (byId[i] || 0) + rbNowVal(r); }); return Object.keys(byId).sort(function (a, b) { return byId[b] - byId[a]; }); }
/* Fetch the closes not yet loaded (10 instruments a call), then call done(). progress(done, total) runs along the way. */
function rbLoad(ids, progress, done) {
  phTidy();
  var n = 0, todo = ids.filter(function (i) { if (RB_CLOSES[i]) { n++; return false; } var c = phGet(i); if (c) { RB_CLOSES[i] = rbAlign(c); n++; return false; } return true; });
  var batches = [], k; for (k = 0; k < todo.length; k += 10) batches.push(todo.slice(k, k + 10));
  if (!batches.length) return done();
  var b = 0;
  (function next() {
    var ask = batches[b++];
    cdJson("/api/pricehist?ids=" + ask.join(",")).then(function (got) {
      ask.forEach(function (i) { if (got && Array.isArray(got[i]) && got[i].length) { phPut(i, got[i]); RB_CLOSES[i] = rbAlign(got[i]); } n++; });
    }).catch(function () { n += ask.length; }).then(function () {
      if (b >= batches.length) return done();
      if (progress && (b === 1 || b % 3 === 0)) progress(n, ids.length);
      setTimeout(next, 400);
    });
  })();
}
/* Value of one copy position (or all of them) on each of the past 366 days. */
function rbSeries(user) {
  var rows = rbRows(user), days = rbDays();
  var cash = 0; COPIES.forEach(function (c) { if (!user || c[0] === user) cash += (c[2] || 0) - (c[8] || 0) - (c[9] || 0); });
  var openNow = rows.reduce(function (s, r) { return s + rbNowVal(r); }, 0);
  var raw = days.map(function (d, k) {
    var dayEnd = Date.parse(d + "T23:59:59Z");
    return rows.reduce(function (s, r) {
      var c = RB_CLOSES[INS[r[0]].id], lev = r[7] || 1, dir = r[8] === false ? -1 : 1;
      if (r[11] && dayEnd < r[11]) return s + r[9];
      if (!c || !c[k] || !r[10]) return s + rbNowVal(r);
      return s + Math.max(0, r[9] * (1 + dir * lev * (c[k] / r[10] - 1)));
    }, 0);
  });
  var f = raw[CH_D] > 0 ? openNow / raw[CH_D] : 1; if (f < 0.8 || f > 1.25) f = 1;
  return { d: raw.map(function (x) { return cash + x * f; }), h: [] };
}
function rebuildChart(hero, id, title, user, refs) {
  if (!COPIES.length || !POS.length) return; // nothing to draw for an account with no copy positions
  var ids = rbIds(user), note = '<p class="rbnote">' + RB_NOTE + "</p>";
  hero.insertAdjacentHTML("afterend", '<div id="rb-' + id + '">' + chSkel(title, "Rebuilt from eToro prices", "Loading prices") + note + "</div>");
  var wrap = document.getElementById("rb-" + id);
  rbLoad(ids, function (n, tot) { var el = wrap.querySelector(".chsum span"); if (el) el.textContent = "Loading prices: " + n + "/" + tot; }, function () {
    wrap.innerHTML = chart(id, title, rbSeries(user), refs).replace("<p>Sample data</p>", "<p>Rebuilt from eToro prices</p>") + note;
    initCharts();
  });
}

/* Biggest drop (max drawdown) and time to recover, from a daily value series. */
function maxDrawdown(v) {
  var peak = v[0], pi = 0, best = null, k;
  for (k = 1; k < v.length; k++) {
    if (v[k] >= peak) { peak = v[k]; pi = k; continue; }
    var dd = (peak - v[k]) / peak;
    if (!best || dd > best.dd) best = { dd: dd, pk: pi, tr: k, peak: peak, low: v[k] };
  }
  if (!best || best.dd < 0.001) return null;
  best.rec = null;
  for (k = best.tr + 1; k < v.length; k++) if (v[k] >= best.peak) { best.rec = k; break; }
  var hi = Math.max.apply(null, v); best.fromHigh = hi > 0 ? (hi - v[v.length - 1]) / hi : 0; best.hi = hi;
  return best;
}
/* Biggest drop and recovery for each investor you copy, from their monthly returns on eToro (their whole record). */
function ddMonth(t) { return MON[t.getUTCMonth()] + " " + t.getUTCFullYear(); }
function ddMonths(n) { return n + (n === 1 ? " month" : " months"); }
/* Every fall from a high: how deep, when, and whether (and when) it got back. */
function ddEpisodes(v) {
  var out = [], peak = v[0], pk = 0, cur = null;
  for (var k = 1; k < v.length; k++) {
    if (v[k] >= peak) { if (cur) { cur.rec = k; out.push(cur); cur = null; } peak = v[k]; pk = k; continue; }
    var dd = (peak - v[k]) / peak;
    if (!cur) cur = { pk: pk, tr: k, dd: dd, rec: null };
    else if (dd > cur.dd) { cur.dd = dd; cur.tr = k; }
  }
  if (cur) out.push(cur);
  return out;
}
/* Small picture of one investor's record: the line, the biggest drop shaded, the high and the low marked. */
function ddSvg(v, m, lab) {
  var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), sp = (hi - lo) || hi * 0.01, W = 1000, H = 220, n = v.length - 1;
  var X = function (k) { return (k / n * W).toFixed(1); }, Y = function (x) { return (8 + (1 - (x - lo) / sp) * (H - 16)).toFixed(1); };
  var line = v.map(function (x, k) { return (k ? "L" : "M") + X(k) + " " + Y(x); }).join("");
  var end = m.rec === null ? n : m.rec, peak = v[m.pk];
  return '<svg class="ddsvg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true">' +
    '<rect x="' + X(m.pk) + '" y="0" width="' + Math.max(2, X(end) - X(m.pk)).toFixed(1) + '" height="' + H + '" class="ddband"/>' +
    '<line x1="' + X(m.pk) + '" x2="' + X(end) + '" y1="' + Y(peak) + '" y2="' + Y(peak) + '" class="ddpeak" vector-effect="non-scaling-stroke"/>' +
    '<path d="' + line + '" class="ddline" vector-effect="non-scaling-stroke"/></svg>' +
    '<span class="dddot hi" style="left:' + (m.pk / n * 100).toFixed(2) + "%;top:" + (Y(peak) / H * 100).toFixed(2) + '%"></span>' +
    '<span class="dddot lo" style="left:' + (m.tr / n * 100).toFixed(2) + "%;top:" + (Y(v[m.tr]) / H * 100).toFixed(2) + '%"></span>' +
    (m.rec !== null ? '<span class="dddot back" style="left:' + (m.rec / n * 100).toFixed(2) + "%;top:" + (Y(v[m.rec]) / H * 100).toFixed(2) + '%"></span>' : "") +
    ddTag(m.pk / n, Y(peak) / H, "High, " + lab(m.pk), "hi") + ddTag(m.tr / n, Y(v[m.tr]) / H, "Low, " + lab(m.tr), "lo");
}
/* A label beside a dot, kept inside the box. */
function ddTag(x, y, text, cls) {
  var h = x > 0.6 ? "right:" + ((1 - x) * 100 + 1.2).toFixed(2) + "%" : "left:" + (x * 100 + 1.2).toFixed(2) + "%";
  var t = y > 0.75 ? "bottom:" + ((1 - y) * 100 + 2).toFixed(2) + "%" : "top:" + (y * 100 + (cls === "hi" ? 3 : -2)).toFixed(2) + "%";
  return '<span class="ddtag ' + cls + '" style="' + h + ";" + t + '">' + text + "</span>";
}
/* One investor: months is [[Date, gain %], ...] oldest first. */
function ddCard(n, months) {
  months = months.slice(-60); // past 5 years, so an account's very first months don't stand in for how it trades now
  var c = copyOf(n) || [], v = [100], i;
  for (i = 0; i < months.length; i++) v.push(v[v.length - 1] * (1 + months[i][1] / 100));
  var lab = function (k) { return ddMonth(new Date(months[Math.max(0, k - 1)][0])); };
  var eps = ddEpisodes(v), big = null;
  eps.forEach(function (e) { if (!big || e.dd > big.dd) big = e; });
  var head = '<div class="ddhead">' + person(n) + '<span class="ddmoney">Your copy position ' + money(c[2] || 0, 0) + "</span></div>";
  if (!big || big.dd < 0.005) return '<div class="ddinv">' + head + '<p class="ddstory">No month-end drop in ' + esc(n) + "'s eToro record for the past 5 years.</p></div>";
  var hi = Math.max.apply(null, v), now = v[v.length - 1], below = (hi - now) / hi;
  var tens = eps.filter(function (e) { return e.dd >= 0.1; }), back = tens.filter(function (e) { return e.rec !== null; });
  var spans = back.map(function (e) { return e.rec - e.tr; }), lo = Math.min.apply(null, spans), hiS = Math.max.apply(null, spans);
  var since = ddMonth(new Date(months[0][0]));
  var story = esc(n) + "'s results fell <b>" + (big.dd * 100).toFixed(1) + "%</b> from a high in " + lab(big.pk) + " to a low in " + lab(big.tr) +
    (big.rec !== null ? ", and were back at that high " + ddMonths(big.rec - big.tr) + " later, in " + lab(big.rec) + "." : (v.length - 1 === big.tr ? ". This month is the lowest point so far." : ". They haven't got back to that high yet, " + ddMonths(v.length - 1 - big.tr) + " after the low."));
  var record = tens.length < 2 ? "" : tens.length ? "Drops of 10% or more since " + since + ": " + tens.length + ". " +
    (!back.length ? (tens.length === 1 ? "It hasn't" : "None has") + " got back to the high yet" : back.length === tens.length ? (tens.length === 1 ? "It" : (tens.length === 2 ? "Both" : "All " + tens.length)) + " got back to the high" : back.length + " of them got back to the high") +
    (back.length ? (lo === hiS ? ", in " + ddMonths(lo) : ", in " + lo + " to " + ddMonths(hiS)) + " from the low" : "") + "." : "No drop of 10% or more since " + since + ".";
  var cur = eps.length && eps[eps.length - 1].rec === null ? eps[eps.length - 1] : null;
  if (cur && cur !== big && below >= 0.005) story += " Today's fall from their high (" + (below * 100).toFixed(1) + "%) is smaller than that biggest drop" + (big.rec !== null ? ", which they got back from." : ".");
  return '<div class="ddinv">' + head +
    '<div class="ddcards"><div><span>Biggest drop</span><b class="down">-' + (big.dd * 100).toFixed(1) + "%</b><em>" + lab(big.pk) + " to " + lab(big.tr) + "</em></div>" +
    "<div><span>Back to the high</span><b>" + (big.rec !== null ? ddMonths(big.rec - big.tr) : "Not yet") + "</b><em>" + (big.rec !== null ? "after the low, in " + lab(big.rec) : (v.length - 1 === big.tr ? "the low is this month" : ddMonths(v.length - 1 - big.tr) + " since the low")) + "</em></div>" +
    "<div><span>Today</span><b>" + (below < 0.005 ? "At the high" : "-" + (below * 100).toFixed(1) + "%") + "</b><em>" + (below < 0.005 ? "of their record" : "below their highest point") + "</em></div></div>" +
    '<p class="ddstory">' + story + " " + record + "</p>" +
    '<div class="ddplot">' + ddSvg(v, big, lab) + '</div><div class="ddaxis"><span>' + since + "</span><span>Now</span></div></div>";
}
function ddWrap(cards, rest) {
  return '<div class="sechead"><h2>Biggest drop and recovery</h2><p>Past 5 years, from eToro</p></div>' +
    '<p class="ddexplain">Every investor has falls. This is each one\'s largest, and how long it took to get back to the high.</p>' +
    cards + (rest ? '<details class="ddmore"><summary>Show the other investors</summary>' + rest + "</details>" : "") +
    '<p class="rbnote">From each investor\'s monthly returns, not your copy position\'s. What happened before doesn\'t say what happens next.</p>';
}
/* Sample mode: a made-up monthly record for each fictional investor. */
function ddSample(n) {
  var s = 0, i; for (i = 0; i < n.length; i++) s = (s * 31 + n.charCodeAt(i)) % 9973;
  var r = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, out = [], t = new Date(Date.UTC(2020, 0, 1));
  for (i = 0; i < 72; i++) { out.push([t.toISOString(), (r() - 0.42) * 9 + (i > 26 && i < 34 ? -4 : 0)]); t.setUTCMonth(t.getUTCMonth() + 1); }
  return out;
}
function fillDrawdown() {
  var box = document.getElementById("ddsec"); if (!box || !COPIES.length) return;
  var names = COPIES.slice().sort(function (a, b) { return (b[2] || 0) - (a[2] || 0); }).map(function (c) { return c[0]; });
  var draw = function (got) {
    var cards = names.filter(function (n) { return got[n] && got[n].length > 2; }).map(function (n) { return ddCard(n, got[n]); });
    if (!cards.length) { box.innerHTML = ""; return; }
    box.innerHTML = ddWrap(cards.slice(0, 3).join(""), cards.slice(3).join("")); if (typeof cdFold === "function") cdFold();
  };
  if (CD.source !== "etoro") { var g = {}; names.forEach(function (n) { g[n] = ddSample(n); }); return draw(g); }
  box.innerHTML = ddWrap(names.slice(0, 3).map(function (n) {
    var cell = function (l) { return "<div><span>" + l + "</span><b>" + sk("70px") + "</b><em>" + sk("110px") + "</em></div>"; };
    return '<div class="ddinv"><div class="ddhead">' + person(n) + '</div><div class="ddcards">' + cell("Biggest drop") + cell("Back to the high") + cell("Today") + '</div><p class="ddstory">' + sk("90%") + '</p><div class="ddplot sk"></div><div class="ddaxis"><span>&nbsp;</span></div></div>';
  }).join(""), "");
  cdJson("/api/gain?u=" + names.slice(0, 12).map(encodeURIComponent).join(",")).then(function (got) {
    var g = {};
    Object.keys(got || {}).forEach(function (n) { if (Array.isArray(got[n])) g[n] = got[n].filter(function (x) { return x && x[0] && typeof x[1] === "number"; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); });
    draw(g);
  }).catch(function () { box.innerHTML = '<div class="sechead"><h2>Biggest drop and recovery</h2></div><p class="secnote">eToro\'s investor records couldn\'t be loaded just now. Tap ↻ at the top to try again.</p>'; });
}
function addCharts() {
  var path = location.pathname.replace(/^\/|\/$|\.html$/g, "").replace(/^index$/, ""), q = new URLSearchParams(location.search);
  var hero = document.querySelector("#view .hero"), html = "", real = CD.source === "etoro";
  if (path === "insights") { if (typeof fillContext === "function") fillContext(); fillDrawdown(); if (typeof cdFold === "function") cdFold(); return; }
  if (!hero) return;
  var NA = "This graph is built from a daily snapshot of your copy positions taken at 12:00 GMT. It starts with the first snapshot, so it fills in day by day.";
  /* Real mode: copy values come from the daily snapshots (api/history), daily points only. */
  function fromHistory(id, title, pick, refs) {
    hero.insertAdjacentHTML("afterend", chartNote(title, "Loading history…"));
    var box = hero.nextElementSibling;
    cdJson("/api/history").then(function (hst) {
      var s = pick(hst);
      if (!s || !s.d || s.d.length < 2) { box.querySelector(".chnote p").textContent = NA; return; }
      box.outerHTML = chart(id, title, s, refs).replace("<p>Sample data</p>", "<p>Daily snapshots, 12:00 GMT</p>"); initCharts();
    }).catch(function () { box.querySelector(".chnote p").textContent = NA; });
  }
  if (path === "") {
    var inv = 0, val = 0; COPIES.forEach(function (c) { inv += c[1]; val += c[2]; });
    if (real) return rebuildChart(hero, "ch-home", "Value of your copy positions over time", "", [{ v: inv, label: "Amount put in", cls: "r-inv" }]);
    html = chart("ch-home", "Value of your copy positions over time", series("home", inv, val, 0.05), [{ v: inv, label: "Amount invested", cls: "r-inv" }]);
  } else if (path === "instrument") {
    var t = (q.get("s") || "").toUpperCase().slice(0, 20), I = INS[t]; if (!I) return;
    var u = 0, cost = 0; POS.forEach(function (r) { if (r[0] === t) { u += r[3]; cost += r[3] * r[4]; } });
    var refs = [{ v: cost / u, label: "Your average buy price", cls: "r-inv" }];
    if (real) {
      hero.insertAdjacentHTML("afterend", chSkel(esc(t) + " price over time", "Prices from eToro", "Loading prices"));
      cdJson("/api/candles?instrumentId=" + encodeURIComponent(I.id)).then(function (s) {
        var box = hero.nextElementSibling; box.outerHTML = chart("ch-ins", esc(t) + " price over time", s, refs).replace("<p>Sample data</p>", "<p>Prices from eToro</p>"); initCharts();
      }).catch(function () { var box = hero.nextElementSibling, pl = box.querySelector(".chplot"); box.querySelector(".chsum").innerHTML = ""; if (pl) { pl.classList.remove("sk"); pl.innerHTML = '<p class="secnote">Prices could not be loaded from eToro just now.</p>'; } });
      return;
    }
    html = chart("ch-ins", esc(t) + " price over time", series("p" + t, I.p * (0.72 + rng(t)() * 0.4), I.p, 0.09), refs);
  } else if (path === "investor") {
    var n = (q.get("u") || "").slice(0, 40), c = copyOf(n); if (!c) return;
    if (real) return rebuildChart(hero, "ch-inv", "Value of your " + esc(n) + " copy position over time", n, [{ v: c[1], label: "Amount put in", cls: "r-inv" }, { v: c[7], label: "Your copy stop-loss", cls: "r-sl" }]);
    html = chart("ch-inv", "Value of your " + esc(n) + " copy position over time", series("c" + n, c[1], c[2], 0.06), [{ v: c[1], label: "Amount invested", cls: "r-inv" }, { v: c[7], label: "Your copy stop-loss", cls: "r-sl" }]);
  } else return;
  hero.insertAdjacentHTML("afterend", html);
  initCharts();
}
