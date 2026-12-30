# Code notes

The code has no comments. What they explained is kept here, by file. The name in front is the part of the code the note is about.

## `engine/crops/index.ts`

- `Crop`: Growing things in plots. No dependencies, no drawing, and no clock of its own. Time is whatever unit you like (days, seconds), as long as crops and `advance` use the same one.
- `stages`: How many looks it goes through, from just planted (0) to ripe (stages - 1). At least 2.
- `time`: Time from seed to ripe while the soil is wet.
- `yields`: Fewest and most per harvest.
- `seeds`: Seeds handed back when the plant is finished.
- `again`: Can be harvested `times` in all, ripening again after `time`. Without this, once.
- `seasons`: When it may be planted. Without this, always. Plants already in the ground keep growing.
- `soak`: How long one watering lasts.
- `dry`: Growing speed in dry soil, where wet soil is 1.
- `seed`: Decides the harvests. The same seed and the same actions give the same garden.
- `saved`: What toJSON() gave last time. Anything broken in it is ignored.
- `progress`: 0 to 1
- `stays`: The plant stays, and will ripen again.
- `Plot`: `grown` was true at time `since`; growth since then is worked out when asked, so steps of any length agree.
- `settle`: Remembers growth so far, before something changes how it goes on.
- `look`: What stands in a plot, or null if it is empty.
- `wet`: How wet the soil is, from 0 to 1.
- `ready`: Time left until ripe if nobody waters again, 0 when ripe. Infinity if dry soil stops growth. Null when empty.
- `plant`: Returns false if the plot is taken, the crop is unknown, or it is the wrong season.
- `water`: Wets the soil, planted or not.
- `harvest`: Takes what is ripe, or returns null if nothing is.
- `advance`: Lets time pass, and tells which plants reached a new stage (only the newest, if several went by).
- `checked`: Mistakes in the crop list are the maker's, so they are told at once.

## `engine/inventory/index.ts`

- `createInventory`: Counts of things, by name. No dependencies, and no opinion about what the things are.
- `add`: Adds a whole number of things. Anything else is ignored.
- `take`: Takes all of `n` or nothing. Returns whether it could.
- `list`: What is held now, in the order it first arrived.

## `engine/motion/actions.ts`

- `Clip`: A movement as data. A channel missing from a key passes smoothly by; one missing from the clip is left to the walk.
- `in`: Seconds to blend in and out
- `keys`: `ease` shapes the way to this key
- `events`: Moments the game waits for, in seconds
- `sample`: The value of one channel at time `t`, or undefined if the clip never mentions it.
- `Actions`: Plays clips over whatever the body is already doing. A new clip fades in over the old one.
- `whole`: 0 to 1: how much of the channels in `lower` gets through. Lower it while walking and a clip only moves the upper body.
- `current`: The clip playing now, if any
- `time`: Seconds into it
- `stop`: Fades out what is playing. Events still to come are sent now, so the game never waits for one that was cut short.
- `mix`: Lays the clips over `base`, the value this channel would have without them.

## `engine/motion/ease.ts`

- `wrap`: The same angle, between -PI and PI.
- `ease`: Moves `v` towards `to`; `rate` is per second. Many small steps give the same answer as one long one.
- `travel`: How far something travels in `dt` while its speed eases from `v` to `to`.
- `Spring`: A damped spring, solved exactly, so it neither explodes nor changes character with the frame rate.
- `constructor`: `pull` is how quickly it answers (radians per second); `damp` 1 settles without overshoot, 0.4 swings like cloth.

## `engine/motion/example.ts`

- `leg`: A stick figure strolls over hills and waves. Bundle this for a page and it runs: it needs nothing but this folder.
- `limb`: From a joint, `length` along a limb that hangs down when `angle` is 0
- `thigh`: seen from the side, the turn of the thigh is all about one axis

## `engine/motion/gait.ts`

- `stride`: How a body of this leg length moves at this speed. Sizes scale with the legs, so a mouse and a giant both look right.
- `length`: Metres covered by one full cycle, a step with each foot
- `ground`: The share of the cycle a foot spends on the ground; below a half there is a moment of flight. No longer than a leg can reach
- `run`: 0 walking, 1 running
- `walk`: 0 standing, 1 at a full walk
- `Gait`: `swing` is negative forwards, as a turn about the axis pointing out of the left side. Lengths are metres, angles radians.
- `swingPath`: How the foot travels while it is off the ground, `s` from 0 to 1.
- `ahead`: running, the foot reaches past its mark and comes back to meet the ground
- `pitch`: the toes trail as the foot leaves and lift before the heel lands
- `groundPitch`: The foot against the ground while it carries weight, `s` from 0 to 1. Only used by feet with ankles.
- `bodyMotion`: The sway of the body at this point of the cycle. `load` from 0 to 1 is for something heavy on the back.
- `bob`: walking vaults over a stiff leg; running sinks into it and springs off
- `gait`: A complete pose on level ground. `phase` counts cycles: at 0 the first foot lands, at 0.5 the second. Advance it by `speed * dt / stride(speed, leg).length` and the feet will not slide.
- `stance`: Toes reach further back than the heel reaches forward, so the middle of a step lies a little behind the hip.

## `engine/motion/leg.ts`

- `Leg`: One leg, in metres. `shin` is from the knee to the sole, straight down. `heel` and `toe` are how far the sole reaches behind the shin, and in front of it to the ball of the foot. Give `ankle` (height above the sole) only if the foot can turn on its own.
- `Sole`: Where the sole should be: `at` is the ground beneath the shin, `along` points to the toes, following the ground. Seen from the hip, y up and z forward.
- `pitch`: Extra tilt of the foot, toes down; needs an ankle
- `roll`: 0 to 1: how much of the toes may carry weight
- `hip`: Turn of the thigh, as a quaternion [x, y, z, w]
- `knee`: Fold of the knee, 0 is straight
- `ankle`: Turn of the foot against the shin; 0 without an ankle
- `miss`: How many metres the foot fell short of its target
- `twoBone`: Two bones reaching for a point that is `y` up and `z` forward of the hip. Positive angles swing the leg backwards.
- `soft`: the last few millimetres are given up gradually, or the knee would snap straight
- `solveLeg`: Bends one leg so that its sole meets the ground. Without an ankle the sole rolls from heel to toe as the shin tips over it.
- `side`: the plane the leg bends in holds the hip, the foot and the direction of the toes
- `c`: from the point that touches the ground back up to the ankle
- `m`: the thigh's turn: first into the leg's plane, then the swing within it
- `w`: more than half way round: a leg turned backwards
- `hipCeiling`: The highest a hip can be while its foot still touches the ground. `flat` is the level distance forward to the foot, `aside` sideways.

