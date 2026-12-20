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
  var head = '<section class="sec income"><div class="sechead"><h2>Projected income</h2><p>Dividends you would receive over the next 12 months if nothing changes. An estimate, before tax.' +
    (CD.source === "sample" && DIVLIVE ? " Dividend amounts per share are live from Massive; the holdings are sample data." : "") + "</p></div>";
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

/* In sample mode the holdings are made up but the tickers are real, so once a Massive key is on the server,
   Projected income uses live dividends per share from /api/dividends. If that fails or is slow, the made-up
   sample dividends stay. */
var DIVLIVE = false;
(function () {
  var base = CD.load, DAY = /^\d{4}-\d{2}-\d{2}$/;
  CD.load = function () {
    return base().then(function () {
      cdCashWatch();
      cdKindFilter();
      cdAuthBar();
      if (CD.source !== "sample") return;
      var timeout = new Promise(function (ok) { setTimeout(ok, 4000); });
      var live = cdJson("/api/dividends").then(function (d) {
        var out = {};
        Object.keys((d && d.DIVS) || {}).forEach(function (t) {
          if (!INS[t] || !Array.isArray(d.DIVS[t])) return;
          out[t] = d.DIVS[t].filter(function (x) { return x && DAY.test(x[0]) && DAY.test(x[1]) && cdNum(x[2]) !== null && x[2] > 0; })
            .map(function (x) { return [x[0], x[1], x[2]]; }).slice(0, 60);
        });
        if (Object.keys(out).length) { DIVS = out; DIVLIVE = true; }
      }).catch(function () {});
      return Promise.race([live, timeout]);
    });
  };
})();

/* Sign in with eToro: once the eToro sign-in is set up on the server, a bar above the page offers it
   (sample data shows until then) or, when signed in, a way to sign out. Nothing shows while it is off. */
function cdAuthBar() {
  cdKindBar();
  cdJson("/api/config").then(function (cfg) {
    if (!cfg || !cfg.sso) return;
    var main = document.querySelector("main"), bar = document.createElement("p");
    bar.className = "authbar";
    var acc = CD.account || "real", sw = function (a, label) { return a === acc ? "<b>" + label + "</b>" : '<a href="#" data-account="' + a + '">' + label + "</a>"; };
    bar.innerHTML = cfg.signedIn ? (acc === "demo" ? '<span class="demotag">Demo account: virtual money, not real</span> ' : "") +
      '<span>Showing your ' + sw("real", "Real") + " / " + sw("demo", "Demo") + ' account. Signed in with eToro.</span><a class="signout" href="/api/auth/logout">Sign out</a>' :
      (/[?&]signin=failed/.test(location.search) ? "Sign-in did not finish. " : "") + 'This is sample data. <a class="authbtn" href="/api/auth/login">Sign in with eToro</a> to see your own copy positions.';
    if (cfg.signedIn) {
      Array.prototype.forEach.call(document.querySelectorAll(".sample,.side .note"), function (x) { x.style.display = "none"; });
      if (CD.demoDenied) bar.innerHTML = '<span class="demotag">eToro did not give this site access to your demo account.</span><span>Sign out, then sign in again and allow demo access. Showing your Real account.</span><a class="signout" href="/api/auth/logout">Sign out</a>';
    }
    if (main) main.insertBefore(bar, main.firstChild);
  }).catch(function () {});
}

/* Real / Demo switch: the choice is kept in this browser, and the portfolio is asked for that account.
   With no choice yet, the server shows the real account, or the demo one if only it has copy positions. */
(function () {
  var baseJson = cdJson;
  cdJson = function (url) {
    if (url.indexOf("/api/portfolio") === 0) {
      var pick = ""; try { pick = localStorage.getItem("cd_account") || ""; } catch (e) {}
      var got = function (d) { CD.account = d && d.ACCOUNT === "demo" ? "demo" : "real"; return d; };
      // With no choice made, use the account the server picked earlier in this tab session (skips reading both).
      var auto = ""; try { auto = sessionStorage.getItem("cd_auto") || ""; } catch (e) {}
      var acc = pick === "real" || pick === "demo" ? pick : auto === "real" || auto === "demo" ? auto : "auto";
      var key = "cd_pf_" + acc, cached = null;
      try { cached = JSON.parse(sessionStorage.getItem(key) || "null"); } catch (e) {}
      var save = function (d) { try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: d })); if (acc === "auto" && d && d.ACCOUNT) sessionStorage.setItem("cd_auto", d.ACCOUNT); } catch (e) {} return d; };
      // Pages open at once from what this tab already loaded (up to 15 minutes old) and refresh it quietly for the next page.
      if (cached && cached.d && Date.now() - cached.t < 15 * 60e3) {
        if (Date.now() - cached.t > 60e3) baseJson("/api/portfolio?account=" + acc).then(save, function () {});
        return Promise.resolve(got(cached.d));
      }
      return baseJson("/api/portfolio?account=" + acc).then(save).then(got, function (err) {
        // eToro refused the demo account (demo access not granted at sign-in): show the real account instead.
        if (pick !== "demo") throw err;
        CD.demoDenied = true; try { localStorage.setItem("cd_account", "real"); } catch (e) {}
        return baseJson("/api/portfolio?account=real").then(got);
      });
    }
    if (url.indexOf("/api/candles") === 0 && CD.account === "demo") url += "&account=demo";
    return baseJson(url);
  };
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-account]");
    if (!a) return;
    e.preventDefault();
    try { localStorage.setItem("cd_account", a.getAttribute("data-account")); sessionStorage.clear(); } catch (x) {}
    location.reload();
  });
})();

