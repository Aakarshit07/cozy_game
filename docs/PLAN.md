# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** version 5.5 is released. Low detail now runs at 60 frames a second on the owner's Windows laptop, high detail at 33 to 36. Waiting for the owner's answer: make high detail faster next? Waiting for the owner's answer: should the automatic quality keep the good picture when a browser limits the game to 30 frames a second? New work begins when the owner says start.

## Agreed on 2026-12-24

One thing at a time. The mesh check is done. Guides worth reading when a task needs them, never installed: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios).

## Now

### Project documents
Not started. `PRODUCT.md` for the vision, the main loop and what we will not build. `DESIGN.md` for colours, light, shapes and how to build any mesh. `CLAUDE.md` for the working rules.

## Next

1. **Scatter engine.** Places trees, grass, flowers and stones from a seed, with Poisson disk spacing and gradient noise. Everything comes from settings, nothing from this one valley.
2. **Two characters.** A sister and a brother. The player chooses one and can name them. Brief in [CHARACTERS.md](CHARACTERS.md).

## Future

In the order suggested today. The order can change.

| Scope | What it gives |
|---|---|
| Opening cutscene | The storm, its cause and the aftermath, leading into choosing a character. Brief in [STORY.md](STORY.md) |
| Variants engine | A few small parts mixed by a seed into many trees, rocks and flowers |
| World as settings | Positions, counts, colours and light move out of the code |
| Weather engine | Shared wind, rain, wetness, cloud and light, which every system reads and reacts to |
| Sleeping regions | Far areas do nothing, and catch up once when the player returns |
| Cottage inside and repairs | A home to come back to, and a use for wood |
| Cooking | A use for crops |
| Second Hearth and first villager | Somewhere to go and someone to meet |
| Seasons, selling and photographs | Variety, once the main loop is fun |
| Small fixes from the version 5 review | Pillars fade in coarse dots when they hide the player; the rose arch can hide the player; the mantle's hem touches the satchel while chopping; the apron's bow shows through the waistcoat |
| Faster drawing | Paint effect stored in a small image, smaller blur and glow. Measure on a real computer first |

## Keeping this file

- **Now** holds one thing. **Next** holds two. An idea the owner has confirmed goes to **Future** unless the owner says otherwise.
- When Now is finished, write it in the log, move the first Next up, and choose a new Next from Future.
- Update this file and the log in the same commit as the work.
- How an idea gets here is in [AGENTS.md](AGENTS.md), under Working with the owner.
- Who does each part is in [AGENTS.md](AGENTS.md).
