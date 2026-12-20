/* Anonymous usage counts with Vercel Web Analytics: page views plus a few named events.
   No names, usernames, account numbers or amounts are sent. Addresses are sent without their query string,
   so an investor's username in /investor?u=... never leaves the browser. Loaded before the other scripts. */
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
window.va("beforeSend", function (ev) {
  try { var u = new URL(ev.url); u.search = ""; u.hash = ""; ev.url = u.toString(); } catch (e) {}
  return ev;
});
/* Each action is sent twice: as a custom event (shown on Vercel Pro) and as a page view of an /e/... address,
   which the current plan does show, under Pages. Example: Visit {data: "signed in", account: "demo"} -> /e/visit/signed-in/demo. */
function cdSlug(x) { return String(x).toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function cdTrack(name, data) {
  data = data || {};
  try { window.va("event", { name: name, data: data }); } catch (e) {}
  var path = "/e/" + [cdSlug(name)].concat(Object.keys(data).map(function (k) { return cdSlug(data[k]); })).join("/");
  try { window.va("pageview", { route: path, path: path }); } catch (e) {}
}
/* Once per browser tab session, so a refresh does not count twice. */
function cdTrackOnce(name, data) {
  var k = "cd_t_" + name + "_" + JSON.stringify(data || {});
  try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch (e) {}
  cdTrack(name, data);
}
(function () {
  var s = document.createElement("script"); s.defer = true; s.src = "/_vercel/insights/script.js";
  document.head.appendChild(s);
  // Clicks that open eToro (Manage position, profile, instrument page): which kind only.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/etoro\.com/.test(h)) cdTrack("Open in eToro", { kind: /\/people\//.test(h) ? "profile" : /\/markets\//.test(h) ? "instrument" : "portfolio" });
    else if (h === "/api/auth/login") cdTrack("Sign in started");
    else if (h === "/api/auth/logout") cdTrack("Sign out");
  });
})();
