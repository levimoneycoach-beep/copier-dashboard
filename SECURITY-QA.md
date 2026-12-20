# Copy Dashboard: security and QA check (Dec 20 2026)

Site: https://copydashboard.vercel.app (Vercel project copy-dashboard). Code: this repository, deployed from `main`.

## Security

| Area | What is in place | Status |
| --- | --- | --- |
| Sign-in | eToro SSO, OAuth 2.0 authorization code with PKCE (S256), `state` and `nonce` checked, client secret only on the server (`client_secret_basic`). Redirect URI fixed to the two registered addresses. | OK |
| Scopes | `etoro-public:real:read` and `etoro-public:demo:read` only. No write or trade scopes. Every eToro call is a GET. | OK |
| Tokens | Kept server-side in an encrypted session cookie (AES-256-GCM), `HttpOnly; Secure; SameSite=Lax`, 30 days. Never sent to the browser's JavaScript, never logged. Access token refreshed on the server. | OK |
| Sign-out | Clears the session cookie, revokes the refresh token at eToro, and clears the data this browser tab kept. | OK |
| Data access | `/api/portfolio`, `/api/candles`, `/api/pricehist` use only the signed-in user's own token, so a user can only read their own account. Server answers are cached 60 s per token hash (never the token itself). | OK |
| Secrets | None in the repository or its history (scanned). Client ID/secret and API keys are Vercel environment variables, production only. | OK |
| Headers | CSP (`default-src 'none'`, `script-src 'self'`, `frame-ancestors 'none'`), HSTS with preload, X-Frame-Options DENY, nosniff, strict Referrer-Policy, Permissions-Policy, COOP/CORP, `noindex`. | OK |
| Input | Query values validated (account, instrument IDs as numbers, max 10 IDs). All eToro text is escaped before it is shown. | OK |
| Rate limiting | Per-address limit on the data routes (60 to 120 a minute), plus eToro's own limits with retries. | Added today |
| Errors | Generic messages to the browser; logs record status codes only, never tokens or account data. | OK |
| Dependencies | No npm packages (Node built-ins and `fetch` only), so no third-party dependency risk. | OK |
| Terms | Shown before any account data is read; accepting is a same-origin POST that sets a cookie. | OK |
| Database | Supabase snapshot tables exist but are switched off (no key set). `/api/history` and `/api/snapshot` return nothing until it is switched on; the snapshot route also needs Vercel's CRON_SECRET. | Off |

Open (low risk, noted for reviewers):
- Sign-out is a GET link, so another site could sign a user out. It cannot read or change anything.
- The rate limit is per server instance, not global. Vercel Firewall rules could add a global one.
- `/api/history` reads the one-account snapshot store and has no per-user check. It stays off while sign-in with eToro is used.
- The Smart Portfolio "Manage position" link uses the same eToro address pattern as copy positions; not confirmed by eToro.

## QA (signed in, Demo account; desktop and phone)

Checked: Home, Latest moves, Transaction history (filters, Show all), Copy insights, Your Pro Investors, an investor page (Manage links), an instrument page, FAQ, Real/Demo switch, All/Copy/Smart filter, sign-in and sign-out, the terms screen, the bottom tab bar on phones.

Numbers: eToro's own "Total invested" formula on Home matches eToro's portfolio ($122,783.78 on the demo account).

Fixed today: short names on Home; investor pages grouped one row per instrument; Transaction history shows 100 rows first; no "Sample data" flash for signed-in users; sidebar colour runs the full page; shares under 1% show as "<1%"; data routes rate-limited.

Known limits (eToro data): eToro's demo trade history doesn't list trades closed inside copy positions, so the app shows eToro's own closed-profit total per copy instead. Dividends show $0 because eToro reports $0 on every position of the demo account. The value-over-time graph is an estimate rebuilt from daily prices.
