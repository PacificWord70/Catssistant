---
quick_id: 261103-igi
status: complete
date: 2026-11-14
---

# Summary

- The drawn tree cats are back on their perches with their own two frames and
  Mochi/Pepper's in-front pieces; the generic portraits are off the tree.
- `lib/treeCatPaint.ts` recolours each frame in its coat: each pixel's position
  between the frame's own line and fill colours is kept and the two ends are
  swapped, so anti-aliasing survives and no pixel changes from line to fill.
  7 tests.
- Frames that are the same drawing as a portrait pose take that pose's region
  map and inner lines through a `LayerFit` (scale, offset, optional mirror,
  found by a chamfer-distance fit of the outlines and checked by overlay):
  Miso `sit-tail-curl` / `sit-tail-out`, Pickle `sit-tail-out` / `kitten`,
  Biscuit `sit-tail-out` / `kitten`, both mirrored. Biscuit's resting frame
  was fitted on head and body only (0.17px mean error): its tail is redrawn
  lower, so the tail is one colour and the tail-tip line is dropped
  (`keepInnerLines`). Inner lines are clipped to the frame's alpha.
- In-front pieces (Pepper's and Mochi's tails, Mochi's head) take their whole
  frame's line/fill tones; read on their own, a thin tail's outline was taken
  for its fill and the outline disappeared.
- `sit-tail-curl` region table had 10 and 11 swapped (left ear tip named
  haunch, right haunch named left ear tip). Fixed, with a test; this also
  fixes My Cats portraits of patterned cats in that pose.
- Noodle, Pepper, Mochi are solid. Every cat now matches its My Cats colours.
- `loadLayers` and `tintLines` are now exported from `CatPortrait`.
- Checked in the browser: every cat on its perch, hover swaps frames, tuxedo
  regions land cleanly. 582 tests, typecheck and lint pass.

## Open

- Biscuit's resting tail has no tip colour (no tip line on the redrawn tail).
- On first load the original-colour drawings show briefly until painting
  finishes (same fallback pattern as the tree layers).
