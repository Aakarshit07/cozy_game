# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** paused. Ideas are being collected; work begins when the owner says start.

## Now

### Version 5
Release the garden, clothes, movement, lake and speed work at its own link.

- [ ] Hearth fire: several flickering tongues, sparks and a little smoke
- [ ] Burning wood: charred, with glowing cracks and embers
- [ ] Walk up the steps and between the pillars to the fire bowl; warm light and a louder crackle up close; it never hurts
- [ ] Lighting the Hearth from its far side must not leave the player running against the stone
- [ ] Limit drawing to 60 frames a second, and add a small speed display
- [ ] Satchel sinks into the hooded cloak while running
- [ ] Cottage roof covers the view between the gate and the garden
- [ ] "The meadow wakes" must show only once
- [ ] Cabbages are too pale at night
- [ ] Remove the comments from all existing code
- [ ] Review, build, release, and record it in the log

**Done when** the whole story plays from start to finish without errors, the reviewer has no must-fix left, and it has been played on a real computer.

## Next

1. **Project documents.** `PRODUCT.md` for the vision, the main loop and what we will not build. `DESIGN.md` for colours, light, shapes and how to build any mesh. `CLAUDE.md` for the working rules.
2. **Scatter engine.** Places trees, grass, flowers and stones from a seed, with Poisson disk spacing and gradient noise. Everything comes from settings, nothing from this one valley.

## Future

In the order suggested today. The order can change.

| Scope | What it gives |
|---|---|
| Two characters | A sister and a brother with expressive faces, new hair and new outfits. Brief in [CHARACTERS.md](CHARACTERS.md) |
| Choose and name | The opening asks which sibling to play, and lets the player name both |
| Abilities | Strength and magic as settings that each task reads, so the warrior and the mage do the same work in their own way |
| Moments engine | Small reactions between characters, as settings: who, where, how often, which expressions and movements. Hearthwood adds the moments themselves |
| Variants engine | A few small parts mixed by a seed into many trees, rocks and flowers |
| World as settings | Positions, counts, colours and light move out of the code |
| Weather engine | Shared wind, rain, wetness, cloud and light, which every system reads and reacts to |
| Sleeping regions | Far areas do nothing, and catch up once when the player returns |
| Cottage inside and repairs | A home to come back to, and a use for wood |
| Cooking | A use for crops |
| Second Hearth and first villager | Somewhere to go and someone to meet |
| Seasons, selling and photographs | Variety, once the main loop is fun |
| Faster drawing | Paint effect stored in a small image, smaller blur and glow. Measure on a real computer first |

## Keeping this file

- **Now** holds one thing. **Next** holds two. A new idea goes to **Future** unless the owner says otherwise.
- When Now is finished, write it in the log, move the first Next up, and choose a new Next from Future.
- Update this file and the log in the same commit as the work.
- Who does each part is in [AGENTS.md](AGENTS.md).
