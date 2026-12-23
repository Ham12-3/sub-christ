# The Tinsel Line

A photoreal Christmas endless runner in the browser, set on London's real railways. The look is the product: when speed of work and realism conflict, choose realism.

## Commands
Create these scripts in Phase 1 and keep them working.
- Dev server: `npm run dev`
- Typecheck: `npm run typecheck`
- Everything that must pass: `npm run verify` (typecheck, lint, tests, build, asset budget, licence check)
- Screenshots at every fixed camera point: `npm run shots`
- Performance report: `npm run perf`
- Download reference photos: `node tools/fetch-refs.mjs [landmark-id]`

## Decisions already made
- TypeScript, Vite, three.js with `WebGPURenderer` from `three/webgpu`, shaders in TSL. No React in the game loop.
- Pin the exact three.js version. The WebGPU API changes between releases, so read the docs for the pinned version instead of relying on memory.
- 1 unit = 1 metre. Y is up. World origin is Charing Cross station. Positions come from OpenStreetMap converted from WGS84, not from guessing.
- Hero places are true scale. The distance between them is compressed.
- Blender builds are scripted (`blender -b -P tools/blender/<name>.py`) so any asset can be rebuilt. The Blender MCP is for looking and trying things out.
- Time is the afternoon of 24 December. Sun position is calculated, not chosen by eye.

## How to check visual work
- Look at real photos in `refs/` before you model something, and again after.
- Judge from a rendered screenshot, never from the code. Open the image and look at it.
- Use the `realism-critic` subagent for scoring, because it has not seen how the work was made.

## Licence rules
- Every shipped texture, model, sound and font has an entry in `data/licences.json`. `npm run verify` fails without it.
- Reference photos may be looked at under any licence. Pixels that ship in the game must be CC0, public domain, CC BY, CC BY-SA, OGL, MIT (agreed by the owner on 22 December 2026 for the Microsoft Rocketbox people), or taken by the owner of this project.
- Do not extract, trace or measure from Google Maps, Google Earth, Street View or Photorealistic 3D Tiles. Their terms forbid it.
- No TfL roundel, Johnston font, Tube map or company logos. See `docs/REALISM_PIPELINE.md` for the replacement sign system.
- Characters, names and power-ups are original. Do not copy Subway Surfers characters, art or interface.

## Gotchas
- A headless browser may have no WebGPU. Take final screenshots in a headed Chrome, and use `?backend=webgl` for CI.
- A single-track tunnel is too narrow for three full lanes with trains. Read "Tunnel width" in `docs/GAME_SPEC.md` before you touch underground code.
