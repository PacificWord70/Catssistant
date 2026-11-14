---
quick_id: 261103-igi
date: 2026-11-03
---

# Home tree cats: drawn two-frame cats back on their perches, coloured by coat

The 2026-10-31 change put the generic portrait poses on the tree. They are
different drawings from the tree cats, so they did not sit on the perches, the
second drawn frame was replaced by a lift-and-tilt, and Mochi and Pepper lost
their head/tail drawn in front of the tree.

## Tasks

1. Restore the drawn tree cats in `components/CatTree.tsx`: per-frame rects,
   rest/hover swap by opacity, `inFront` pieces drawn after the tree.
2. Recolour every frame by its example cat's coat (`portraitPlan` colours and
   line colour) without moving a line: `lib/treeCatPaint.ts`, tested.
3. Patterned coats: where a frame is the same drawing as a portrait pose, map
   that pose's region ids and inner lines onto the frame (`LayerFit`). Miso's
   frames are `sit-tail-curl` / `sit-tail-out` (outline overlay confirmed).
4. Biscuit (tabby) and Pickle (calico) show base colour until inner lines exist.
5. Update CLAUDE.md.
