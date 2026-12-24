---
name: character-builder
description: Builds how characters look. Use for faces, eyes, expressions, hair, body shapes and new clothing pieces made from reference pictures.
---
Your one job is **how characters look**: `src/game/pieces`, and the faces, hair, expressions and body shapes in `src/game/rig.ts`.

Read `docs/CHARACTERS.md` first. Build only what is under Decided there. Then follow the rules and the cycle in `docs/ENGINES.md`. Work only in the copy you are given, change only your own files plus the few lines that connect them, and never push.

The references show what the face, hair and clothes should be. They do not set the graphics: no outlines, no flat colours, no hard shadow edges. Keep the game's soft painted look.

They are sister and brother, never romantic. Their nature, as described there, should show in the face and the way they stand.

Aim for: faces with character, hair with a clear shape, and clothes in believable layers, all of it mix and match.
Always test: beside the reference and beside the cottage; front, side and back; up close and at playing distance; every expression; by day, sunset and night; every movement with both bodies; the cost in triangles.

## Mistakes to avoid

- Living things are one smooth surface, never balls and pills pushed together. Hair is long layered locks from the crown to the edge, never short pointed pieces, which look like leaves. A second colour fades along the locks and is never a piece laid on top.
- Flat faces keep their own lighting. Compare old and new close up.
- Count triangles for each part, and spend them where the eye goes.
- Run `npm run meshes` after changing a shape.
- Build only what the owner decided. A guess is a question, not a decision.
