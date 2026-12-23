/* Copy Dashboard check. Opens every page on made-up sample data, desktop and phone, and fails on anything
   a copier would notice, or that breaks a rule in docs/. Contacts nothing but this machine: no keys, no eToro calls.
   Run:  node .claude/skills/verify/check.mjs [folder for screenshots]
   Needs Playwright and a Chrome or Chromium on the machine; nothing is added to the app itself. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SHOTS = path.resolve(process.argv[2] || path.join(ROOT, "..", "copy-dashboard-shots"));
const problems = [], bad = (where, what) => problems.push(where + ": " + what);

async function playwright() {
  const req = createRequire(import.meta.url);
  const from = [() => req.resolve("playwright"), () => path.join(execSync("npm root -g").toString().trim(), "playwright", "index.js")];
  for (const f of from) { try { const m = await import(pathToFileURL(f())); return m.chromium || m.default.chromium; } catch (e) { /* try the next place */ } }
  console.error("Playwright is not installed. Run: npm i -g playwright"); process.exit(2);
}

/* ---- 1. Rules that can be read straight from the code ---- */
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const etoro = read("api/_etoro.js");
if (/method:\s*["'](POST|PUT|PATCH|DELETE)/i.test(etoro)) bad("api/_etoro.js", "a call that is not GET (the app must stay read-only)");
const scopes = (read("api/_sso.js").match(/const SCOPES = "([^"]*)"/) || [])[1] || "";
if (!scopes || scopes.split(/\s+/).some((s) => !/:read$/.test(s))) bad("api/_sso.js", "sign-in scopes must all be read-only, found: " + scopes);
const csp = JSON.stringify(JSON.parse(read("vercel.json")).headers);
for (const need of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "Strict-Transport-Security"]) if (!csp.includes(need)) bad("vercel.json", "missing " + need);
const functions = walk("api").filter((f) => f.endsWith(".js") && !path.basename(f).startsWith("_"));
if (functions.length > 12) bad("api/", functions.length + " server functions; the Hobby plan allows 12, so the build will fail");

/* ---- 2. Every page, in a real browser ---- */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png" };
let signedOut = false;
const server = http.createServer((q, r) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/api/config") { r.setHeader("content-type", "application/json"); return r.end(JSON.stringify(signedOut ? { source: "sample", sso: true, signedIn: false } : { source: "sample" })); }
  if (p.startsWith("/api/")) { r.statusCode = 404; r.setHeader("content-type", "application/json"); return r.end('{"error":"off in this check"}'); }
  const f = path.join(ROOT, path.extname(p) ? p : "index.html");
  if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", TYPES[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const BASE = "http://127.0.0.1:" + server.address().port;

const PAGES = { home: "/", moves: "/changes", history: "/history", insights: "/insights", investors: "/pro-investors", investor: "/investor?u=QuietCompounder", instrument: "/instrument?s=NVDA", faq: "/faq" };
const SIZES = { desktop: { width: 1366, height: 900 }, phone: { width: 390, height: 844 } };
const ADVICE = /\b(you should|we recommend|best investor|top pick|stop copying (him|her|them|this))\b/i;
/* "copy" as a thing always needs "position" after it. Copy insights, copy stop-loss and CopyTrader are names. */
const LONE_COPY = /\b(copies\b(?! positions?)|(a|an|the|this|your|each|every|per|one|largest|whole|single)\s+copy\b(?!\s+(positions?|stop[- ]loss|insights|dashboard)))/gi;

fs.mkdirSync(SHOTS, { recursive: true });
const chromium = await playwright();
const exe = ["/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const wording = new Map();
for (const [size, viewport] of Object.entries(SIZES)) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: "block" });
  await ctx.route((u) => u.origin !== BASE, (r) => r.abort());
  await ctx.addCookies([{ name: "cd_terms", value: "v1", url: BASE }]);
  const visit = async (name, url) => {
    const page = await ctx.newPage(), at = name + " (" + size + ")";
    page.on("pageerror", (e) => bad(at, "script error: " + e.message));
    await page.goto(BASE + url, { waitUntil: "load" }); await page.waitForTimeout(500);
    if (await page.locator("#view .terms").count()) bad(at, "stuck on the terms screen, so the page was not checked");
    /* Open every folded section first, so hidden text is checked too. */
    await page.evaluate(() => document.querySelectorAll("#view details").forEach((d) => { d.open = true; })); await page.waitForTimeout(150);
    const t = await page.evaluate(() => ({ view: document.getElementById("view").innerText, all: document.body.innerText, over: document.documentElement.scrollWidth - innerWidth, small: innerWidth }));
    if (t.view.trim().length < 80) bad(at, "the page is empty");
    const junk = t.view.match(/\b(NaN|undefined|Infinity|\[object Object\])\b/); if (junk) bad(at, 'shows "' + junk[0] + '"');
    if (t.over > 1) bad(at, "scrolls sideways by " + t.over + "px");
    if (!/not investment advice|facts, not advice/i.test(t.all) || !/not endorsed by etoro/i.test(t.all)) bad(at, "the disclaimer line is missing");
    const adv = t.view.match(ADVICE); if (adv && name !== "faq") bad(at, 'reads like advice: "' + adv[0] + '"');
    for (const m of t.view.matchAll(LONE_COPY)) { const s = t.view.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, " ").trim(); wording.set(name + " | " + s, 1); }
    await page.screenshot({ path: path.join(SHOTS, size + "-" + name + ".png"), fullPage: true });
    return page;
  };
  for (const [name, url] of Object.entries(PAGES)) {
    const page = await visit(name, url);
    if (name === "home" && size === "desktop") {
      /* The headline total must equal the sum of the copy positions, worked out separately here. */
      const r = await page.evaluate(() => ({ sum: COPIES.reduce((s, c) => s + c[2], 0), put: COPIES.reduce((s, c) => s + c[1], 0), big: document.querySelector(".hero .big").innerText, gain: document.querySelector(".hero .sub").innerText }));
      const n = (s) => Number(s.replace(/[^0-9.-]/g, ""));
      if (Math.abs(n(r.big) - r.sum) > 0.005) bad("home", "headline total " + r.big + " is not the sum of the copy positions, " + r.sum.toFixed(2));
      if (Math.abs(n(r.gain.split("(")[0]) - (r.sum - r.put)) > 0.005) bad("home", "headline gain " + r.gain + " should be " + (r.sum - r.put).toFixed(2));
    }
    await page.close();
  }
  signedOut = true;
  const gate = await visit("sign-in", "/"); 
  if (!(await gate.locator('a[href="/api/auth/login"]').count())) bad("sign-in (" + size + ")", "no sign-in button for a signed-out visitor");
  if (await gate.locator(".hero").count()) bad("sign-in (" + size + ")", "dashboard shown to a signed-out visitor");
  await gate.close(); signedOut = false; await ctx.close();
}
await browser.close(); server.close();

console.log("Screenshots: " + SHOTS);
if (wording.size) { console.log('\nWording to read ("copy" without "position"; a verb such as "you copy" is fine):'); [...wording.keys()].forEach((w) => console.log("  - " + w)); }
if (problems.length) { console.log("\nFAILED, " + problems.length + " problem(s):"); problems.forEach((p) => console.log("  - " + p)); process.exit(1); }
console.log("\nPASSED: " + Object.keys(PAGES).length + " pages plus sign-in, desktop and phone.");