## `engine/motion/walker.ts`

- `x`: The ground beneath the shin, in the world
- `pitch`: for `solveLeg`
- `s`: 0 to 1 through the step or the stance
- `rest`: Moves the resting place of this foot forwards or back, for poses such as kneeling
- `Walker`: Decides where two feet stand and when they step. A planted foot never moves in the world: the body travels over it. It also takes small steps to turn on the spot, to finish a stop and to catch up after a sharp turn.
- `phase`: In cycles; see `gait`
- `speed`: As measured from where the body really went, so pushing against a wall stands still
- `pace`: The speed the body should look like it is going; settles softly after a stop
- `landed`: Feet that landed in the last update
- `constructor`: `width` is from the middle of the body to a hip. The first foot is on the negative x side when facing +z.
- `home`: Where foot `i` belongs when standing with the body here: a little ahead, so that soft knees leave the soles flat.
- `place`: Stand here at once, for a teleport.
- `from`: short, even moments, so a slow computer takes the same steps as a fast one
- `if`: set off with the foot that is further behind, half way through its step
- `own`: steps in the rhythm of the walk follow the ground covered; the rest take a moment of their own
- `a`: in stride the foot keeps up with the body, or it would trail out of reach
- `body`: How the rest of the body goes along with the feet; see `gait`

## `engine/perf/counter.three.ts`

- `countPasses`: Counts draw calls and triangles by pass: 'shadow', 'world' (this scene), 'other' (this scene seen by any camera but `main`, such as a reflection) and 'screen' (effects over the whole picture).
- `during`: Counts everything drawn while `frame` runs.

## `engine/perf/index.ts`

- `GovernorOptions`: Speed tools that need no drawing library: a governor that picks how much detail a computer can afford, a grid for finding what is near, a fixed-size pool, and a budget that spreads long work over many frames.
- `levels`: How many levels there are. 0 is the best looking, the last is the fastest.
- `slow`: Average seconds a frame above which a spell counts as slow.
- `fast`: Average seconds a frame below which a spell counts as fast.
- `spell`: Seconds in one spell. Every decision looks at whole spells, never at single frames.
- `down`: Slow spells in a row before the picture softens.
- `up`: Fast spells in a row before it tries the better level again.
- `settle`: Seconds to ignore at the start, while things load.
- `createGovernor`: Watches frame times and answers with a level. It goes down quickly and up slowly, and each time a better level turns out too slow it waits twice as long before trying that again, so the picture never flickers between two levels. If even the fastest level does not help, detail was not the problem (a screen held at 30 frames a second, say), so it gives the looks back.
- `first`: mean frame time before the first step down, and the one that no level could better
- `quiet`: changing level costs a slow frame or two of its own
- `tick`: Call once a frame with the seconds since the last one. Returns true when `level` has changed.
- `if`: One long frame is loading or a hidden tab, not a slow computer. Two in a row are real.
- `choose`: The player's own choice: go to this level now, and never look better than `ceiling` on its own.
- `createGrid`: Things sorted into square cells on the ground, to find what is near without looking at everything.
- `near`: Every item in the cells that touch this square, written into `out`, which is returned.
- `cells`: All cells in use, each with the middle of its square.
- `createPool`: A fixed number of objects used again and again, so nothing is made or thrown away while playing.
- `items`: The items in use are the first `count` of these.
- `take`: Hands out an item to fill in, or undefined when all are in use.
- `each`: Visits every item in use, and takes back the ones for which `keep` answers false.
- `createBudget`: Long work cut into small steps. Each frame does as many as fit, and always at least one.
- `run`: Work for about `ms` milliseconds. Returns true when nothing is left.
- `eachTile`: For a square of ground that travels with the camera and repeats for ever, such as a lawn. Splits it into `n` by `n` tiles fixed to the world and calls `visit` for each one within `radius` of the centre. Tiles stay put as the centre moves; only the outermost change.

## `engine/perf/material.three.ts`

- `cloneMaterial`: The same material again, custom shader included, so that it can be given its own settings.

## `engine/perf/merge.three.ts`

- `alike`: Materials with the same answer look the same except for `color`, and are drawn as one with the colour kept in the vertices. Answer null for a material that must stay as it is.
- `keep`: Things to leave alone, with everything inside them. Marking them `userData.moves = true` does the same.
- `join`: Joins shapes into one. `place` says where each goes; `bones` writes down which shape each point came from.
- `dress`: The bucket's material, taking its colours from the vertices if needed. One is made per look and shared.
- `key`: a material that serves both kinds would switch shaders twice a frame
- `mergeStill`: Joins everything under `root` that never moves on its own into one mesh per look. The whole of `root` may still be moved, turned and hidden.
- `mergeMoving`: Draws many small moving pieces as one. Each piece keeps its own position, turn and size, and your code goes on moving the pieces exactly as before. Hide a single piece by scaling it to nothing: `visible` only works on `root`. `bounds`, in world space, lets it be skipped when out of sight; without it, it is always drawn.
- `m`: the pieces already carry their place in the world

## `engine/perf/scatter.three.ts`

- `Viewed`: Something that has to be told what a camera can see, just before that camera draws.
- `tint`: Multiply by each place's own colour.
- `until`: Drawn up to this distance from the camera. Leave out on the last level to draw it at any distance.
- `levels`: From near to far.
- `shadow`: What casts the shadow. Shadows are soft, so this can be far simpler than what is seen.
- `reach`: How far, in metres, a shader may push a vertex outside its own shape.
- `band`: Metres over which one level melts into the next.
- `cell`: Size of the squares that are skipped together when out of sight.
- `melt`: Makes an instanced material melt in and out by distance. Neighbouring levels use the same grain of dots, one keeping exactly the dots that the other leaves out, so there is never a hole, a double layer or a jump.
- `Drawn`: One list of places being drawn, shared by every part that is drawn there.
- `send`: Sends the list to the graphics card, but only if it is not the same as last time.
- `Scatter`: Many copies of a few shapes, spread over a world: trees, stones, flowers. Before each picture it lists only the copies that camera can see, each at the level of detail its distance asks for. Places are in world space, so leave `group` at the origin.
- `shade`: Simple shapes to draw into the shadow map in place of the real ones. Not part of `group`.
- `shape`: a sphere around each copy that holds every level of it
- `edge`: each level starts melting in where the one before starts melting out
- `view`: Lists what this camera sees. Cheap: whole squares are skipped at once.
- `for`: nearest squares first, so that things in front hide things behind before those are painted
- `scatterFrom`: Turns an ordinary InstancedMesh into a Scatter with one level, so it is culled copy by copy.

## `engine/perf/shadows.three.ts`

