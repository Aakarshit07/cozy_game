# Lessons

Problems we solved, why they happened, and what stops them coming back. The lead keeps this list and gives each agent only the lines for its own job, in `.claude/agents/`. What was done and when is in [LOG.md](LOG.md).

**Guard** says how strong the protection is:
- **Test**: runs by itself with `npm test` or the build. The strongest.
- **Check**: a command someone has to run.
- **Rule**: only written down. The weakest, so turn it into a test or a check when you can.

## For any game

Take this part along when a new game starts.

### Working together

| What went wrong | Why | Do this instead | Guard |
|---|---|---|---|
| The first Hearthwood became messy | About ten systems were planned before one was fun | Build one small thing, play it, then add the next | Rule: one Now in the plan |
| Traits the owner gave became game rules nobody asked for | A guess was written down as a decision | Refine, ask, and write only after the owner confirms | Rule: `AGENTS.md` |
| "Just do it" for one night was treated as permanent | Permission was stretched beyond the work it was given for | Permission covers only the work it was given for | Rule: `AGENTS.md` |
| An owner's question was missed | It was answered in the middle of the work | Answer every question in the final message, and go through requests line by line | Rule: `ENGINES.md`, hand over |
| Work stopped at the usage limit | Five agents built at once | At most three at once, never two in the same files | Rule: `AGENTS.md` |

### Shapes and pictures

| What went wrong | Why | Do this instead | Guard |
|---|---|---|---|
| Boards used 108 triangles each | Rounded corners too small to see | Count triangles for each part, and spend them where the eye goes | Check: `tools/perf.mjs` limits the total |
| Hidden empty triangles, 804 of them | Rings and poles shrunk to one point | Drop them where the shape is made, with `dropEmpty` | Check: `npm run meshes` |
| The duck and the first character looked like toys | Separate balls and pills pushed together | Make living things as one smooth surface | Rule |
| A lighter board shape gave posts dark ends | Neighbouring faces shared their lighting | Flat faces keep their own lighting. Compare old and new close up | Rule: compare pictures |
| A stump showed through a living tree | Both states of the object existed from the start | Show a later state only when it happens | Rule |
| Clothes that looked right alone cut through each other in mixes | Each piece had fixed sizes and did not know what was under it | Give every piece an outline, and build the next layer from the outlines below it. Try random mixes, also kneeling | Test: `layers.test.ts` for the rule, pictures for the look |
| Hair looked like a wig of leaves | Many separate pointed pieces, each shaded like a leaf | Grow long layered locks from the crown to the edge, with fine strands along each one. Fade a second colour along the locks; never lay a dark piece on top | Rule for the character builder |
| Random houses had four chimneys and lanterns anywhere | A generator made for testing was shown as a design tool. It only asked what is allowed, not what looks right | Give every part a place first, then vary the choice inside it, like eyes on a face | Test: `house.test.ts`, 500 designed houses |
| 200 random houses passed, yet allowed settings still made broken ones | The random test never used the odd settings, such as a torn roof | Random tests use every setting, right up to its limits | Test: `house.test.ts` |

### Speed

| What went wrong | Why | Do this instead | Guard |
|---|---|---|---|
| Work went into triangles while pixels were the cost | Guessing before measuring on the real computer | Measure on the real computer first, and fix the biggest cost | Check: Find the slow part, in the Speed panel |
| Software drawing times here say nothing certain about a real computer | There is no graphics card here | Use them only to compare old with new, three times each | Rule: `ENGINES.md` |
| Old speed numbers were read as new ones | The copied text had no version or time | Results show the version and the time | Built into the Speed panel |
| Trees cost half of every picture on a laptop | Leaves were painted first, then hidden by the solid crown | Paint solid things first, see-through things after | Rule |
| Changing the detail level froze the game | It rebuilt the water's drawing code. This was the likely cause, not proven | Change settings by value, never by rebuilding | Rule |

### Movement and progress

| What went wrong | Why | Do this instead | Guard |
|---|---|---|---|
| The view swung over the roof by itself while walking | The camera dodged the house. It was tested turning on the spot, not walking | The player owns the angle. Fade what is in the way, never move the camera | Check: `tools/walk.mjs` walks seven routes |
| Legs crossed in fast turns | The whole body turned at once and left the feet behind | Head and shoulders lead, the feet step round | Test: legs never cross |
| Feet sank into the Hearth steps | The new ground was not tried at every spot | Try many random standing places on anything that can be climbed | Rule |
| Carried wood was lost on reload | It was not part of the save | Everything the player holds is saved | Rule |
| An older game could overwrite a newer save | The save's version was not respected | Never write over a save this version cannot read | Test: save engine |

## Only for Hearthwood

| What went wrong | Why | Do this instead | Guard |
|---|---|---|---|
| New players could not find the pale trees | They looked dark in the mist | Judge every goal in the mist, from the starting view | Rule |
| The roof, pillars and rose arch hid the player | Tall things near the path were not tried with the camera | Walk the camera round every new building. The rose arch is still open | Rule |

## Still open

- On a screen held at 30 frames a second, automatic quality steps down through every level for about half a minute, then returns to the best picture and stays there. The test looks only at the end, so it missed the blurry half minute.

## Adding a lesson

1. Only a problem that could happen again, in one line.
2. The cause must be proven. If it is only likely, say so.
3. Give it the strongest guard you can: a test, then a check, then a rule.
4. If the same problem returns, its guard was too weak. Make the guard stronger instead of writing a second line.
5. Copy it, in one short sentence, to the one agent it concerns. An agent has at most five.
6. Remove a line when it can no longer happen.
