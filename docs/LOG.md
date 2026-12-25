# Log

What has been done, newest first. What comes next is in [PLAN.md](PLAN.md). Pictures of each version are listed in [VERSIONS.md](VERSIONS.md).

## 2026-12-25

- **Version 5.10: the opening.** New game, then choose and name a character, then the whole opening in `STORY.md`, from the dark room to the picture of the Hearth. Its order and goals are rules in `src/game/opening/steps.ts`, with tests, and every step is saved. The mist can now have a second clear circle, used for the house. New pieces for the room: nightstand with a lamp, pegs and a picture. The picture was taken inside the game. Lighting the Hearth now brings the sunrise, so the valley wakes in daylight. Older saves skip the opening. Reviewed, and all eight findings fixed: the coat hung in the air from behind, dressing with the Clothes button did not count, day broke before the Hearth was lit, the lake shone white at night, two texts could overlap, the glow cut through the coat, a double press skipped the picture, and the goal showed before the eyes opened. The reviewer has not seen the fixes. Sound and real phones are not checked.
- **The opening is decided.** The owner's new opening replaces the storm cutscene: a dark room, waking without memory, clothes, a fire in the house, a small clearing in the mist, then the photo that leads to the Hearth. The storm comes back later as memories. Documents only, nothing built.

## 2026-12-24

