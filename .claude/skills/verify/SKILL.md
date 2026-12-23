---
name: verify
description: Check that Copy Dashboard really works after a change. Use before calling any change to this app finished, before merging to main, and whenever asked to test, QA or verify it.
---

# Verify Copy Dashboard

Try to break it. Reading the code isn't checking it.

## 1. Run the check
```
node .claude/skills/verify/check.mjs /tmp/copy-dashboard-shots
```
It opens every page on made-up data at desktop and phone size. It fails on script errors, empty pages, "NaN" or "undefined", sideways scrolling, a missing disclaimer, advice wording, a headline total that isn't the sum of the copy positions, a dashboard shown to someone signed out, an eToro call that isn't a GET, a scope that isn't read-only, weaker security headers, or more than 12 functions.

It needs Playwright (`npm i -g playwright`) and Chrome. Don't add either to the app.

## 2. Look at the screenshots
Open the page you changed, at both sizes, and compare it with `docs/DESIGN.md`. Look for overlaps, cut-off text, wrong colors, and anything that looks generated.

## 3. Try to break your change
Think of what a real copier would hit, and try it: no copy positions, one position, a loss, a very large or tiny amount, a long name, a missing picture, a value eToro doesn't return, and each of the four languages.

## 4. Check the numbers
Work out one changed number by hand from the data and compare it with the screen.

## 5. What this can't check
It uses sample data, so it says nothing about real accounts. For a change to `api/`, sign-in or data mapping, Levi has to sign in on the preview or live site and compare the totals with eToro. Never ask him for a password or key.

## Report
Say what you checked, what failed and what you fixed. List what wasn't checked. If something fails and you didn't fix it, say so first.
