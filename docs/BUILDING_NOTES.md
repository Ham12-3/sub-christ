# Notes for modelling Stage 6 places in code

Read `CLAUDE.md` first. This file is what has been learned while building.

- World: metres, x east, z south, y is Ordnance Datum height. `track.at(s, right, up)` gives a point beside the track; `s` is metres along it. Heading 0 is north, clockwise, and `rotation.y = -heading`.
- Shapes: `src/world/shapes.ts` has `box`, `bar`, `tint`, `merge`. `bar(p, r, thick, color, wide)` is a box of `wide` by length by `thick`; for bars in the x-y plane `thick` is the depth in z. Diagonal bars on plan twist: use the `wall()` helper in `square.ts`.
- Colours in `tint` go through `clad(geometry, STYLE.x)` before the shared `building` material can draw them. That material needs the attributes `look`, `wall` and `normal`. `wall` of all zeros means no windows. To get windows with rooms and lights behind them, fill `wall` as `[metres along wall, wall length, metres above ground + 10, wall height] / (65535 / 50)`, as `archGlass` in `landmarks2.ts` does. Styles 0 to 15 are listed in `tools/geo/build_stage6.py` (STOCK, RED, PORTLAND, RENDER, GLASS, FLAT, SLATE, STONE, BLIND, BALLAST, PAVING, METAL, EARTH, GRANITE, LAMP, WHITE).
- Buildings come from map outlines. To replace one by hand, put its OpenStreetMap id in `data/skip/<your file>.json` as `{"12345": "what it is"}`, then run `npm run data` (about a minute). Outlines and ids are in `data/osm/*.json`; `python tools/geo/build_stage6.py` shows how to convert them. Heights come from LIDAR in `data/lidar`.
- Merge everything that shares a material into one mesh per place. Group far-apart things separately so they can be skipped. Small, thin or indoor things: `layers.set(MAIN_ONLY)`; not needed in the river mirror: `layers.set(NO_MIRROR)` (`src/render/layers.ts`).
- Lights: use emissive materials and painted-on glow. No new real lights. Brightness follows `lamps.value`, 0 by day to 1 at dusk.
- Night glow and lamps are warm (about 0xffb066). Signs use our own system: no TfL roundel, Johnston, company names or logos.
- Look: `SHOTS_OUT=<folder> node tools/shots.mjs <id>` renders a named camera point (`src/camera/shots.ts`). Then open the picture. `node tools/console.mjs "shot=<id>"` prints browser errors. `node tools/cost.mjs <id>` prints triangles and draws.