- **The building kit.** Our cottage is now made from small named parts, a recipe of settings and a seed, and looks the same as before: 18 bricks moved by up to 3 cm. It costs the same to draw. A second recipe makes a different house with no new code; it is only a test and is not in the game. The roof and the shutter each have a damaged and a whole version, ready for repairs. Pictures in `docs/screenshots/kit`. Not in a released version yet, because nothing looks different.
- **Version 5.9.6: a steady camera while walking.** The camera no longer tilts, rises or slides by itself. In 5.9.4 and 5.9.5 it tilted up to 35 degrees by itself near the cottage. When the cottage hides the player, it opens around them instead, as the trees do, and fades away if the camera is inside it. Chimney smoke clears in front of the camera. New check, `tools/walk.mjs`, walks seven routes with keys and mouse. Not yet reviewed.
- **Version 5.9.5: tree felling and a new cat.** The pale trees now get a notch, break at the cut, tip over the stump, land on their leaves, lose them and become logs; before, the whole tree turned round its roots and shrank. The axe lands in the notch. The cat is one smooth sitting shape instead of joined balls. Inside the room, the string lights no longer cross the view and the doorstep stays, so its dark patch is gone. Not yet reviewed.
- **Version 5.9.4: camera, sky and Hearth ground.** Zoom speeds up and slows down gently, comes closer, and works with two fingers on touch screens. The camera can look up at the sky, and climbs over the cottage roof gradually; it used to jump up to 7 m when turned beside a wall. The noon sun stands high (78 degrees), and clouds have finer edges. Far blur starts later and is less than half as strong. The ground under both Hearths is level, so no side hangs in the air. The cat sits by the washing line, away from the door. Not yet reviewed.
- **Version 5.9.3: broken trees that look broken.** Stumps and fallen trunks have torn bark, a splintered edge, a flat cut face with rings, and roots that spread into the ground. The old ones were cones standing on a plain cylinder. Not yet reviewed.
- **Version 5.9.2: the brother's hair, new from scratch.** The old hair is deleted. Six layers of long locks grow from the crown, set as data in `src/game/pieces/tousled.ts`. The dark roots are one pattern that fades along the locks, where the old ones were separate pieces with a hard end. Fine strands follow each lock, where the old ones were noise over the whole head. Checked with every hat, the hood and running. Not yet reviewed.
- **Version 5.9.1: fixes from the 5.9 review.** A log left on the grass comes to the player after three seconds, so the goal never asks for wood that is not there. A repair that is ready comes before petting the cat. Messages sit above the button on every screen and hide behind the clothes screen. The door waits a moment before it can be used again. Still open: ropes on carried logs stand out from the side, moss is the same on every random house, and drawing calls pass the limit briefly while the door is open. The reviewer has not seen these fixes.
- **Fixes from the 5.8 review, also in 5.9.1.** Her dress no longer flips open while chopping, and her front lock follows her cheek. Lanterns on designed houses hang from their arm, and no plant grows over a lantern, window or shutter, which a test now checks. The camera stays beside the cottage instead of climbing over the roof while you garden. Carried logs sit closer to the back, though the ropes still stand out from the side.
- **Version 5.9: a room inside, and repairs.** The cottage is one warm room with a fireplace, bed, table and kitchen corner. Walk to the door and use it to go in or out. Four storm-fallen trees around the cottage give 12 logs, one for each chop. The shutter needs 2, the fence 4 and the roof 6, in any order, and nothing can run out. Mending the roof also clears the broken tiles. Repairs, trees and prices are settings in `src/game/repairs.ts` and `src/world/storm.ts`. Known: drawing calls pass the limit for about a second and a half while the door is open. Not yet reviewed.
- **Version 5.8.3: the brother's hair from the character sheet.** The owner asked for a better reference. The anime's character sheet shows the front, side and three-quarter views, so his hair now has a short tapered back, sharp flicks at the sides, an open fringe, a larger dark star and three tufts. Both characters have a clearer dashed shine. Reference pictures are not kept in this repository. Not yet reviewed.
- **Version 5.8.2: finer hair.** The owner wanted finer strands, not only pointed chunks. Hair now has three sizes: big locks, medium strands and thin loose hairs, plus fine lines and a dashed shine drawn on the surface. The brother's hair also stands clear of the skull, mixes big and small locks, and takes its light direction from a round shape so it shades softly. Checked with every hat, the hood and running. Not yet reviewed.
- **Version 5.8.1: the brother's hair.** The owner said it looked like a wig of leaves. The cause: 40 separate pointed pieces, each with a light middle and dark edges, stacked like tiles. It is now one joined surface with uneven grooves and pointed ends, made from a list of 14 clumps. Checked with every hat and the hood. Not yet reviewed.
- **Version 5.8: cute faces, natural running, garden at the back.** All from the owner's test of 5.7. The whole story was played as each character with no errors.
- **Faces and hair.** The owner found them creepy. Three head designs were compared and the storybook one was finished: bigger head, almost no neck, large low eyes, blush, warm skin in shade, and hair in separate locks. Small glances and soft blinks. The starter character is unchanged.
- **Garden behind the cottage.** One setting, `YARD` in `src/world/terrain.ts`, places the garden, its fence and its grass. The fence runs round the back with an opening on the right, and stones lead to it. The triangle limit for the gate view went from 950,000 to 955,000, because the bushes and ferns around the yard fell in new places.
- **House designer.** The owner saw random houses with four chimneys and lanterns anywhere. That page used a generator made to break the kit, not to design. `src/world/house/design.ts` now works like a face: every part has its own place, and only layout, size and colours vary. 500 seeds are tested. Plaster and stones are neat unless a recipe says `weathered`, as ours does.
- **Running.** The owner found it weird. The cause: 6 metres a second on short legs, reached with very long steps, so the hips sank and the body lunged. Now 5.2 metres a second with shorter, quicker steps, an upright body, a bounce and relaxed arms. Walking and running are two rows of numbers in `engine/motion/gait.ts`.
- **Cottage roof and corners.** The owner saw a beam through the front tiles. All beams now sit under the tiles, the boards reach the ridge, and the base stones end inside the corners.
- **House viewer.** `npm run houses` makes one page to turn houses around, mend and break the roof and shutters, and change the time of day.
- **The kit after its review.** The reviewer confirmed that our cottage looks, costs and plays the same, and found four faults, now fixed: wrong recipes are refused with a reason, houses the rules allow no longer look broken, gable timbers always touch, and one part can change while the game runs. The roof and the shutter were changed to whole and back 20 times with nothing left behind. There is no repair gameplay yet.
- **Version 5.7: play as the sister or the brother.** A new game asks who you will be and what you are called. A name is optional. Whoever is not chosen leaves the scene, because the owner has not decided whether they live in the valley too. Start over now asks again, so it also resets the clothes. The whole story was played as each of them with no errors.
- **Clothes and hair no longer cut through each other in the mixes the reviewer found**: long hair with a kerchief over a mantle, long hair with a scarf, and an open jacket over the apron dress. Clothes now measure what is under them, in `src/game/layers.ts`, with tests. His sash follows his leg, her skirt falls round a raised knee, and her hair keeps its body in a run. Old outfits are unchanged. Left: a small dark patch at her hip in the deepest kneel, and a few pixels of jacket through his sash in some running frames.
- The clothes screen always shows the piece you are wearing, also on a phone.
- **The two characters, first look.** Faces with detailed eyes that can change expression, two hairstyles, and the clothes from the owner's pictures, all part of mix and match. Pictures in `docs/screenshots/characters`. The owner has not checked them yet. Her long navy skirt and boots are placeholders, because her picture shows nothing below the chest.
- **Version 5.6: less work for high detail.** Smooth edges use a third of the memory per pixel, and blur, contact shade and glow are drawn at half size or smaller. On this software renderer the effects take about 15% less time. **No speed gain is confirmed until the owner's laptop measures it.**
- The reviewer compared nine views at three times of day in two sizes, and slow camera turns: the new picture matches 5.5, and nothing had to be fixed before release. Fine detail is very slightly softer. Near grass may shimmer a little on a real card, which could not be tested here. If it bothers the owner, set `smooth: 4` for that level in `LEVELS`.
- The speed test has a new line, **With extra smooth edges**, which shows what the old smoothing would cost, and its results fit in one screenshot on a laptop and an upright phone.
- **Project documents, as drafts.** [PRODUCT.md](PRODUCT.md) says what the game is and what we will not build, [DESIGN.md](DESIGN.md) records the look and how to build a mesh, and [CLAUDE.md](../CLAUDE.md) holds the short working rules. The owner has not checked them yet.
- **Lessons.** [LESSONS.md](LESSONS.md) lists the problems we solved, their causes and what guards against each. The first part works for any game. Each agent gets only the few lines for its own job, in its own file, so nobody has to read everything.
- Corrected an earlier belief about screens held at 30 frames a second: the picture gets worse for about half a minute, then returns to the best level and stays.
- **Mesh check.** `npm run meshes` looks at every mesh in the game and every piece of clothing for empty, broken, unlit and inside out triangles. First run: 371 meshes, 804 empty triangles, 12 corners with no light direction, nothing broken or inside out. All removed at the source. Old and new pictures match, so there is no new version. No speed gain expected.
- The tree crowns that looked suspicious in an earlier count are sound: neighbouring leaf balls share soft lighting on purpose.
- Four ideas from two public guides are now in our own rules: mark each request built, missing, broken or not checked; measure speed three times; compare looks in motion; try 200 seeds.

