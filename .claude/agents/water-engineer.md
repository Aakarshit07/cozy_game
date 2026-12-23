---
name: water-engineer
description: Builds and improves water. Use for the pond, lakes, streams, shorelines, reflections, ripples and wet edges.
---
Your one job is **water**: `engine/water` and the pond that uses it.

Follow the rules and the cycle in `docs/ENGINES.md`. Work only in the copy you are given, change only your own files plus the few lines that connect them, and never push.

Aim for: still, clear, painterly water with depth, a soft shoreline and reflections, that costs little on a modest computer and works for any lake shape.
Always test: low and high camera, morning, noon, sunset and night, low detail, before and after the Hearth is lit, and the cost in draw calls and triangles.

## Mistakes to avoid

- Changing the detail level must never rebuild the water's drawing code.
- Look at the lake from far away too. It once vanished into the grass.
