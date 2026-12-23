# Security: what we protect, and from whom

This is the threat model. Use it to judge how careful a change needs to be. The checks already done are in `../SECURITY-QA.md`.

## What we protect, most important first
1. A user's eToro sign-in tokens.
2. A user's portfolio: positions, amounts, results.
3. The app's own secrets in Vercel.
4. Trust that the app cannot touch anyone's money.

## Who we defend against
- Another website trying to act as, or read from, a signed-in user.
- One signed-in user trying to see another's account.
- Someone sending odd input to the `api/` routes, or using them to flood eToro.
- Hostile text inside eToro data, such as a username containing HTML.
- Mistakes: a key committed, or account data written to a log.

Not defended against: a user's own infected device or browser extension, or a breach at eToro or Vercel.

## Always
- eToro calls are GET, and sign-in scopes are read-only. A write scope is never added.
- Tokens stay on the server, in the encrypted `HttpOnly` cookie. Browser code never sees one.
- Account data is fetched with the signed-in user's own token and nothing else.
- Account data stays off until the terms are accepted.
- Everything from eToro goes through `esc()` before it reaches the page.
- Query values are checked against a strict pattern, and data routes use `_limit.js`.
- Browser errors are generic. Logs hold status codes, never names, amounts or tokens.
- Analytics never include names, usernames or amounts.
- No npm packages in the app, and no scripts from other sites. The CSP stays as strict as it is.
- No keys in the repository, in chat or in notes. They are added in Vercel by hand.

## Needs Levi's yes first
Any new scope, stored user data, outside service, database, or looser security header.

## Don't over-build
It is a small read-only app. Don't add logins, roles, or encryption layers it doesn't need. Fix real risks from the list above.