- `cacheShadows`: Keeps the shadows of still things from one frame to the next. They are drawn again only when the light has moved or `refresh()` is called; each frame then starts from a copy and adds just the things that move. Anything not named with `still()` counts as moving, so new things are always right, and naming them makes them cheap. Move the light in small steps rather than a little every frame, or nothing is saved. An object may bring simpler shapes for its shadow in `userData.shade`.
- `redraws`: How often the still shadows have been drawn, for tests.
- `frame`: Call once a frame, just before the main picture. Reflections drawn earlier use the shadows of the frame before.
- `refresh`: The still things have changed: one was added, removed, or grew.
- `still`: Top-level objects whose shadows can be kept.

## `engine/save/index.ts`

- `Store`: Keeps a game's progress between visits. No dependencies. Each system owns one named section, so systems never need to know about each other.
- `migrate`: Turns sections written by an older version into the current shape.
- `store`: Defaults to localStorage, or to memory alone where storage is blocked.
- `locked`: A save this game cannot read is locked, so it is still there for the game that can.
- `section`: Registers a section and hands back what was saved for it last time, if anything. Check its shape before trusting it.
- `flush`: Writes every section. Returns false if nothing was saved: storage is full or blocked, or it holds a save this version cannot read.
- `found`: Whether anything was saved before.
- `locked`: True when an unreadable save, usually from a newer version, is being protected. Only `startOver` replaces it.
- `startOver`: Forgets everything except the named sections, and saves nothing more. Reload the game afterwards.
- `moveOn`: Saves everything with the given sections replaced, and saves nothing more. Reload the game afterwards.

## `engine/wardrobe/index.ts`

- `Dye`: Mix and match outfits: which pieces exist, what is worn, and the rules between them. No dependencies, no drawing. Pieces, colours and rules are data. The game reads `look()` and draws it however it likes.
- `neutral`: Goes with everything, so it does not count when colours are matched.
- `palette`: Which palette its pieces are coloured from.
- `optional`: May be empty. Slots without this always hold something.
- `free`: Random outfits pick any colour here instead of matching it to the rest, for hair or skin.
- `Match`: Names other pieces: a slot id, a piece id, or `#tag`.
- `dyes`: One starting dye for each part that can be coloured.
- `parts`: What those parts are called, for the clothes screen.
- `clashes`: Cannot be worn together. The newer choice wins.
- `hides`: Stays on but out of sight, like a hat under a hood.
- `covers`: Named areas this piece covers, so that whatever is beneath can be drawn trimmed.
- `locked`: Not available until `unlock`.
- `Outfit`: What each slot holds. Empty slots are left out.
- `Shown`: One worn piece, ready to draw: `covered` lists the areas that other pieces cover.
- `ok`: False if nothing could change: an unknown or locked piece, or no way to resolve a clash.
- `removed`: Pieces that had to come off, or were swapped, to make room.
- `tints`: The last colours each piece was given, so taking something off and on again keeps them.
- `settle`: Puts a piece on and settles whatever it clashes with. Returns nothing if that is impossible.
- `losers`: Choosing something that would be out of sight takes off whatever hides it.
- `check`: Checks an outfit from anywhere, keeping what makes sense and filling required slots.
- `choices`: The available pieces for a slot.
- `outfit`: A copy of what is worn.
- `remove`: Empties an optional slot.
- `wearAll`: Wears a whole outfit, for example one from `random`. Anything that does not fit is left out.
- `hiddenBy`: The slot whose piece hides this one, if any.
- `look`: Everything in sight, in slot order, with real colours.
- `random`: A matching outfit for this seed. The same seed gives the same outfit. Nothing is worn until you pass it to `wearAll`.
- `open`: Required slots first, so that optional pieces make way for them.
- `if`: neighbouring pieces differ, so shapes stay readable
- `onChange`: Calls back with the slots that changed. Returns a function that stops it.
- `restore`: Takes back what `toJSON` gave. Anything unknown, broken or no longer allowed is dropped and named in the answer.
- `matching`: A small set of dyes that sit well together: one colour, a neighbour or opposite of it, and two quiet ones.
- `harmonious`: Hues sit well together when they are close, or nearly opposite.
- `checkCatalog`: Mistakes in the data should stop the game while it is being made, not surprise a player.

## `engine/water/index.ts`

- `Field`: The shape and movement of still water, with nothing about how it is drawn. Distances are in world units. A shore distance is positive on land and negative in the water.
- `blobShore`: A lake made of round pools melted together: coves and points come free. `blend` is how softly they join.
- `outlineShore`: A lake with any closed outline.
- `basin`: Ground height beside and under the water: a rounded bed `deep` below it, and a bank that climbs `bank` above it. `slope` is the slope at the water's edge.
- `x`: Middle of the baked square, half its width, and texels along a side.
- `data`: Two numbers per texel: shore distance, and depth (negative over land). Rows run along +z.
- `bakeLake`: Finds the water in a square of ground and stores how far each point is from the shore, and how deep. Works from ground heights alone, so it fits any terrain. Distances stop at `reach`.
- `line`: the shoreline as short straight pieces, one or two in every cell it passes through
- `keepAshore`: Moves a point straight away from the water until its shore distance is at least `gap`.
- `RING_LIFE`: Seconds a ring lives.
- `Ripples`: A fixed number of spreading rings. When all are in use, the one closest to fading gives way.
- `data`: x, z, age in seconds, strength: four numbers per ring, ready for a shader. Unused rings have strength 0.
- `float`: How something resting on the water rises (y) and leans (x and z) at a moment. Multiply by its size.
- `FLOAT_GLSL`: The same motion for a vertex shader: `vec3 floatAt(vec2 xz, float time)` gives y, leanX, leanZ.

## `engine/water/water.three.ts`

