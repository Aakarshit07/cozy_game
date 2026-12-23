# Hearthwood

A cozy 3D browser game. A storm passed over the valley and its mist never left. Light the old Hearths, giant stone lanterns, to bring each region back to life.

## Run it

```
npm install
npm run dev
```

`npm run build` makes one self-contained file, `dist/index.html`.

In development, `?lit` starts with the region awake and `?time=0.72` sets the hour (0 is midnight, 0.5 is noon).

## How we work

1. One small scene at a time. Nothing new is added until the current scene feels good to play.
2. The look is judged in the running game.
3. Each approved version stays playable.

## Version 2: the first scene, in detail

The cottage and its yard set the look for everything that follows. Gather wood, carry it to the Hearth, light it, and watch the mist roll back. A full day lasts 20 minutes.

| Path | What it holds |
|---|---|
| `src/world` | Mist, land, sky, plants, cottage and Hearths |
| `src/game` | Player, controls, sound and particles |
| `src/main.ts` | The scene's story, camera and main loop |
| `src/world/cottage.ts`, `yard.ts`, `critters.ts` | The detailed home, garden and animals |
| `docs/screenshots` | How each version looked |
| `docs/PRODUCT.md` | What the game is, and what we will not build (draft) |
| `docs/DESIGN.md` | How it looks, and how to build any mesh (draft) |
| `docs/PLAN.md` | What we are doing now, next and later |
| `docs/LOG.md` | What has been done |
| `docs/LESSONS.md` | What went wrong, why, and what guards against it |
| `docs/ENGINES.md` | How systems are built |
| `docs/STORY.md` | The story, as decided so far |
| `docs/CODE_NOTES.md` | What the parts of the code do, since the code has no comments |
| `docs/CHARACTERS.md` | How the two characters should look |
| `docs/AGENTS.md` | What each agent does, and who is needed now |
