# Copy Dashboard

Read before changing anything:
- `docs/PRODUCT.md`: what it's for, what it must never do, wording
- `docs/DESIGN.md`: the look, and what each color means
- `docs/SECURITY.md`: what we protect and from whom

Decisions and history are in the Notion page "Copy Dashboard: the brain". Read it first. When something changes, add it to the Decisions log and Changelog there.

## How it's built
- Plain HTML, CSS and JavaScript, plus Vercel functions in `api/`. No build step and no packages. Keep it that way.
- Vercel's Hobby plan allows 12 functions, and `api/` already has all 12. Add to an existing route instead of making a new one. Files starting with `_` don't count.
- When a `.js` or `.css` file changes, raise its `?v=` number in `index.html`, or people keep seeing the old one.
- **`main` goes live on every push.** Work on a branch, and merge only when Levi says so.

## Finishing a change
Run the `verify` skill in `.claude/skills/verify`. Don't call a change done until it passes and you've looked at the screenshots.
