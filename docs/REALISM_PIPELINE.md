# How to make it look real

The target is the look of a modern console game, running in a browser. The test is whether a Londoner names the place from a screenshot.

Realism comes from four things, in this order: **light, scale, materials, detail**. Most fake-looking 3D fails on the first two, and people try to fix it with the last one.

## 1. Where the shapes come from

| Source | What to take | Licence |
|---|---|---|
| OpenStreetMap, through the Overpass API | Building footprints, `building:part`, heights, roof shapes, railway lines, bridges, platforms | ODbL, credit "OpenStreetMap contributors" |
| Environment Agency LIDAR Composite, DSM and DTM, 1 m | True heights of buildings, viaducts and ground | Open Government Licence |
| Reference photos | Proportions, window counts, detail | See section 2 |
| Published dimensions | Overall heights of landmarks | Facts, so free to use |

LIDAR comes as 5 km GeoTIFF tiles on the OS National Grid. Reproject carefully: a wrong datum shifts buildings by around 100 m. Check by placing the Shard and Elizabeth Tower and measuring the distance between them.

LIDAR at 1 m gives good masses and poor edges. Use it for height and OpenStreetMap for the outline.

**Do not use Google 3D Tiles, Google Earth or Street View as a source.** Google's Map Tiles policies ban extracting geometry, tracing, machine interpretation and offline use. Measuring from their imagery is banned too.

## 2. Where the photos come from

There are two different uses, and they have different rules.

**Looking at a photo to understand a building:** any photo on the web is fine. View it, write notes, do not ship it.

**Using the pixels of a photo as a texture in the game:** only these.

| Source | Good for | Licence |
|---|---|---|
| The project owner's own photos | Everything. The best source by far | Owned |
| Wikimedia Commons | Landmarks, trains, stations | Per file. Accept CC0, public domain, CC BY, CC BY-SA |
| Geograph Britain and Ireland | Ordinary streets, stations, bridges, Kent | CC BY-SA 2.0 |
| Mapillary | Street-level facades | CC BY-SA 4.0 for images. Needs a free API token. Read their commercial terms |
| Poly Haven, ambientCG | Brick, concrete, stone, metal, ballast, skies | CC0 |

`tools/fetch-refs.mjs` handles Wikimedia Commons: it searches, filters by licence, downloads and records the author and licence.

CC BY-SA asks for credit and for adapted images to carry the same licence. Keep altered CC BY-SA textures as separate files with their own entry in `data/licences.json`, and list them in the credits.

Avoid photos where a person's face is the subject. Blur faces and number plates in any photo that becomes a texture.

## 3. Turning photos into 3D

### Landmarks and important facades

1. **Choose the photo.** Straight on, overcast light, high resolution, nothing in front. Overcast matters because shadows baked into the photo will fight the game's sun.
2. **Straighten it.** Mark four corners of a flat wall and apply a perspective transform so the wall becomes a true rectangle. OpenCV `getPerspectiveTransform` and `warpPerspective` do this.
3. **Scale it.** Use the known height or the bay count so that one pixel equals a known number of millimetres.
4. **Remove the light.** Even out the brightness across the wall, take down highlights, lift shadows. What is left should be colour only.
5. **Find the repeat.** Most facades are one bay repeated. Cut out one clean bay and rebuild the wall from it, with small variations so it does not look stamped.
6. **Build the depth as real geometry.** Windows set back, sills, columns, cornices, mullions. Anything deeper than about 5 cm that the player passes closely is geometry, not a normal map.
7. **Make the other maps.** Roughness and normal from the cleaned photo, then correct by hand: glass is smooth, stone is rough, metal is metal.
8. **Give glass its own material.** Real reflections, and rooms behind it (section 5).
9. **Match the camera.** Pick a photo, solve its camera position and lens (fSpy, or by lining up known points), render from exactly there and compare side by side.
10. **Repeat** until the differences are small.

### Props, food stalls, luggage, benches, statues

Use a CC0 library model, or generate one from a photo with an image-to-3D tool if one is connected. Then clean it: reduce the triangles, fix the scale, rebuild the materials. Do not use image-to-3D for landmarks. It gets proportions wrong and invents detail.

### People

Rigged characters with real clothing materials and motion-captured walking. Check the licence allows use in a published game. Three detail levels: full mesh within 25 m, simple mesh to 80 m, animated cards beyond that.

### Gaussian splats

Optional, for places the player never reaches, such as a market seen from the bridge. three.js includes a basic `GaussianSplat` object for `WebGPURenderer`, and there are other libraries. Splats need the owner's own video of the place, they carry baked light, and they are heavy. Try one test before planning around them.

## 4. Light

The sun over central London on 24 December, worked out for 51.507 N, 0.12 W:

| Time (GMT) | Height above horizon | Compass direction |
|---|---|---|
| 14:15 | 9.4 degrees | 211 |
| 14:45 | 6.8 | 217 |
| 15:00 | 5.3 | 221 |
| 15:15 | 3.8 | 224 |
| 15:30 | 2.1 | 227 |
| 15:45 | 0.4 | 230 |
| **15:55** | **sunset** | **232** |
| 16:15 | -3.3 | 236 |

What this means:

