---
quick_id: 261119-jn9
status: complete
date: 2026-11-20
---

# Summary

- `lib/foodConversion.ts`: every "cannot" carries `fix: 'label' | 'product'`
  where something would help; a can on the cups chart carries none.
- `lib/healthMetrics.ts`: `omittedFix` names the product or the feeding event.
  `metricsWithData` keeps a chart whose cats are all left off, so the reason
  and the fix are shown instead of a "+" offering to add existing feedings.
- Health: "Fill in its label" and "Choose the food" links; an all-left-off
  chart says "None of the selected cats can be charted in this unit yet."
- My Items: rows mark "Label missing: …"; `?product=` opens that food's item
  (current first, else latest; widens the status filter for a past one) and
  leaves the URL on close. The item form lists "Still missing: …" live.
- Schedule: `?event=` opens that event; leaves the URL on close.
- `lib/useHydrated.ts` shared by Schedule and My Items (both read search
  params under Suspense).
- Checked in the browser with a seeded test household (since cleared): both
  links open the right form, filling the label puts the cat on the chart, the
  URL clears on save and cancel, no console errors. 590 tests pass.

`labelFactsGaps` is also the completeness check for CATALOG-02: an owner's
product should pass it before being offered to a shared catalog for review.
