# Plan

One thing now, two things next, everything else waits. Finished work moves to [LOG.md](LOG.md).

**Status:** version 5.9.6 is released with the room inside, the repairs, the fixes from two reviews, new hair for the brother, new broken trees and a smoother camera.

**Waiting for the owner**
- Test high detail on the Windows laptop. Version 5.5 gave 33 to 42 frames a second there, and 26 to 34 ms a picture
- Check the drafts of [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) and [CLAUDE.md](../CLAUDE.md)
- Check the new faces and hair, and decide whether her clothes, hair clip and boots should follow Fern's character sheet
- Decide when her expression changes. The cross face is built, but nothing shows it yet
- Decide whether the one who is not chosen also lives in the valley
- Decide whether to fix the half minute of worse picture on screens held at 30 frames a second

Guides worth reading when a task needs them, never installed: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) and [claude-code-game-studios](https://github.com/donchitos/claude-code-game-studios).

## Now

### Repairs and cottage inside
Agreed with the owner:
- **Repairs cost logs:** shutter 2, garden fence or bench 4, roof 6.
- **Logs come from storm-fallen trees near the cottage**, which are cut up. About 12 logs in all, a few minutes of chopping.
- **After each repair** a simple meal from the garden can be shared.
- **Inside:** one warm room with a fireplace, a bed, a table and a small kitchen corner. Shelves, rugs and photos come later as rewards.

Built in 5.9. Reviewed and fixed in 5.9.1, and waiting for the owner to play it. The shared meal waits for cooking.

## Next

1. **The opening.** Start screen, dark room, clothes, leftover wood, the fire in the house, the first small clearing in the mist, and the photo of the Hearth. It replaces the storm cutscene. Starts when the owner says so. Brief in [STORY.md](STORY.md).
2. **Cooking**, a use for crops.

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
