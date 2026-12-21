/* Starts the app: load data through the data layer, then draw the page and its graph. */
(function () {
  // Whole table rows are clickable. Only internal addresses are followed.
  document.addEventListener("click", function (e) {
    if (e.target.closest("a,button")) return;
    var tr = e.target.closest("tr[data-href]"), href = tr && tr.getAttribute("data-href");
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
    if (cfg && cfg.sso && !cfg.signedIn) return gate();
    start();
  });
  function gate() {
    document.body.classList.add("gate");
    document.title = "Sign in · Copy Dashboard";
    var failed = /[?&]signin=failed/.test(location.search);
    document.getElementById("view").innerHTML = '<section class="gatebox"><img src="/icon-180.png" alt="" width="72" height="72"><h1>Copy Dashboard</h1>' +
      '<p class="lede">' + cdT("gate.lede") + "</p>" + (failed ? '<p class="gateerr">' + cdT("gate.failed") + "</p>" : "") +
      '<p><a class="gatebtn" href="/api/auth/login">' + cdT("gate.btn") + "</a></p>" +
      '<p class="gatefine">' + cdT("gate.fine") + "</p></section>";
    if (typeof cdTrackOnce === "function") cdTrackOnce("Sign-in screen shown");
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
  CD.load().then(function () {
    if (CD.source === "etoro") Array.prototype.forEach.call(document.querySelectorAll(".sample,.side .note"), function (x) { x.style.display = "none"; });
    else document.body.classList.add("is-sample");
    if (typeof cdTrackOnce === "function") cdTrackOnce("Visit", { data: CD.source === "etoro" ? "signed in" : "sample", account: CD.source === "etoro" ? CD.account || "real" : "none", copies: COPIES.length ? (COPIES.length > 5 ? "6+" : "1-5") : "0" });
    draw();
    addCharts();
  }).catch(function (err) {
    document.getElementById("view").innerHTML = '<h1>Your data could not be loaded</h1><p class="lede">' + esc(err && err.message ? err.message : String(err)) + "</p>";
  });
  }
})();
