# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** version 5.10 is released. Versions 5.11 to 5.17, the prologue, chapter one, its longer first day from [NARRATIVE.md](NARRATIVE.md) and the speed route, are on the branch `claude/sweet-fermi-uzgvin` and not released.

**Waiting for the owner**
- Play the prologue and chapter one, and agree to the parts marked **changes** in [NARRATIVE.md](NARRATIVE.md): the story in the game now differs from [STORY.md](STORY.md)
- Decide on the torch, which burns sticks, while the rules exclude fuel
- Confirm or change the suggested order for a bigger world: repair scenes, separate room and outside, field tiles and a bigger farm, a builder
- Say whether version 5.15 feels smooth when played on the Windows laptop, and whether the grass sparkle on the middle step is a bother. The speed route gives 25.0 ms a picture on high, 17.1 on middle and 15.5 on low. If it does not feel smooth, soft effects and grass on the middle step are the next to trim
- Check the drafts of [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and [CLAUDE.md](../CLAUDE.md)
- Check the new faces and hair, and decide whether her clothes, hair clip and boots should follow Fern's character sheet
- Decide when her expression changes. The cross face is built, but nothing shows it yet
- Decide whether the one who is not chosen also lives in the valley
- Decide whether to fix the half minute of worse picture on screens held at 30 frames a second

Guides worth reading when a task needs them, never installed: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios).

## Now

### The prologue and chapter one
Asked for by the narrative lead, in [NARRATIVE.md](NARRATIVE.md). Built in 5.11, from the title screen to the signpost past the Hearth.

The narrative lead has played 5.11 and finds the story too fast. The answer is written in [NARRATIVE.md](NARRATIVE.md): the story worked out backwards from its ending, and chapter one over three days, aiming for an hour, with a workbench, path lamps and five side stories. The whole plan is checked by `node tools/story.mjs`. Day one is built in 5.12: the lean-to with its workbench, the lamp by the gate, the thicket and the evening by the fire. Next, a player times day one. Days two and three are adjusted to what that shows, and built only after it. Until then the older, faster chapter follows day one.

Left from chapter one: the coat in the second house, the fishing rod on the mended roof, and the satchel view. Near the gate the picture needs more drawing than the limits allow: 237 calls against 200, and 1,069,000 triangles against 955,000.

The repairs and the room inside, from 5.9, are still waiting for the owner's word too. The shared meal after a repair waits for cooking.

## Next

1. **Cooking**, a use for crops.
2. **Second Hearth and first villager.** Somewhere to go and someone to meet. Brings the scatter engine (Poisson disk spacing and gradient noise from a seed), the variants engine (small parts mixed by a seed), the world as settings, and sleeping regions that catch up when the player returns.

## Future

In the agreed order. An engine is built with the first feature that needs it, not before.

| Order | Scope | What it gives |
|---|---|---|
| 1 | Weather, then seasons | Shared wind, rain, wetness, cloud and light, which every system reads and reacts to |
| 2 | Selling and photographs | Variety, once the main loop is fun |

Small fixes, whenever their area is open: pillars fade in coarse dots when they hide the player; the rose arch can hide the player; the mantle's hem touches the satchel while chopping; the apron's bow shows through the waistcoat.

## Keeping this file

- **Now** holds one thing. **Next** holds two. An idea the owner has confirmed goes to **Future** unless the owner says otherwise.
- When Now is finished, write it in the log, move the first Next up, and choose a new Next from Future.
- Update this file and the log in the same commit as the work.
- How an idea gets here is in [AGENTS.md](AGENTS.md), under Working with the owner.
- Who does each part is in [AGENTS.md](AGENTS.md).
