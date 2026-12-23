# Design principles

The look is a bank statement: one big total, calm off-white, quiet sidebar, plain tables. It must not look generated.

## Do
- One clear thing per section, with a title that says what it is.
- Square corners and thin lines. Tables for lists of holdings.
- Enough color that sections don't blend together: the allocation bar, instrument badges, profit pills.
- Use the variables at the top of `style.css`. Text is Inter with even-width digits, numbers right-aligned.
- Show a ticker once, with the company name only when it's different.
- Investors always appear with their picture and username.
- Every graph has 1D, 1W, 1M, 1Q and 1Y.

## Don't
- No gradients, glass effects, glowing shadows, emoji, or cards inside cards.
- No large rounded corners on new parts.
- No eToro logo or branding without written consent. "Open in eToro" is a text link.

## Color has a meaning
| Color | Means |
| --- | --- |
| Green | A gain, or money coming in. Also the brand green for the current page and main button |
| Red | A loss or a cost |
| Gold | Dividends |
| Neutral | Buys, sells, and changes in how many people copy an investor |

Always pair green and red with a + or - sign. Investors, sectors and asset types use the shared palette, which has no green or red.

## Phones
- Nothing scrolls sideways at 390px. Tap targets are at least 44px.
- Bottom tab bar, compact header. Fold secondary sections, never remove them.

## Known gaps (seen Dec 24 2026)
- Latest moves colors "bought" green and "sold" red, which breaks the color rule above.
- The floating language button covers part of the sidebar note, and part of the example card on the phone sign-in screen.
- Projected income and the sector boxes have rounder corners than the rest.