- The sun is always very low. Shadows are long, from about 6 times the height of an object at 14:15 to far longer near sunset. Low sun rakes across brick and shows every bump, so good materials pay off.
- In the finale the train line crosses the river heading roughly north west. The sun is then about 65 degrees to the left, just to the right of Parliament and the London Eye (measured in Phase 0). From the South Bank end they are close to the sun and read as dark shapes against gold; by mid-river they are lit from the side. The light on the water is real, and it is the best shot in the game.
- Streets and stations are mostly in blue shade while the tops of towers still catch gold. That contrast is what a London winter afternoon looks like.
- By 15:30 building lights and Christmas lights compete well with the daylight. By 16:05 they win.

Setup:

- Physically based sky driven by the sun position, with thin high cloud. Blend to a dusk sky after sunset.
- One directional sun with cascaded shadows. Sky light from the environment map, updated as time moves.
- Physical light units and an exposure that adapts slowly. Tunnels and daylight differ by a factor of hundreds, so without this both will look wrong.
- AgX or Khronos Neutral tone mapping. Compare both against a photo and keep one.
- Light haze that thickens over the river and with distance.
- Many small lights: use clustered lighting, and bake the ones that never change.

## 5. Materials that matter most

1. **London stock brick.** Yellow and brown, sooty, uneven, patched, damp streaks below gutters. The most common material in the game.
2. **Ballast.** Real stones close to the camera, blending to a texture by about 15 m. Rust-brown near the rails, greyer further away.
3. **Rails.** Bright polished top, rusty sides. If the top does not shine in low sun, the whole track looks fake.
4. **Glass.** Towers reflect sky and neighbours. Each pane tilts by a tiny random amount so reflections break up. Behind it, use interior mapping to fake lit rooms with depth.
5. **Portland stone.** Shell Centre, much of Westminster. Pale, washed white where rain hits, black where it does not.
6. **Wet ground.** Puddles in the low spots and soft reflections of lights. It is winter and everything is slightly damp.
7. **Trains.** Painted metal with brake dust low down, streaked roofs, lit interiors, passengers inside.
8. **The Thames.** Brown-green, choppy, never blue and never flat. Reflections stretch vertically towards the viewer.

Rules for all of them: nothing is perfectly clean, straight, or one flat colour. Every edge has a small bevel that catches light. No visible texture repeat within 40 m. About 1,024 pixels per metre on things near the runner, 256 on nearby walls.

## 6. Rendering

- three.js `WebGPURenderer`, which falls back to WebGL 2 by itself. When this was written the newest release was r187 (30 October 2026). Phase 0 found r188 (21 December 2026). `PLAN.md` says which one is pinned.
- Names have changed over the last year: `PostProcessing` became `RenderPipeline`, `Clock` gave way to `Timer`, the `renderAsync` methods are deprecated, and `PCFSoftShadowMap` was removed for `WebGPURenderer`. Older tutorials will be wrong, so read the migration guide.
- Post effects, in order of value: temporal anti-aliasing, ambient occlusion, screen-space reflections on wet ground, light bloom, small motion blur, very slight grain. If a viewer notices an effect, it is too strong.
- Compress textures to KTX2 and meshes with Meshopt. Use instancing for sleepers, windows, lights, trees and people.
- Compile shaders during the menu and in quiet moments, so there is no stutter at a stage change.

### Budgets

| | High | Medium | Low |
|---|---|---|---|
| Example machine | Apple silicon Mac, recent graphics card | Intel Iris Xe laptop, 16 GB | Mid-range phone |
| Target | 60 fps at 1080p | 60 fps at 720p upscaled, never below 40 | 30 fps |
| Triangles in view | 3 million | 1.2 million | 400,000 |
| Draw calls | 500 | 300 | 150 |
| Texture memory | 1.2 GB | 500 MB | 200 MB |
| Download before first play | 25 MB | 18 MB | 12 MB |
| Each stage after that, streamed | 60 MB | 35 MB | 20 MB |

These are targets to test, not promises. If they turn out wrong, change them with evidence. On first launch, run a two second test and choose the setting automatically.

## 7. Signs and brands

TfL tells developers not to use the roundel, its trademarks, its New Johnston font without a licence, or its maps without a licence. Train companies and Shell own their logos too.

So the public version uses its own sign system that feels right without copying:

- Real place names, written in an openly licensed humanist sans-serif font (for example Cabin or Source Sans, after checking the licence).
- Our own line badge: a simple rounded bar in a line colour, with a small star. Not a circle with a bar across it.
- Trains have the right shape, proportions and general colours, with our own invented operator name.
- Buildings are modelled as they are. Leave company logos off. "Shell Centre" can appear as a place name in a caption.
- Never describe the game as official or approved.

If the owner later gets permission, real signs should be a texture swap. Keep all signs in one folder and one atlas.

This is practical guidance, not legal advice.

## 8. What makes 3D look fake

Check against this list before calling anything finished.

- Everything equally sharp, equally clean and equally lit.
- Shadows that are pure black or have no blue in them.
- Snow that covers everything evenly. Real light snow collects on ledges and melts on tracks.
- Every window lit, or every window the same colour.
- Lights that glow like neon because bloom is too strong.
- Buildings that meet the ground in a perfect line, with no dirt, kerb or shadow.
- Trees, people and trains that are copies facing the same way.
- An empty horizon.
- Wrong scale. Put a 1.75 m person and a train door next to everything.
