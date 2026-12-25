/* Starts the app: load data through the data layer, then draw the page and its graph. */
(function () {
  // Whole rows are clickable, in tables and lists. Only internal addresses are followed.
  document.addEventListener("click", function (e) {
    if (e.target.closest("a,button")) return;
    var tr = e.target.closest("[data-href]"), href = tr && tr.getAttribute("data-href");
    if (href && href.charAt(0) === "/" && href.charAt(1) !== "/") location.href = href;
  });
  // Trade history filters: change the address and redraw, without leaving the page.
  document.addEventListener("change", function (e) {
    var f = e.target.getAttribute && e.target.getAttribute("data-filter");
    if (!f || location.pathname.replace(/\/$/, "") !== "/history") return;
    var q = new URLSearchParams(location.search);
    if (e.target.value) q.set(f, e.target.value); else q.delete(f);
    history.replaceState(null, "", "/history" + (q.toString() ? "?" + q.toString() : ""));
    draw();
  });
  function draw() { renderPage(); if (/^\/history\/?$/.test(location.pathname)) document.title = "Transaction history · Copy Dashboard"; }
  // eToro sign-in first: with sign-in set up, someone who is not signed in sees only the sign-in screen.
  cdJson("/api/config").catch(function () { return {}; }).then(function (cfg) {
    document.body.classList.remove("booting"); if (cfg && cfg.source) CD.cfg = cfg;
    if (cfg && cfg.sso && !cfg.signedIn) return gate();
    start();
  });
  function gate() {
    document.body.classList.add("gate");
    document.title = "Sign in · Copy Dashboard";
    var failed = /[?&]signin=failed/.test(location.search);
    document.getElementById("view").innerHTML = '<div class="gatewrap"><section class="gatebox"><img src="/icon-180.png" alt="" width="72" height="72"><h1>Copy Dashboard</h1>' +
      '<p class="lede">' + cdT("gate.lede") + "</p>" + (failed ? '<p class="gateerr">' + cdT("gate.failed") + "</p>" : "") +
      '<p><a class="gatebtn" href="/api/auth/login">' + cdT("gate.btn") + "</a></p>" +
      '<p class="gatefine">' + cdT("gate.fine") + "</p></section>" + gatePreview() + "</div>";
    if (typeof cdTrackOnce === "function") cdTrackOnce("Sign-in screen shown");
  }
  // A preview of what signing in gives, with made-up figures only.
  function gatePreview() {
    var col = { Q: "#2f6fdb", N: "#8a4fd8", A: "#e07a1f" }, row = function (n, v, p) { return '<li><span class="gpav" style="background:' + col[n.charAt(0)] + '">' + n.charAt(0) + "</span><b>" + n + "</b><span>" + v + '</span><span class="up">' + p + "</span></li>"; };
    return '<aside class="gateprev"><h2>' + cdT("gate.why") + '</h2><div class="gpcard"><p class="gpex">' + cdT("gate.ex") + "</p>" +
      '<p class="gptot"><span>' + cdT("gate.total") + "</span><b>" + money(20586.6) + "</b><span class=\"up\">" + signed(2586.6) + " (" + pct(14.37) + ")</span></p>" +
      '<svg class="gpspark" viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden="true"><path d="M0,40 L25,37 L50,39 L75,32 L100,34 L125,27 L150,29 L175,22 L200,24 L225,16 L250,18 L275,10 L300,6 L300,48 L0,48Z" fill="rgba(31,122,69,.12)"/><path d="M0,40 L25,37 L50,39 L75,32 L100,34 L125,27 L150,29 L175,22 L200,24 L225,16 L250,18 L275,10 L300,6" fill="none" stroke="#1f7a45" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>' +
      "<h3>" + cdT("gate.yours") + '</h3><ul class="gplist">' + row("QuietCompounder", money(9310.4), pct(16.38)) + row("NorthRidgeCap", money(6906), pct(15.1)) + row("AtlasYield", money(4370.2), pct(9.255)) + "</ul>" +
      '<p class="gpmove"><span class="gppill">NEW</span><b>AtlasYield</b> ' + cdT("gate.move") + ' NVDA <span class="muted">· ' + cdT("gate.ago") + "</span></p></div>" +
      '<ul class="gpfeat">' + ["f1", "f2", "f3", "f4", "f5"].map(function (k) { return "<li>" + cdT("gate." + k) + "</li>"; }).join("") + '</ul><p class="gpcta"><a class="gatebtn" href="/api/auth/login">' + cdT("gate.btn") + "</a></p></aside>";
  }
  function start() {
  // Terms first: no account data is read until they are accepted in this browser.
  if (typeof cdTermsAccepted === "function" && !cdTermsAccepted()) {
    document.getElementById("view").innerHTML = renderTerms(); document.title = "Before you start · Copy Dashboard";
    if (typeof cdTrackOnce === "function") cdTrackOnce("Terms shown");
    Array.prototype.forEach.call(document.querySelectorAll(".sample"), function (x) { x.style.display = "none"; });
    Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) { a.className = ""; });
    return;
  }
  var view = document.getElementById("view"); view.innerHTML = cdSkeleton();
  // Keeps the account bar's place until it is filled in (cdAuthBar takes this away).
  if (CD.cfg && CD.cfg.signedIn) view.parentNode.insertAdjacentHTML("afterbegin", '<p class="authbar hold"><span>' + sk("220px") + '</span><a class="signout">&nbsp;</a></p>');
  CD.load().then(function () {
    if (CD.source === "etoro") Array.prototype.forEach.call(document.querySelectorAll(".sample,.side .note"), function (x) { x.style.display = "none"; });
    else document.body.classList.add("is-sample");
    if (typeof cdTrackOnce === "function") cdTrackOnce("Visit", { data: CD.source === "etoro" ? "signed in" : "sample", account: CD.source === "etoro" ? CD.account || "real" : "none", copies: COPIES.length ? (COPIES.length > 5 ? "6+" : "1-5") : "0" });
    draw();
    addCharts();
  }).catch(function (err) {
    var hold = document.querySelector(".authbar.hold"); if (hold) hold.parentNode.removeChild(hold);
    document.getElementById("view").innerHTML = '<h1>Your data could not be loaded</h1><p class="lede">' + esc(err && err.message ? err.message : String(err)) + "</p>";
  });
  }
})();
