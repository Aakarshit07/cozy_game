# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** version 5.6 is released and waits for the owner's test on the Windows laptop, on high detail. Version 5.5 gave 33 to 42 frames a second there, and 26 to 34 ms a picture. Waiting for the owner's answer: on a screen held at 30 frames a second the picture gets worse for about half a minute before it returns to its best. Should that be fixed?

Guides worth reading when a task needs them, never installed: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios).

The owner asked for work to continue without questions: anything that needs a review waits, and the next approved step starts. So the look of the two characters is being built beside the current step, in its own copy.

## Now

### Smooth edges and blur
Make high detail faster on a modest laptop. Smooth edges cost 7 to 10 ms of a picture there, and blur and other soft effects 6 to 7 ms. Each change stays only if it is faster and looks as good, still and in motion. The owner tests the result on the Windows laptop.

## Next

1. **Project documents.** Drafts of [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and [CLAUDE.md](../CLAUDE.md) are written. Waiting for the owner to check them.
2. **Two characters.** A sister and a brother. The player chooses one and can name them. Brief in [CHARACTERS.md](CHARACTERS.md). To decide first: does the one who is not chosen also live in the valley?

## Future

In the agreed order. An engine is built with the first feature that needs it, not before.

| Order | Scope | What it gives |
|---|---|---|
| 1 | Building kit, then cottage inside and repairs | Small parts, recipes and a seed make many houses. Parts are joined again for drawing. The first test is rebuilding our own cottage so that it looks the same |
| 2 | Cooking | A use for crops |
| 3 | Opening cutscene | The storm, its cause and the aftermath, leading into choosing a character. The cause is not decided. Brief in [STORY.md](STORY.md) |
| 4 | Second Hearth and first villager | Somewhere to go and someone to meet. Brings the scatter engine (Poisson disk spacing and gradient noise from a seed), the variants engine (small parts mixed by a seed), the world as settings, and sleeping regions that catch up when the player returns |
| 5 | Weather, then seasons | Shared wind, rain, wetness, cloud and light, which every system reads and reacts to |
| 6 | Selling and photographs | Variety, once the main loop is fun |

Small fixes, whenever their area is open: pillars fade in coarse dots when they hide the player; the rose arch can hide the player; the mantle's hem touches the satchel while chopping; the apron's bow shows through the waistcoat.

## Keeping this file

- **Now** holds one thing. **Next** holds two. An idea the owner has confirmed goes to **Future** unless the owner says otherwise.
- When Now is finished, write it in the log, move the first Next up, and choose a new Next from Future.
- Update this file and the log in the same commit as the work.
- How an idea gets here is in [AGENTS.md](AGENTS.md), under Working with the owner.
- Who does each part is in [AGENTS.md](AGENTS.md).