- `MIRROR_LAYER`: Objects on this layer are drawn in the reflection. Use `reflects()` rather than setting it yourself.
- `reflects`: Shows (or stops showing) an object and everything in it in the reflection. `only`: draw it nowhere else.
- `uniforms`: Shared by reference, so the game's own uniforms drive the water.
- `glsl`: Must define `vec3 waterAir(vec3 colour, vec3 p)`, the game's fog, and `float waterLife(vec3 p)`, 0 asleep to 1 awake.
- `clarity`: Metres of water after which about a third of the bed still shows.
- `float`: still water, with patches where a breath of wind passes over
- `vec2`: what the water mirrors, drawn out downwards like a wet brush
- `float`: the water itself: clear at the edge, deep green further out
- `vec2`: sunlight gathers into slow wavering lines on a shallow bed
- `float`: thin, broken light lines that wander along the shore
- `over`: from far off, water reads by the sky lying on it, or it would melt into the grass
- `vec3`: soft glitter from the sun or moon, and from one warm light
- `vec3`: the mirror already carries its own fog; what lies on the surface is fogged as a change to the water beneath it
- `createWater`: Still water for a baked lake: one quad, one material, and a small mirror picture.
- `e`: a little wider than the view, so ripples never reach past its edge
- `plane`: tilt the near plane onto the water, so nothing below it can show (Lengyel's oblique clipping)
- `light`: Sun or moon (direction towards it), sky light, and one warm glow such as a fire. Colours already include brightness.
- `setLow`: `low` halves the mirror, refreshes it less often and leaves out the finest strokes.
- `reflect`: Call once before drawing the scene. Redraws the mirror when it is due and the water is in view. `aside` runs around it, to switch anything that should differ in the reflection.

## `src/game/animate.ts`

- `HAND`: The palm, from the elbow of the right-hand side
- `BELT`: Where the axe hangs: beside the hip, its head at the belt and the handle trailing behind the leg
- `measure`: Where the bottom of a boot is, as seen from the knee. Falls back to the first boots if there are none to measure.
- `return`: it pushes off with the ball of the foot, not the tip of the boot
- `interest`: Something worth a look. The head turns to it a little when it is in view.
- `drawn`: 0 on the belt, 1 in the hand
- `rig`: it travels between the hand and the belt, so it belongs to neither
- `update`: Poses the rig for a body standing at `b`. `doing` is the move the game asked for, if one is playing. Returns true on a footfall.
- `rig`: the head stays level while the body leans, sways and turns beneath it
- `wield`: The axe hangs on the belt. It is in the hand to chop, and for a moment afterwards in case of another blow.
- `this`: with a watering can in that hand there is no moment to share
- `at`: from the hand, a little below the middle of the handle, to where the belt holds it
- `reach`: Bends an arm so that its hand is at `to`, seen from the body.
- `wait`: Something small to do now and then while nothing happens.

## `src/game/audio.ts`

- `Sound`: All sound is synthesised, so there are no audio files to load or license.
- `echo`: a gentle echo gives the music and birds a sense of open air
- `sprout`: A plant has grown a little, or is ready to pick.
- `update`: Called every frame. `near` is how close the player is to a burning fire, `shore` how close to the pond, both 0..1.
- `swell`: small waves: two slow swells that never quite repeat, silent while the pond sleeps

## `src/game/cloth.ts`

- `Finish`: How a surface behaves. `weave` shows threads, or strands of hair when negative; `fuzz` lights the edges like wool.
- `layer`: Which layer of skirts this is, counting outwards from 0.
- `sway`: How strongly each point moves.
- `Sway`: What the cloth reacts to: how fast we go, and how far each leg and arm has swung, as [left, right].
- `show`: How far the wearer is lit for show, 0 to 1: a soft neutral light, with no mist or lamps.
- `clothMaterial`: One material for skin, cloth and leather alike, so each moving part of the character is a single draw. The brushwork travels with the character, and soft edges catch the light like wool.
- `for`: and never lets a thigh through: outer layers keep a little further off
- a cape streams behind, and drapes over a raised arm
- `float`: one big window, up and to the left of the camera
- `Paint`: Colour by angle around (0 is the front) and by how far along the shape, 0 to 1.
- `Bolt`: Collects the shapes that move together, then sews them into one.
- `constructor`: `from` is where the group hangs, for shapes that are described from its parent.
- `skinned`: Skins a grid of points. `at` gets the way around and along, each 0 to 1.
- `smooth`: A smooth value between the rings (Catmull-Rom).
- `loft`: Skins a shape over a stack of ovals. `shape` can push points about, for folds and ragged hems. `gap` leaves it open at the front by that angle each side; a negative one leaves only a panel there.
- rings may be listed either way; keep the outside facing out
- `lock`: A flat strip along a path, for locks of hair, ribbons and straps. It lies against whatever is at `from`.
- `mix`: Blends two colours, each written #rrggbb.
- `rib`: Evenly pinched ribs, as in knitting.
- `hair`: The move for hair longer than the head. It is sewn on the body, not the head: `sway` says how far a point belongs to the body (1) rather than the turning head (0). `layer: 5` marks locks in front, which the wind presses on instead of lifting; `layer: 7` is the same over a mantle, and rises with it when an arm does.
- `clothMaterial`: `extra` adds paint of its own on top, as the face does.
- `reach`: hems below the knee follow the thigh no further than the knee does
- `gown`: The move for a long skirt; shorter ones keep `skirt`. `drapedOver` is the path of the cloth: a taut line from the waist to the knee, an arc round it, then hanging towards the ground in a curve. `gownOver` lays the front over each knee and the back over each calf.
- `sash`: The same path over the left thigh only, so a hanging end follows it as one piece.
- `joints`: Where the knees and ankles really are, measured from the body: the legs splay in a kneel, so angles alone are not enough.
- `layer: 2` on hair marks the lining behind the mane: it lags the wind, which opens the hair in a run
- `part`: Takes some of the faces of a grid but keeps the normals of the whole, so two pieces that move differently still meet without a visible edge.
- `crowd`: Gathers the columns of a loft towards the front, for detail such as a nose.
- `profile`: Half the width and depth of a stack of ovals at any height.

## `src/game/clothes.ts`

- `Bolts`: The parts of the body a piece can be sewn onto. Pairs are [left, right].
- `feet`: Shapes for these are described from the shin and from the shoulder, so a sleeve or boot reads as one piece.
- `covered`: Whether another piece covers this area.
- `girth`: Half the width and depth of whatever is worn on the body at this height, for pieces that lie on top.
- `over`: The same, with scarves, kerchiefs, collars and bows counted too: for hair and scarf tails, which lie outside everything.
- `outline`: The piece's own outline, already made to fit over what is under it. Outlines are worked out in the order of `LAYERS`, from the inside out.
- `Make`: Sews one piece onto the body.
- `PIECES`: Every piece: what it is, how it behaves with others, and what sews it. To add one, write its maker and add a line.
- `sewOutfit`: Sews everything in sight.
- `sleeves`, `throat`: Areas an outer piece can cover: upper sleeves that would poke through it, and a thick neck that long hair must lie outside.

## `src/game/dressing.ts`

- `Sight`: What the camera needs to know about the world to find a clear view.
- `CLOSE`: Slots that are best seen from close by.
- `makeDressing`: The clothes screen: remembers the outfit, shows the choices, and frames the character while they are made.
- `fill`: Fills a group with radio buttons, but only when the choices differ, so focus stays where it is.
- `fill`: a piece that is out of sight is not marked as chosen, so choosing it again brings it out
- `panel`: the game listens for these keys too; inside the panel they belong to the panel
- `measure`: The part of the window the panel leaves free.
- `findView`: The direction nearest to where the camera already is that is open, and better still, with the sun on the face.
- `allow`: Every frame: whether the screen may be open right now. Its light on the character comes and goes gently.
- `frame`: Places the camera so the character stands in the space beside the panel, and turns them to face it.
- `seen`: move sideways and down, so the middle of the free space is where the character stands

## `src/game/faces.ts`

- `FACES`: Every painted face as data: the shape of the head as rings, then eyes, brows and mouth in metres from the middle of the head. The name is also the id of its piece in clothes.ts.
- `rest`: How this face looks when it feels nothing much.
- `EXPRESSIONS`: What a mood adds to `rest`: brows (`lift`, `tilt`, `arch`), lids (`open`, `tilt`, `low`) and mouth (`wide`, `curve`, `open`). To add one, add an entry. `cross` is there to prove that all three move; which moods the game shows, and when, is for the owner to decide.
- `MAIN`: Eyes, brows and mouth are painted by the shader on the smooth head, so they cost no triangles, take the light of the skin and stay sharp up close. Positions run around the head, so nothing stretches towards the cheeks.
- `makeFeatures`: Holds the paint's values for one character, and eases them from mood to mood.

## `src/game/farm.ts`

- `Produce`: Time is counted in days of the valley. In play, a day lasts twenty minutes.
- `start`: Seeds in the pouch at the start.
- `SURVIVORS`: What survived the storm: plot, crop, and how far it had grown.
- `AWAY`: Time away counts, up to this many days, so a long break is a nice surprise rather than a different garden.
- `awake`: once the Hearth is lit, time passes here even while nobody is playing
- `for`: Whatever an old save held, there is always something to plant of every kind.
- `held`: the watering can turns to face forward in the hand
- `toPlant`: The chosen seed, or the next kind along once those run out.
- `when`: Plays the move, and does the deed when the hands get there.
- `PLOTS`: one can reaches the neighbours in the same row too, which keeps this a pleasure
- `action`: The one thing to do from where the player stands, favouring what is in front.
- `started`: Whether the player has done anything here yet.
- `key`: Number keys choose a seed, Q moves to the next.
- `update`: `days` is how much of a day has gone by: 0 while the garden sleeps. Call after the player has moved.
- `tip`: hold the can level whatever the arm does, then tip it

## `src/game/input.ts`

- `Input`: Keyboard, mouse and touch, reduced to: a move vector, a look drag, zoom and "use".
- `if`: Space and Enter press a button reached with the keyboard, rather than reaching past it into the world

## `src/game/look.ts`

`GAIN` is the brightness before the tone curve. The packed 4 byte picture format rounds down slightly, so it gets a little more than the full format, which is used on cards that cannot draw to the packed one.

- `makeLook`: Draws the world, then the soft effects at half size or smaller, then one full-size pass that puts them together, then the edge filter. Everything full-size is written once.
- `world`: The only target with several samples a pixel. Its colour is packed in 4 bytes instead of 8, which halves the memory moved for every sample; cards that cannot draw to that format use the old one.
- `makeShade`: Soft shade where things meet: under eaves, between tiles, at the foot of walls and trees. Depth travels beside the shade, so its blur reads one picture instead of two.
- `makeBlur`: Miniature focus, at half size. `shrink` weights each colour by how blurred it is before anything mixes, and takes the sharpest of four depths, so sharp things leave no halo in the soft distance. The weight is never zero.
- `makeGlow`: Light spilling from lamps and fire. The threshold is applied before shrinking, or small lamps would lose their glow.
- `makeFinish`: Soft highlights, sun-faded colour. Slightly soft things take four samples at full size, because half size cannot show a blur of one or two pixels and leaf dither would show through. `min(c,vec3(4.))` gives blurred lamps their yellow.
- `makeEdges`: Smooths what is left of the stairs along edges. It works on the finished picture, as edges must be judged by the brightness the eye sees. Flat areas stop after five reads. More `soften` blurs textures without calming the grass.
- `lens`: How many samples make up the soft distance. 0 turns off every soft effect and leaves only the colours, which match.
- `smooth`: Samples a pixel, and whether the edge filter runs.
- `fit`: Call after the renderer changes size.
- `warm`: The finish pass has one shader for the screen and one for a target. Drawing both once at the start avoids a pause at the first detail change.

## `src/game/moves.ts`

- `Move`: What the character can do, as data. Lengths are metres, angles radians. crouch: hips down. shift: hips forward. side: hips sideways. pitch: bend forward. twist, roll: turn and tilt of the body. head X nods down, Y turns, Z tilts. arm X is negative forwards, Y turns inwards, Z is outwards; elbow folds the forearm forwards. R is the side of the axe and the can. axe: its angle in the hand. edge: which way the blade faces. grip: 1 brings the other hand to the handle. foot: where that foot rests, forward or back. heel: how far that foot tips onto its toes.
- `lock`: Seconds the player stands still for it. Without it, walking off simply blends the move away.
- `reach`: Step this close to the target first
- `LOWER`: Parts of the body that belong to the legs once the player walks
- `stand`: Standing again with nothing in the hands, to begin and to end on
- `kneel`: Down on one knee, the other foot flat in front
- one hand on the knee, the other from the ears down the back
- `IDLES`: Small things to do while standing about, picked in turn. `calm` ones also suit people who ask for less motion.

## `src/game/particles.ts`

- `Particles`: One pooled point cloud. Additive for sparks, normal blending for smoke and chips.

## `src/game/people.ts`

- `LOOKS`: The two complete looks, as outfits.
- `wearLook`: Puts one on. Nothing in the game calls it yet: the starting character is unchanged.

## `src/game/layers.ts`

The rules that lay one thing over another. Plain numbers with no Three.js, so they are tested without a browser. A piece with no outline here or in `clothes.ts` is invisible to whatever lies over it.

- `restOver`: How far out something rests at one point: never nearer than `floor`, `gap` outside the widest thing from `from` down to here, and so never falling back in under it. `flattest` stops it wrapping round the side of the body.
- `HAIR`, `SCARF`: These distances for each place they lie.
- `kerchiefOver`, `coatOver`: Outlines that grow with what is under them. Below the waist a jacket is wider than the folds of a skirt.

## `src/game/pieces/body.ts`

- `BOW`: The apron bow, as an outline for hair to lie on.
- `tailAhead`: With long hair the tail of the scarf hangs in front, over the shoulder, instead of through the hair.
- `buckle`: Where on the strap a buckle sits, in rows from its front end.
- `sleeve`: A sleeve from shoulder to wrist, cut at the elbow. Both halves are rounded there and overlap, so no bend opens a gap.
- `top`: `t` runs along the whole sleeve in both halves, so the folds meet
- `SHOULDER`: Rounds off the top of a sleeve, so it turns smoothly in its seam.
- `REST`: it falls over the coils and then lies against whatever is worn behind; the animation holds it out by REST
- `kerchief`: a square folded to a triangle, knotted at the throat

## `src/game/pieces/faces.ts`

- `painted`: Sews the head of one of the `FACES`: one smooth surface from crown to neck, with the nose and cheeks pushed out of it.
- `NECK`: The face is sewn on the body and turned by the shader like long hair, so the neck stays in its collar while the head nods.

## `src/game/pieces/hair.ts`

- `longHair`: One smooth sheet from temple to temple around the back. It parts in front of and behind the shoulder only where it reaches it (`SPLIT`), so no seam shows beside the head. The blunt fringe is sewn on the head, everything else on the body, so it hangs still while the head turns. A rounded lining behind the mane gives it depth when it lifts in a run.
- `DEPTH`: How thick the hair is at mid length: the distance from the mane to the lining behind it.
- `hood`: inside a hood the hair is tucked away
- `sheen`: A few soft lines (`LINES`) between broad smooth strands, and a soft band of light round the crown.
- `GROOVE`: The lowest a groove between two tufts may lie. Any lower and it dips under the forehead, and skin shows as a pale dotted line.
- `CUTS`: The narrow splits in the fringe.
- `tousled`: Two connected layers, `LOW` and `HIGH`, each one surface with a spiky edge. A `Tip` says where a spike begins, how far down its point and the notch before it reach, how far it leans and how far it turns outward. `ink` darkens the crown and the lock that falls between the eyes.

## `src/game/pieces/head.ts`

- `face`: The face itself. Cheeks, lips and brows take their colour from the skin and hair.
- `scalp`: A point on the scalp: `a` around from the front, `f` down from the crown, `r` out from the middle.
- `combed`: Combed hair lying close to the head, ending at the hairline `edge(a)`.
- `hairline`: The hairline sits high at the front, dips past the ears and runs down to the nape.
- `fringe`: Locks swept across the brow from a side parting.
- `strands`: Shades neighbouring strands a little apart.
- `locks`: under a hat only the ends show, so the top stays flat
- `plait`: Three strands crossing over one another along a path.
- `coil`: a coil of hair: high on the head, or at the nape when a hat needs the room

## `src/game/pieces/legs.ts`

- `seat`: The seat, which also closes the tops of the thighs in a deep bend.
- `hip`: Rounded ends that overlap at each joint, so no bend opens a gap.
- `breeches`: full, and gathered below the knee over ribbed socks
- `sole`: A stitched welt and a leather sole that follow the outline of the shoe, a little narrower at the heel.
- `ANKLE`: The top of a foot, rounded to turn inside the shaft.
- `s`: carved from one block, open at the instep, with a turned-up toe

## `src/game/pieces/travel.ts`

The clothes of the two looks.

- `neckline`: The V of the dress: its height at each angle. The skirt below the chest is a placeholder.
- `FOLDS`: Where the cloth of the high collar folds, by angle; `fold` is the raised form and `shadow` the soft shade beside it.
- `opening`: How far the jacket stands open, down its length.
- `knotted`: Holds the sash, the arm wraps and the one glove, because there are no slots for waist or hands.
- `COLLAR`: The collar of the jacket, as an outline for hair and kerchiefs to lie on.
- `chestStrap`: Lives in the bag slot and hangs like the other bags, so it lies over whatever is worn.

## `src/game/player.ts`

- `atEdge`: true while the player is pushing against the edge of the mist
- `approach`: Stepping up to something before acting on it
- `constructor`: `calm` leaves out the livelier idle moments, for people who ask for less motion.
- `interest`: Something nearby worth a glance, or null
- `act`: Plays a move from moves.ts, such as 'plant'. With `at` the player turns to that place and steps closer if the move needs it. `on` hears each of the move's events at its exact moment, exactly once, even if the move is cut short.
- `doing`: The move being played, if any
- `busy`: True while a move holds the player in place
- `update`: dir is in world space, already turned to match the camera. Returns true on a footfall.
- `if`: start as the last step lands, or when something is in the way

## `src/game/rig.ts`

- `Rig`: The parts of the character that move. The rig builds them once, the clothes hang on them, the animation poses them.
- `legs`: Pairs are [left, right]
- `feet`: Turn at the ankle inside the shins, and at the elbow inside the arms. Every shoe has its sole at the same height.
- `flow`: How strongly cloth streams behind, 0 to 1
- `show`: How far the character is lit for the clothes screen, 0 to 1
- `dress`: Changes clothes: everything in `look` is sewn on, and what was worn before is thrown away.
- `down`: the cloth reads the limbs as it is drawn, so whoever poses them need not know about it
- `mesh`: One mesh for each part that moves on its own, because each is one draw.
- `cloths.face`: The painted faces have a mesh and a material of their own. The simple face still lives in `head`, with its two eye meshes.
- `features`: Reads the blink from the first eye mesh, so the animation needs to know nothing about painted eyes.
- `express`: Changes the expression, by name. `settle` eases towards it and is called every frame.

## `src/game/seeds.ts`

- `leaf`: Small painted pictures for the seed tray, drawn in a 32 by 32 square.
- `makeSeedTray`: The quiet row of seeds beside the garden, and the line that says what is in the basket.
- `b`: so the next press of Space uses the garden, not the button

## `src/game/stage.ts`

- `alike`: Painted and unpainted surfaces that differ only in colour can be drawn together.
- `makeStage`: Where things join the scene. Whatever is added here is drawn cheaply; plain `scene.add` also works and is always correct, only slower.
- `scene`: Each camera, reflections included, is shown only what it can see.
- `still`: Things that stay put. Small meshes are joined by material, big sets of copies are culled one by one, and their shadows are kept. Parts that move on their own need `userData.moves = true`. After changing one of them, call `shadows.refresh()`.
- `prepare`: Gets every shader ready while the page stays responsive, so the first picture does not stutter.
- `loose`: One thing that comes and goes, or moves as a whole. It keeps its place, but leaves its parent.
- `moving`: Creatures and other groups of small moving pieces: drawn as one, moved as before.

## `src/main.ts`

- `renderer`: asking for errors makes the browser wait for each shader
- `rails`: Each stretch of fence, as one circle that slides along it to stay beside the player. No gaps to slip through.
- `action`: one press, one action: a second press before the next frame must not repeat it
- `felled`: What is left is a low stump, which you walk round.
- `if`: petals drift from the rose arch, leaves from the trees
- `inCottage`: Is this point inside the cottage: its walls, or its steep roof and overhanging eaves?
- `clearView`: How far the camera can back away before it would enter the cottage. Eaves right overhead do not count, or there would be no room at all beneath them.
- `k`: Rise behind the Hearth and look back over the valley as it wakes.
- `want`: By the cottage wall there is no room behind the player, so look down from above instead.
- `if`: easing cuts corners, so check where the camera really is as well
- `LEVELS`: From best looking to fastest. The first two differ only on close inspection. `smooth: 4` brings back the finer, dearer edges; the Speed panel measures them as "With extra smooth edges".
- `governor`: If a computer struggles, soften the picture instead of dropping frames, and bring it back when there is room.
- `faceTowards`: turn towards home, where there is something to do
- `going`: While the valley wakes, stroll out to the path to look at it. It also leaves a clear view home afterwards.
- `strides`: Short strides, so a slow frame cannot carry you past the middle of a fence.
- `chops`: every tree felled so far gave its wood, so whatever is not in the Hearth is on your back

## `src/world/bits.ts`

- `Bits`: Collects many small pieces (stones, shingles, leaves) and draws them in one go.
- `stick`: Lay a piece flat against a surface: its +Z faces along `n`.
- `build`: `shade` is a simpler shape for the soft shadow: a box for anything box-like.
- `BLOCK`: What a rounded block looks like to a soft shadow.

## `src/world/buildings.ts`

- `makeHearth`: The Hearth: a giant stone lantern. Four leaning pillars hold a cap over a bowl of fire, and the carvings light from the ground up when it wakes.
- `worn`: Every course is laid from separate worn blocks around a solid middle.
- `if`: a carved flame-mark on the outer face of each block
- `facets`: a cut crystal resting in the crown, which lifts and turns once the Hearth is awake
- `setAwake`: 0 cold, 1 fully awake

## `src/world/cottage.ts`

- `vineLeaf`: One broad ivy leaf, creased along its middle, with a paler edge.
- `n`: the cups light as one open flower; the inner petals stay a touch deeper
- `wallStones`: Stones laid in uneven courses, each a little different.
- `plaster`: Old limewash: brushed unevenly, faded near the ground, and flaked away to the stone in places.

## `src/world/critters.ts`

- `makeCat`: A ginger cat who has claimed the doorstep.
- `makeBirds`: Small birds that peck in the grass and flit away when you come close.
- `duck`: One duck as a single painted shape, so a whole family costs four draws.
- `motherDuck`: The mother: a long low body, a folded wing in three layers, a curved neck and an upturned tail.
- `makeDucks`: A mother and her ducklings, who swim round the pond in a line. `ring` marks the water where they pass.
- `N`: how far out they may swim in each direction: well clear of the reeds, evened out into one smooth loop

## `src/world/crops.ts`

- `BED`: Measured from the cottage, like everything in the yard.
- `Sculpt`: Gathers leaves, stalks and fruit into one painted shape.
- `at`: Moves and turns whatever is added next.
- `leaf`: One leaf or petal, curving along its length. `lift` is its angle at the base (0 lies flat, 1.57 stands up), `bend` how far that falls over the length, `cup` raises the edges, `full` moves the widest part towards the tip.
- `solid`: Adds a ready-made shape. `paint` colours each point, and may move it.
- `ball`: A round fruit, darker underneath, with a soft shine towards the top.
- `sown`: Freshly planted: a little nest of earth with its seeds, and a tag in the colour of what will grow.
- `sprout`: The first two leaves.
- `for`: feathery fronds: small leaflets in pairs along an arching stalk
- `if`: trumpet flowers, and the first small green fruit
- `faces`: Always faces the gate, instead of any way it likes.
- `LOOKS`: One entry per crop. Each is drawn in five stages: sown, sprout, young, nearly there, ripe.
- `Shown`: What to draw in a plot.
- `makeFurrows`: The floor of the bed: trodden earth between the ridges, with old straw scattered over it.
- `rails`: The ridges, as lines to walk beside.
- `spots`: Where each plot is in the world.
- `if`: a little growth inside each stage too, so nothing stands still for long
- `bounce`: A gentle bounce, for a new stage or a fresh seed.

## `src/world/grass.ts`

- `bake`: Bakes ground colour, grass cover and height, so each blade can match the soil it stands on.
- `ground`: Height of the ground, near enough for deciding what is in view.
- `makeGrass`: A lawn that travels with the camera, laid as square turfs fixed to the world. All turfs are one shape, and each turf shuffles its blades by its own position, so none looks like another. Only turfs in view are drawn. Colour, length and height come from the baked maps.
- `corners`: clumps lie in no order, so drawing only the first part of a turf thins it evenly
- `float`: blades lie the way the wind has combed them, in tufts
- `s`: edge smoothing can push a thin blade's colour below zero
- `view`: Lists the turfs this camera can see.
- `density`: Thin the lawn evenly on slower computers.

## `src/world/leaves.ts`

- `sprig`: Draws a sprig of many small leaves. One flat card carrying a sprig gives far finer foliage than modelling every leaf, for a fraction of the cost.
- `if`: one arching frond, base at the top of the canvas
- `img`: Give the empty pixels leaf colour too, or far-away leaves pick up dark edges.
- `cover`: Smaller copies for far away, each keeping as much leaf cover as the original.
- `cover`: Without this, distant crowns break up into glitter.
- `sprigCard`: A gently cupped card for ivy and garden greenery. Faces +Z.

## `src/world/mist.ts`

- `chunk`: Light wraps softly around everything, and glows through leaves from behind.
- `chunk`: Broken sunlight: slow drifting patches, as if clouds and tall trees stood outside the picture.
- `chunk`: Wider, smoother shadow edges: 14 taps instead of 5.
- `mist`: The storm's mist. Every material in the world is made here, so one set of uniforms decides what is grey and silent and what has come back to life. `uR` is the radius of the awakened region around the Hearth.
- `uSee`: How far the camera is from the player; 0 while the camera is not following anyone.
- `uEaves`: Height of the cottage's eaves.
- `c`: by moonlight colours sink into blue, except where a lamp reaches
- `AWAKE`: How awake this instance is: 0 in the mist, 1 once the wave has passed over it.
- `seeThrough`: Trees thin out where they would hide the player or swallow the camera; the roof only along its eaves.
- `PAINT`: Hand-painted unevenness, so no surface is one flat colour.
- `plain`: For things that move: skips the world-fixed paint pattern, which would slide over them.
- `softLeaf`: Leaves and petals are lit the same on both faces, which keeps foliage soft.

## `src/world/plants.ts`

- `Circle`: `slip`: something small, which you walk round even when you meet it head-on.
- `SPECIES`: Four species, so a patch never looks copied and pasted. `far` is the same flower with fewer faces.
- `border`: cottage-garden borders: tall at the back, low in front
- `makeWaterside`: Ferns for the damp ground under the trees. What grows in the pond is in pond.ts.
- `LEAF_TONE`: The average brightness of the sprig picture, so bare billow and leaf match.
- `crown`: A leafy mass. Smooth solid billows carry the light and shade, and a coat of sprigs in the same tone gives the leafy outline. Both take their light and colour from where they are in the crown, so a gap between leaves never shows a different tone behind it: that difference is what makes foliage speckle.
- `reach`: How far out of each billow a point is: 0 at its middle, 1 on its skin.
- `n`: light the billows as they are, but let neighbours melt together and the whole crown read as one form
- `billows`: The billows, at any fineness. Neighbouring faces share their corners.
- `coats`: Each entry of `fewer` keeps one sprig in so many, and makes it larger to cover the same crown.
- `y`: an even spiral over each billow, so no bald patches
- `f`: sprigs face roughly outwards, but loosely, so the outline stays feathery
- `STONE`: A chiselled boulder: broad flat faces rather than a smooth pebble.
- `billowMat`: The solid billows sway and take the light exactly as their leaves do.
- `lobes`: Lobes gathered around a few limbs, so no crown is a plain ball.
- `FOREST`: The forest wall: broad crowns that billow right down to the ground.
- `trunk`: A trunk with flared roots that forks into the crown.
- `bare`: Plain shapes and where they stand, for a mirror: billows and trunks without their leaves.
- `for`: Trees on the far slopes use fewer, larger sprigs.
- `slim`: the crowns of the far forest reach the ground, so from a distance their trunks are hidden
- `shadow`: the smooth billows cast the shade; leaf cards would pepper it with holes
- `shrub`: Bushes and stones soften the edges of the groves.
- `reflection`: Simple copies of whatever grows near a point, to be drawn in a mirror and nowhere else.
- `makeChoppable`: The young trees beside the path that you can chop.
- `pale`: In the mist these two stand out, pale and a little warm.

## `src/world/pond.ts`

- `pondEdge`: Where a line from the middle of the pond reaches this shore distance.
- `ribbon`: One tapering leaf or petal that starts upright and arches over by `lean` radians.
- `AFLOAT`: Lifts and rocks a thing on the water; it lies still until the pond wakes.
- `stands`: thick stands with open shore between them, and a wide gap where the path side meets the water
- `pos`: a notched leaf with a turned-up rim and pale veins
- `up`: lit from above like the meadow's flowers, so they stay bright on dark water
- `for`: each family: a big one in the shallows, smaller ones gathered round it
- `makeSmallLife`: Dragonflies hover, dart, and now and then touch the water. Petals settle on it and drift.
- `bankForMirror`: The land around the pond, coarse, for the reflection alone.
- `mirrors`: Call once when the world is built: gives the pond something to mirror.
- `scene`: every lamp must be there too, or materials would be rebuilt between the two views
- `nearness`: 1 at the water's edge, 0 from about nine metres away.
- `moved`: from across the valley the mirror is a sliver: draw it again only now and then, or when the view changes

## `src/world/sky.ts`

- `Stop`: t: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset.
- `HUES`: colours ready to mix, so that nothing is read from text while playing
- `night`: 0 by day, 1 at night.
- `lit`: Where the shadows believe the light is.
- `float`: the storm's mist still stands around the edge of an awakened region
- `dome`: after everything solid, so only the sky that shows is painted
- `swap`: The light swaps between sun and moon on opposite sides, so it must be out at that moment.
- `grey`: Once the region wakes, the far mist picks up the colour of the hour.
- `if`: Snap the shadow camera so shadows do not shimmer while walking. The light itself also moves in
- `if`: small steps, a few centimetres of shadow at a time, so still shadows need not be drawn every frame.

## `src/world/terrain.ts`

- `POND`: Its middle, and a radius that nothing in the water reaches past. The true outline is `shoreDistance`.
- `PLAY`: The area you can walk in this first scene.
- `fromYard`: Yard coordinates (x along the cottage front, z out from the door) to world.
- `pools`: Pools melted together, which leaves a cove on either side.
- `shoreDistance`: Metres to the water's edge: positive on land, negative in the pond. Everything about the pond's outline comes from here.
- `isShore`: The bare muddy rim and the pond itself, where no grass or flowers grow.
- `stayAshore`: Keeps someone on foot out of the pond; they may get their toes wet.
- `if`: the bank runs gently into the water here, steeply there
- `wall`: worn earth and soft shade where the walls meet the ground
- `rings`: Fine polar grid near the play area, coarse in the far hills.
- `turf`: tufts of light and shade, so the lawn still reads as grass where the blades thin out
- `float`: the ground darkens where the pond keeps it wet, and small pebbles lie along the edge

## `src/world/yard.ts`

- `GATE`: All positions here are measured from the cottage: x along its front, z out from the door.
- `for`: stones and mushrooms gather along the walls and fence

## `tools/engine-check.mjs`

- `import`: Keeps engines reusable: they may import only their own files, plus three in files ending .three.ts.

## `tools/perf.mjs`

- `import`: Prints what each standard view costs, and fails when it costs more than the budget. Needs `npm run dev -- --port 5199`.
- `import`: node tools/perf.mjs [view,view] (PORT=5201 uses another port, LOW=1 measures low detail)
- `import`: 'calls' and 'triangles' are those of an ordinary frame. Now and then the pond's mirror or the kept shadows are
- `import`: drawn again; 'most tri' is a frame with both. Counts are exact. Times depend on this computer and on what else it is doing: compare runs, do not quote them.
- `gl`: Everything happens except the painting itself, so the times are those of the script alone.
- `g`: the pond's mirror is drawn now and then: compare a frame without it to one with it

## `tools/shots.mjs`

- `import`: Captures fixed viewpoints and can play the scene through. Needs `npm run dev -- --port 5199`; PORT=5201 uses another port.
- `import`: node tools/shots.mjs <outDir> <view,view|play> (LOW=1 for low detail)
- `portrait`: the rest are measured from the player; the last number is seconds spent walking first
- the garden: every crop at one stage (two of each, in tray order), then a player tending it
- `strip`: strips of moments, from the side above and from behind below: STRIP=walk,run,chop,... picks some; any move in moves.ts works, and idle0 to idle4
- `d`: Flatten onto black, exactly as the page shows it.
- `strips`: Ten moments of one movement, seen from two sides. Only the ground and the player are drawn, so the feet are clear.
- `if`: forty random outfits on one sheet, from the front and the back in turn
- `if`: clear the beds, then plant slow crops first so that all arrive at this stage together

## `vite.config.ts`

- `defineConfig`: One self-contained HTML file: easy to host, share, and keep as a playable version.