/* "Show all" on Everything you hold. */
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-showall]");
  if (!b) return;
  var sec = b.closest("section");
  Array.prototype.forEach.call(sec.querySelectorAll("tr.xtra"), function (r) { r.classList.remove("xtra"); });
  b.parentNode.removeChild(b);
});

/* All / Copy positions / Smart Portfolios. Smart Portfolios are held like copy positions, so every page works
   the same; this only narrows what is shown. The choice is kept in this browser. */
function cdKind() { try { var k = localStorage.getItem("cd_kind"); return k === "copy" || k === "smart" ? k : "all"; } catch (e) { return "all"; } }
function cdKindFilter() {
  var hasSmart = Object.keys(INV).some(function (n) { return INV[n].kind === "smart"; });
  CD.hasSmart = hasSmart;
  var k = cdKind(); if (!hasSmart || k === "all") return;
  var ok = function (n) { return INV[n] && (INV[n].kind || "copy") === k; };
  COPIES = COPIES.filter(function (c) { return ok(c[0]); });
  POS = POS.filter(function (p) { return ok(p[1]); });
  FEED = FEED.filter(function (f) { return ok(f[0]); });
  HIST = HIST.filter(function (h) { return ok(h[1]); });
  var held = {}; POS.forEach(function (p) { held[p[0]] = 1; });
}
function cdKindBar() {
  if (!CD.hasSmart) return;
  var k = cdKind(), opt = function (v, label) { return v === k ? "<b>" + label + "</b>" : '<a href="#" data-kind="' + v + '">' + label + "</a>"; };
  var main = document.querySelector("main"), bar = document.createElement("p");
  bar.className = "authbar kindbar";
  bar.innerHTML = "<span>Show: " + opt("all", "All") + " · " + opt("copy", "Copy positions") + " · " + opt("smart", "Smart Portfolios") + "</span>";
  if (main) main.insertBefore(bar, main.firstChild);
}
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("[data-kind]");
  if (!a) return;
  e.preventDefault();
  try { localStorage.setItem("cd_kind", a.getAttribute("data-kind")); } catch (x) {}
  location.reload();
});

/* Phones: "Show more" opens the folded Home sections. */
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-mmore]");
  if (!b) return;
  Array.prototype.forEach.call(document.querySelectorAll(".mmore"), function (x) { x.classList.add("open"); });
  b.parentNode.removeChild(b);
});

/* Signing out clears what this tab kept. */
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest('a[href="/api/auth/logout"]');
  if (a) try { sessionStorage.clear(); } catch (x) {}
});

/* Cash and dividends on Changes. eToro gives no event list for these, so this browser compares each copy position
   with the last time you opened the site: more cash not yet invested, more dividends, or more profit from closed trades
   each become a row. Kept only in this browser, for 60 days. */
function cdCashKey() { return "cd_cash_" + (CD.account || "real"); }
function cdCashWatch() {
  if (CD.source !== "etoro") return;
  var key = cdCashKey(), st = null; try { st = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) {}
  var now = Date.now(), snap = {}, ev = (st && st.ev) || [];
  COPIES.forEach(function (c) { snap[c[0]] = { cash: Math.round(((c[2] || 0) - (c[8] || 0) - (c[9] || 0)) * 100) / 100, div: c[5] || 0, closed: c[11] || 0 }; });
  if (st && st.snap) Object.keys(snap).forEach(function (n) {
    var a = st.snap[n], b = snap[n]; if (!a) return;
    if (b.div - a.div >= 0.01) ev.push([now, n, "div", b.div - a.div]);
    if (b.closed - a.closed >= 0.01 || b.closed - a.closed <= -0.01) ev.push([now, n, "closed", b.closed - a.closed]);
    if (b.cash - a.cash >= 1) ev.push([now, n, "cash", b.cash - a.cash]);
  });
  ev = ev.filter(function (e) { return now - e[0] < 60 * 864e5; }).slice(-200);
  try { localStorage.setItem(key, JSON.stringify({ t: now, snap: snap, ev: ev })); } catch (e) {}
}
function cdCashSection() {
  var st = null; try { st = JSON.parse(localStorage.getItem(cdCashKey()) || "null"); } catch (e) {}
  var ev = ((st && st.ev) || []).filter(function (e) { return INV[e[1]]; }).slice().reverse();
  var label = { div: "Dividend paid", closed: "Closed trades added", cash: "Cash in copy position up" };
  var out = '<section class="sec"><div class="sechead"><h2>Cash and dividends</h2><p>Spotted by this browser between your visits</p></div>';
  if (!ev.length) return out + '<p class="secnote">Nothing yet. When a copy position gets a dividend, profit from a closed trade or more cash, it shows here from your next visit.</p></section>';
  return out + '<table class="hold"><tbody>' + ev.slice(0, 30).map(function (e) {
    var d = new Date(e[0]);
    return '<tr><td>' + person(e[1], '<span class="nm">' + label[e[2]] + "</span>") + '</td><td class="hide-sm">' + d.getDate() + " " + MON[d.getMonth()] + "</td><td>" + pill(e[3], signed(e[3])) + "</td></tr>";
  }).join("") + "</tbody></table></section>";
}
(function () {
  var orig = VIEWS.changes;
  VIEWS.changes = function () {
    var h = orig(), i = h.indexOf("</p>");
    return CD.source === "etoro" && i > 0 ? h.slice(0, i + 4) + "</section>" + cdCashSection() + '<section class="sec">' + h.slice(i + 4) : h;
  };
})();
