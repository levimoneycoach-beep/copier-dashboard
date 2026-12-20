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
/* Real mode: rebuild past values from eToro's daily prices for the positions held now.
   Value on a day = cash in the copy positions today + each position valued at that day's close
   (amount x (1 + direction x leverage x (close / open rate - 1))), or its amount before the day it opened. */
var RB_NOTE = "Rebuilt from eToro's daily prices for the positions you hold now, counted from the day each was opened (before that, its amount counts as cash). It leaves out positions that have since closed, money added to or taken out of a copy position, and currency moves, so treat it as an estimate. The last point is today's value.";
function phKey(id) { return "cd_ph_" + new Date().toISOString().slice(0, 10) + "_" + id; }
function phGet(id) { try { var v = localStorage.getItem(phKey(id)); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function phPut(id, rows) { try { localStorage.setItem(phKey(id), JSON.stringify(rows)); } catch (e) {} }
function phTidy() { try { var today = "cd_ph_" + new Date().toISOString().slice(0, 10) + "_"; Object.keys(localStorage).forEach(function (k) { if (k.indexOf("cd_ph_") === 0 && k.indexOf(today) !== 0) localStorage.removeItem(k); }); } catch (e) {} }
function rebuildChart(hero, id, title, user, refs) {
  if (!COPIES.length || !POS.length) return; // nothing to draw for an account with no copy positions
  var rows = POS.filter(function (r) { return (!user || r[1] === user) && INS[r[0]] && r[9] !== null && r[9] !== undefined; });
  var cash = 0; COPIES.forEach(function (c) { if (!user || c[0] === user) cash += (c[2] || 0) - (c[8] || 0) - (c[9] || 0); });
  var nowVal = function (r) { var dir = r[8] === false ? -1 : 1; return Math.max(0, r[9] + dir * (INS[r[0]].p - r[4]) * r[3]); };
  var openNow = rows.reduce(function (s, r) { return s + nowVal(r); }, 0);
  var byId = {}; rows.forEach(function (r) { var i = INS[r[0]].id; (byId[i] = byId[i] || { v: 0 }).v += nowVal(r); });
  var ids = Object.keys(byId).sort(function (a, b) { return byId[b].v - byId[a].v; });
  var days = [], k; for (k = CH_D; k >= 0; k--) { var t = new Date(); t.setUTCDate(t.getUTCDate() - k); days.push(t.toISOString().slice(0, 10)); }
  var closes = {};
  function align(list) { var m = {}, out = [], last = null, first = null; list.forEach(function (x) { m[x[0]] = x[1]; if (first === null) first = x[1]; });
    days.forEach(function (d) { if (m[d] !== undefined) last = m[d]; out.push(last !== null ? last : first); }); return out; }
  function series() {
    var raw = days.map(function (d, k) {
      var dayEnd = Date.parse(d + "T23:59:59Z");
      return rows.reduce(function (s, r) {
        var c = closes[INS[r[0]].id], lev = r[7] || 1, dir = r[8] === false ? -1 : 1;
        if (r[11] && dayEnd < r[11]) return s + r[9];
        if (!c || !c[k] || !r[10]) return s + nowVal(r);
        return s + Math.max(0, r[9] * (1 + dir * lev * (c[k] / r[10] - 1)));
      }, 0);
    });
    var f = raw[CH_D] > 0 ? openNow / raw[CH_D] : 1; if (f < 0.8 || f > 1.25) f = 1;
    return { d: raw.map(function (x) { return cash + x * f; }), h: [] };
  }
  hero.insertAdjacentHTML("afterend", '<div id="rb-' + id + '">' + chartNote(title, "Rebuilding past values from eToro's price history…") + "</div>");
  var wrap = document.getElementById("rb-" + id), done = 0;
  function draw(final) {
    if (!final) { wrap.innerHTML = chartNote(title, "Rebuilding past values from eToro's price history: " + done + " of " + ids.length + " instruments so far…"); return; }
    wrap.innerHTML = chart(id, title, series(), refs).replace("<p>Sample data</p>", "<p>Rebuilt from eToro prices</p>") +
      '<p class="rbnote">' + (final ? RB_NOTE : "Still loading prices: " + done + " of " + ids.length + " instruments so far. The rest count at today's value until then.") + "</p>";
    initCharts();
  }
  phTidy();
  var todo = ids.filter(function (i) { var c = phGet(i); if (c) { closes[i] = align(c); done++; return false; } return true; });
  var batches = []; for (k = 0; k < todo.length; k += 10) batches.push(todo.slice(k, k + 10));
  if (!batches.length) return draw(true);
  var b = 0;
  (function next() {
    if (b >= batches.length) return draw(true);
    var ask = batches[b++];
    cdJson("/api/pricehist?ids=" + ask.join(",")).then(function (got) {
      ask.forEach(function (i) { if (got && Array.isArray(got[i]) && got[i].length) { phPut(i, got[i]); closes[i] = align(got[i]); } done++; });
    }).catch(function () { done += ask.length; }).then(function () {
      if (b >= batches.length) return draw(true);
      if (b === 1 || b % 3 === 0) draw(false);
      setTimeout(next, 400);
    });
  })();
}
function addCharts() {
  var path = location.pathname.replace(/^\/|\/$|\.html$/g, "").replace(/^index$/, ""), q = new URLSearchParams(location.search);
  var hero = document.querySelector("#view .hero"), html = "", real = CD.source === "etoro";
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
      hero.insertAdjacentHTML("afterend", chartNote(esc(t) + " price over time", "Loading prices from eToro…"));
      cdJson("/api/candles?instrumentId=" + encodeURIComponent(I.id)).then(function (s) {
        var box = hero.nextElementSibling; box.outerHTML = chart("ch-ins", esc(t) + " price over time", s, refs).replace("<p>Sample data</p>", "<p>Prices from eToro</p>"); initCharts();
      }).catch(function () { hero.nextElementSibling.querySelector(".chnote p").textContent = "Prices could not be loaded from eToro just now."; });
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
