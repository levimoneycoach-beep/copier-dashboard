# Product principles

Copy Dashboard shows an eToro copier everything about all their copy positions in one place, without clicking around the eToro app.

## Never break
1. **Read-only.** It never places or closes a trade, and never starts, stops or edits a copy position. Every eToro call is a GET. Buttons only open eToro, where the user acts.
2. **No advice.** No "who to copy", no suggestions, signals, predictions or rankings of investors, and no nudge to close a copy position. No "you should" or "consider". State the fact and stop.
3. **Every screen says** it isn't investment advice and isn't endorsed by eToro.
4. **Real and sample data never mix.** Someone signed out sees only the sign-in screen, with figures marked as made up.
5. **It works with real eToro API access.** Build against the fields eToro really returns. If eToro can't give a value, show "n/a" or say why. Never guess.

## What good looks like
- It answers "how are my copy positions doing, and what changed?" within seconds of opening.
- Every number has a label and a plain sentence near it. Estimates say they are estimates.
- Totals match eToro's own totals for the same account.
- It helps people stay calm during a drop by showing facts in context, never by telling them to hold.
- Copy positions and Smart Portfolios both count, shown together by default, with a filter.

## Wording
- Never "copy" or "copies" alone for the thing someone owns: always "copy position" or "copy positions". The verb is fine ("investors you copy"). Names stay as they are: Copy Dashboard, Copy insights, copy stop-loss, CopyTrader.
- "Your Pro Investors", "Latest moves", "Transaction history", "Copy insights".
- New text goes in English, Spanish, French and Italian (`i18n.js`).

## Decided against, so don't add back
Daily snapshots (the value graph is rebuilt from prices), a "copy this person" tab, investor rankings, alerts, the worst-drop section, the "Cash and dividends" section.

## Before adding anything
Ask whether it helps a copier understand their own copy positions. If not, leave it out.
