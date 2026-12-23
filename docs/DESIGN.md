# Design

**Draft, waiting for the owner to check.** It describes the look the game has now, so that new things match it.

## The look

Soft, painterly and miniature, like Tiny Glade. Handmade and slightly crooked, never sharp, glossy or flat. Judge it in the running game, not in a single picture.

Two states, and the change between them is the best moment in the game:

| Asleep | Awake |
|---|---|
| Grey mist, little colour, quiet | Warm light, full colour, birdsong, flowers open |

## Light

The light carries the mood more than detail does. The settings are `STOPS` in `src/world/sky.ts`.

| Time | Sky | Sun or moon | Feeling |
|---|---|---|---|
| Morning | `#9ab8dc` to `#fbd2a8` | `#ffbd80` | Soft and golden |
| Day | `#9cb8e8` to `#ecefd8` | `#fff0d8` | Bright, never harsh |
| Sunset | `#7a58a4` to `#ff8a58` | `#ff7a40` | Glowing |
| Night | `#1a35a4` to `#3c60d0` | `#6484ff` | Clear blue, never black |

- Shadows are coloured and soft-edged. Sunlight falls in broken patches.
- Fire and windows are the warmest things on screen, so they lead the eye home.

## Colours

| For | Colours |
|---|---|
| Grass | `#6f9355` `#a2b86c` |
| Leaves near the cottage | `#5f8a50` `#739c56` `#527c54` `#87a95e` |
| Path, soil, sand | `#c4a482` `#86764c` `#b3a27c` |
| Cottage stone | `#d6c08c` `#c4ae82` `#b9a9a4` `#aba0aa` |
| Roof tiles | `#ab7560` `#9c6454` `#b98670` `#8f5c50` |
| Timber | `#8d7050` `#9a7a56` `#80664a` `#a38660` |

- Use three to six close shades for one material, picked by a seed. One flat colour looks like plastic.
- Strong colour is for small things: flowers, fruit, clothes, fire.

## Shapes

- **Big, soft shapes first.** A tree is a few large billows, bright on top and dark below, not many small flecks.
- **Uneven on purpose.** Tilt, scale and colour vary a little, always from a seed.
- **Joined, not stacked.** Bodies and animals are one smooth surface. Never push balls and pills together.
- **Real things have a reason.** Stones carry weight, beams meet walls, plants grow from soil.

## Building any mesh

1. Gather two or three pictures of the real thing. For a character, use the owner's pictures.
2. Block out the large shape and check it from where the player will stand.
3. Add detail only where the player can see it. No hidden faces and no rounding too small to notice.
4. Draw repeated pieces as instances, or join them into one mesh.
5. Put it through `misty()`, so it sleeps, wakes and takes the light like everything else.
6. Look at it asleep and awake, by day, at sunset and at night, near and far.
7. Run `npm run meshes`. No empty, broken, unlit or inside out triangles.

## Movement and sound

- Nothing is fully still: leaves sway, the cat blinks, smoke drifts. Everything moves slowly.
- The character turns with the whole body, and the feet step round.
- Sound is soft and layered, follows place and time of day, and returns with the colour.

## On screen

One prompt at a time, in plain words. No meters, no clutter, and buttons large enough for a thumb.