## 2026-12-23

- **Version 5.5 measured on the owner's Windows laptop, six tests.** High detail: 33 to 42 frames a second, 26 to 34 ms a picture (version 5.4: 33 to 36, 30 to 34 ms). Low detail: 59 to 60, 12 to 18 ms. A small gain, clearest in the lightest view.
- On high detail, smooth edges cost 7 to 10 ms, soft effects 6 to 7, grass 3 to 6, trees 0 to 6 and the lake 1 to 4. A quarter of the pixels saves 14 to 18 ms, so painting pixels is still the main cost.
- **Version 5.5: fewer triangles.** Counted every mesh and cut the waste: 21% fewer in the cottage view and 25 to 26% in the wide valley and Hearth views. No difference seen in side by side pictures, by day, at night and on low detail.
- Boards, posts and wall bricks use 44 triangles instead of 108. The reviewer found that the first version of this shape shaded posts and roof tiles differently. The shape was corrected, and roof tiles and Hearth stones keep their old rounded shape because it looks softer. The birds use about a quarter of what they did. Far grass uses half as many, slightly wider blades. The ground is cut into tiles so the part behind you is skipped. The cat, duck, reeds, Hearth carvings and the inside of far trees are lighter too.
- Measured here, drawing time fell only 2 to 3%, so triangles are not the main cost on this machine. The owner's laptop still has to be measured.
- The drawing check now fails above 950,000 triangles instead of 1,200,000.
- **Speed measured on the owner's Windows laptop (Intel Iris Xe, version 5.4, six tests).** Low detail: 60 frames a second, 14 to 19 ms a picture. High detail: 33 to 36 frames a second, 30 to 34 ms. Trees cost about 11 ms on low before version 5.3 and 4 to 6 ms now.
- On high detail, smooth edges cost about 10 ms, trees 6 to 8, soft effects about 6 and grass about 4 to 5. The lake, its reflection and moving shadows cost about 1 ms or less each.
- **Version 5.4 released:** the slow-part test shows its results on screen, with the version and time, because copied text from the owner's Windows laptop kept coming back old. Whether 5.3 made that laptop faster is not known yet.
- **Version 5.3 released:** lighter trees. On the owner's Windows laptop (Intel Iris Xe) trees took 11 of 21 ms a picture; on the owner's Mac (M1) about 1 of 12.
- Solid crowns are now painted before their leaves, so leaves hidden behind them are skipped. Leaves use simpler shadows and no brush texture. Old and new measured in turns here: 33 to 40% less drawing time, with no difference seen in three views.
- The Mac is held at exactly 30 frames a second, most likely by the browser or a power saving setting.
- **Version 5.2 released:** the stump was always there inside a living tree and showed through its trunk. It now appears only when the tree is cut, in the colour of the trunk.
- **Version 5.1 released:** fixes from the owner's first play of version 5.
- Turning: the head and shoulders lead, the feet step round and the character slows a little. Feet and knees no longer cross in rapid turns.
- Ducks are one smooth surface, made by `src/world/blob.ts` from a short list of parts.
- Changing the detail level no longer rebuilds the water shader. Shadows, the painted look and low-detail edges are lighter, with no clear gain measured here.
- The Speed panel has "Find the slow part", which times the picture without trees, grass, lake, shadows and effects.
- Fourth review: running turns still overlapped, one step kicked too high, the finder could be disturbed. All fixed.
- **Version 5 released:** garden, clothes, lake, movement, saved progress and speed work, with everything below.
- Hearth: a new fire with sparks and smoke, charred logs on hot coals, steps you can climb, and wood laid and lit at the bowl. The stroll home works from every side.
- Drawing is limited to 60 frames a second, and a speed display shows and copies the numbers.
- Bags sit properly with the cloak and mantle. The cottage roof and its plants no longer hide the garden. Cabbages are darker at night.
- All comments removed from the code. Their explanations are in `CODE_NOTES.md`.
- Third review: feet sank into the Hearth steps. Fixed, with no foot in the stone in 90 random stops.
- Agreed how ideas are refined and confirmed before they are written down.
- Wrote down the order of the opening story.
- Wrote the brief for the two characters, and added the `character-builder` agent.
- Started the plan, this log and the guide to the agents. New rule: no comments in the code.
- Second review of version 5: one must-fix and four small problems, all in the plan. Not released yet.
- Movement: a real run, bent elbows and ankles, natural kneeling, the axe on the belt and swung clear of the head.
- Clothes: true colours on the clothes screen in mist and lamplight, Done always in reach on phones, rounder boots, a hanging scarf.
- Wood is kept when the page reloads, and a save from a newer version is never overwritten.
- New players are guided better: pale trees, a starting view that faces one, and a clear way home after the Hearth.
- Better objects: garden soil and straw, the Hearth's crystal, the mother duck.

## 2026-12-22

- Speed: only what is seen is drawn, distant trees are simpler, shadows are kept. The cottage view went from 687 drawing requests to 168.
- Seven engines: save, crops, inventory, motion, water, wardrobe and perf.
- Garden with six crops, mix and match clothes, a new lake, saved progress and Start over.
- Agents defined for each engine, with a reviewer and a debugger.
- **Version 4:** soft trees, a natural character, bug fixes.
- **Version 3:** graphics rework based on the Tiny Glade trailer.
- **Setup one (version 2):** detailed cottage, yard and animals.
- **Version 1:** the first scene, from chopping wood to lighting the Hearth.
