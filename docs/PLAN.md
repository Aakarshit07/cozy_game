# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** version 5.7 is released. The owner asked for work to continue without questions: anything that needs a review waits, and the next approved step starts. Every step after this one needs an answer from the owner first, so building has stopped.

**Waiting for the owner**
- Test high detail on the Windows laptop. Version 5.5 gave 33 to 42 frames a second there, and 26 to 34 ms a picture
- Check the drafts of [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and [CLAUDE.md](../CLAUDE.md)
- Check how the sister and the brother look, and say what she wears below the chest
- Decide when her expression changes. The cross face is built, but nothing shows it yet
- Decide whether the one who is not chosen also lives in the valley
- Say what is repaired, what it costs and what is inside the cottage
- On our cottage: tuck in the beams that show through the roof tiles, and trim the base stones that stick out past the corners?
- A page to look around houses made by the kit?
- Decide whether to fix the half minute of worse picture on screens held at 30 frames a second

Guides worth reading when a task needs them, never installed: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios).

## Now

### Cottage inside and repairs
Not started: waiting for the owner to say what is repaired, what it costs and what is inside. The building kit is ready for it: a part of the house can change from damaged to whole while the game runs. The cottage is still one solid block, so walking in needs walls with real openings, and a player and camera that know about them.

## Next

1. **Cooking**, a use for crops.
2. **Opening cutscene.** The storm, its cause and the aftermath, leading into choosing a character. The cause is not decided. Brief in [STORY.md](STORY.md).

## Future

In the agreed order. An engine is built with the first feature that needs it, not before.

| Order | Scope | What it gives |
|---|---|---|
| 1 | Second Hearth and first villager | Somewhere to go and someone to meet. Brings the scatter engine (Poisson disk spacing and gradient noise from a seed), the variants engine (small parts mixed by a seed), the world as settings, and sleeping regions that catch up when the player returns |
| 2 | Weather, then seasons | Shared wind, rain, wetness, cloud and light, which every system reads and reacts to |
| 3 | Selling and photographs | Variety, once the main loop is fun |

Small fixes, whenever their area is open: pillars fade in coarse dots when they hide the player; the rose arch can hide the player; the mantle's hem touches the satchel while chopping; the apron's bow shows through the waistcoat.

## Keeping this file

- **Now** holds one thing. **Next** holds two. An idea the owner has confirmed goes to **Future** unless the owner says otherwise.
- When Now is finished, write it in the log, move the first Next up, and choose a new Next from Future.
- Update this file and the log in the same commit as the work.
- How an idea gets here is in [AGENTS.md](AGENTS.md), under Working with the owner.
- Who does each part is in [AGENTS.md](AGENTS.md).
