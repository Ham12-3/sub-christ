# Plan

Written at the end of Phase 0, 22 December 2026. No game code exists yet.

## What Phase 0 found that changes the build

1. **Stage 6 fits at true scale.** London Bridge platforms to Charing Cross is 2,847 m of real track. With the 500 m lead-in below, a run from a standing start takes about 3 minutes. Nothing in this stage needs compressing.
2. **Start 500 m east of London Bridge.** From the platforms the Shard is already behind the runner. From s = -500 it stands within 10 degrees of straight ahead for about 400 m and rises until it is overhead. This adds about 40 seconds and gives the stage its opening shot.
3. **On Hungerford Bridge the camera must turn.** The forward view shows 47 degrees to each side on a wide screen. On the bridge the London Eye is 92 to 141 degrees left, Elizabeth Tower 76 to 104 and the sun 65. Facing forward, the best view in the game is off screen.
4. **Shell Centre is not visible where the brief expected it.** Four Casson Square (105 m) now hides nearly all of it from Waterloo East, and it is behind the runner on the bridge. Phase 1 corrected the next part: at s = 2180 it is 140 m away but hidden by towers beside the track. It is clear only from s = 2210 to 2250 with the camera turned 65 degrees.
5. **Cannon Street's towers are a one second glimpse** near s = 120.

`s` is metres along the track from the London Bridge platform stop.

## The Hungerford Bridge camera

**Decided by the project owner on 22 December 2026: the camera turns.** Over about 2 s from s = 2156 (tested in Phase 1: a building fills the left before then), turn the camera 40 degrees left around the runner and lift it 4 m.

- At 40 degrees a wide screen covers from 87 degrees left to 7 degrees right. The track ahead stays just inside the right edge.
- In view during the turn: Shell Centre until about s = 2175, the London Eye until about s = 2330, the sun throughout, Elizabeth Tower until about s = 2480.
- The runner is on a line of train roofs here, above the truss. Obstacles stop from s = 2092 to 2500 and the camera holds from s = 2196 to 2440, about 12 s at full speed, and only bells guide the player. Steering stays relative to the track.
- The camera turns back by s = 2492, so the arch at Charing Cross arrives straight ahead.
- An upright phone sees only 15 degrees each side, so one angle cannot hold both track and view. There, turn 65 degrees for the obstacle-free section and show the lanes with a line of bells.
- With reduced motion on, turn 20 degrees slowly.

LIDAR cannot show whether the truss and footbridge rods block this view. That is the first test in Phase 1.

## Your machine

| | Found | Effect |
|---|---|---|
| Computer | Apple M6, 12-core GPU, 16 GB, macOS 27.2.1, one 1080p 60 Hz screen | Suits the High setting. 16 GB is shared with Blender, so close it for performance runs |
| Node, npm, Git | 26.15.0, 11.21.3, 2.54.0 | Ready |
| Blender | 5.3.1 | Ready, run from scripts |
| Blender MCP | Not connected | Not needed. Scripts plus test renders do the same job |
| Chrome | Installed | WebGPU itself not tested yet |
| Python tools | `uv` works. GDAL is missing | `uv run` fetches what the map scripts need |
| Texture tools (`toktx`, `ktx`, `gltf-transform`, `gltfpack`) | Missing | Needed in Phase 2. `gltf-transform` installs with npm. KTX-Software needs your approval to install |
| Intel laptop for the Medium setting | Not this machine | Medium stays unproven until you run the test there |
| Midnight Line code | No path given and none found in the usual folders | The core is written fresh. Send the path if you want it reviewed |

## Architecture

- **TypeScript, Vite, three.js, no React in the loop.** Pin `three` at exactly 0.188.0.
- **Why r188 although it is one day old:** it rewrites `compileAsync()`, which this game needs for stage changes without stutter. The first job in Phase 1 is a smoke test of every feature below in both backends. If it fails, pin 0.187.0.
- **Simulation is separate from drawing.** The core knows only lane, distance `s`, height and time. It runs at a fixed 120 steps a second with no three.js in it, so 1,000 seeded runs can be tested in Node.
- **Everything is placed by distance.** A smoothed centreline built from the OSM track carries `s`, lane offset and height. The raw route crosses points and wobbles, so it is fitted with a smooth curve and kept within 2 m of the real tracks.
- **World chunks of 150 m.** Each chunk lists its meshes, lights and obstacles. Load two ahead, drop one behind. Far landmarks live in a separate always-loaded layer.
- **Floating origin.** World positions stay true to Charing Cross. The renderer shifts the scene to the player to avoid jitter.

```text
src/core/     lanes, jumping, collision, spawning, scoring, seeded random
src/world/    centreline, chunks, streaming, stage data
src/render/   renderer, sun and sky, materials, water, post effects
src/camera/   chase camera, landmark moves, named shots
src/ui/       interface, menus, safety message
tools/geo/    OSM and LIDAR to JSON
tools/blender/ one script per asset
tools/facade/ straighten, even out and split facade photos
```

### Rendering in r188

Names and paths below were read from the 0.188.0 package itself.

| Need | Use |
|---|---|
| Renderer | `WebGPURenderer` from `three/webgpu`, `await renderer.init()`, then `render()`. `forceWebGL: true` for `?backend=webgl` |
| Post effects | `RenderPipeline` (the old `PostProcessing`) |
| Sun shadows | `three/addons/csm/CSMShadowNode.js` with `PCFShadowMap`. `PCFSoftShadowMap` is gone |
| Many small lights | `three/addons/lighting/ClusteredLighting.js`, up to 1,024 lights by default |
| Anti-aliasing | `three/addons/tsl/display/TRAANode.js`, or `TAAUNode.js` to upscale on Medium |
| Occlusion, reflections, bloom, motion blur | `GTAONode.js`, `SSRNode.js`, `BloomNode.js`, `MotionBlur.js` in the same folder |
| Sky, water | `SkyMesh.js`; `WaterMesh.js` as a starting point only. The Thames gets its own material |
| Textures | `KTX2Loader` with `detectSupport()` after `init()` |

Two r188 changes affect the look: ambient and hemisphere lights now add shine to standard materials, and ambient occlusion is weaker. Tune against photos, not old tutorials.

## Phase 2 assets

"Data" means built by script from OSM, LIDAR and published sizes.

| Asset | Method |
|---|---|
| Route, viaducts, ground levels | Data |
| Rails, sleepers, third rail, fixings | Modelled to real sizes, instanced |
| Ballast | Scattered real stones near the camera, CC0 texture beyond 15 m |
| Stock brick, granite, concrete, paving | CC0 texture sets, with colour matched to the reference photos |
| Signals, cable troughs, cabinets, gantries, fences | Modelled from photos |
| The Shard | Data for shape, own glass material, modelled broken tip |
| London Bridge canopies and platforms | Modelled from photos, spacing from data |
| Southwark Cathedral | Data plus modelled tower, stone from photos |
| Cannon Street towers and bridge | OSM parts (already detailed), brick bay from photo 116245155 |
| St Paul's | Modelled, medium detail |
| Waterloo East | Modelled, close to the player, so high detail |
| Shell Centre | Data plus one modelled bay repeated 7 by 22. Counts are in its notes |
| London Eye | Built by script: rim, 32 capsules, spokes, legs |
| County Hall, 80 Strand | Data plus repeated bay, facade from photo |
| Hungerford truss and footbridges | Built by script from panel spacing. Highest detail, it passes within metres |
| Parliament and Elizabeth Tower | Repeated river-front bay, two modelled towers |
| Charing Cross arch | Modelled from 16316041 and 7806291 |
| Trafalgar Square, tree | Modelled. The tree is built from branches with strings of lights |
| Background city, 1.5 km each side | Data: about 10,950 OSM outlines and parts with LIDAR heights, a few facade types, lit rooms faked in the material |
| Trains | One Networker type first, from photos, with our own colours and operator name |
| Thames | Own material: brown-green, choppy, stretched reflections |
| People | Rigged characters, three detail levels. Source not chosen: the licence must allow web delivery, where players can download the files |
| Market cabins, food stalls, luggage | CC0 models, or generated props cleaned up |
| Birds, steam, breath, light snow | Particles and small instanced meshes |

## Budget for Stage 6

Starting targets, not measurements.

| Milliseconds per frame, High, 1080p | |
|---|---|
| Shadows (3 cascades, far one refreshed every 4th frame) | 2.5 |
| Main scene | 6.0 |
| Water and reflections | 1.5 |
| Occlusion, anti-aliasing, bloom, motion blur | 3.0 |
| Spare | 3.6 |
| **Total at 60 fps** | **16.6** |

CPU: 4 ms, of which the game core gets 0.5 ms.

| Texture memory, High | MB |
|---|---|
| Track and platforms | 250 |
| Hero landmarks | 400 |
| City background | 150 |
| Trains and people | 200 |
| Shadows, environment and post effects | 200 |
| **Total** | **1,200** |

Triangles 3 million, draw calls 500, first download 25 MB, as in `REALISM_PIPELINE.md`. The first download is the tightest: it holds only the first 600 m, the Shard and simple far shapes.

## The three biggest risks

**1. The bridge moment does not work.** The view may be blocked by the truss, or feel unfair to play with the camera turned.
Test: first week of Phase 1, in grey boxes with the truss at true size. Take `hungerford-west` at s = 2200, 2300, 2400 and 2480, on wide and upright screens. Play it ten times. Pass: Elizabeth Tower and the Eye are each clear for 3 seconds or more, and no crash is caused by the camera.

**2. It looks like computer graphics however much detail we add.** Low sun, wet ground and brick are hard to do in a browser.
Test: before any landmark, take 60 m of track, one brick wall and one platform to final quality and compare with 116016637 and 143571292. Pass: `realism-critic` gives Light, Materials and Ground 4 or more. If not, fix it there, where it is cheap.

**3. WebGPU cost and stutter.** Shadows, occlusion, anti-aliasing and hundreds of lights together may pass 16.6 ms, and new materials can freeze a frame.
Test: a stress scene in Phase 1 with 3 million triangles, 500 draws, 300 lights and every effect on, in both backends. Log the longest frame while a new chunk arrives. Pass: under 12 ms on this Mac and no frame over 100 ms. Medium needs your Intel laptop.

## Reference photos

Contact sheets: `refs/contact-sheet-stage6-a.jpg` (The Shard to Shell Centre) and `refs/contact-sheet-stage6-b.jpg` (London Eye to the market). Every Stage 6 landmark has at least 8 useful photos except the South Bank market. Gaps that remain:

| Gap | Effect |
|---|---|
| No dusk photo of Waterloo East, 80 Strand, or Southwark Cathedral in winter | Light is judged from neighbours |
| Waterloo East looking west: nothing newer than 2016 found | Four Casson Square's effect comes from LIDAR only |
| South Bank market: 8 photos, but only 4 or 5 show that market, none from 2026 | Weakest reference in the set |
| Hungerford Bridge paint after the 2025 work | Colour may be out of date |

### Other stages

Photos were collected for stages 1 to 5 and obvious mismatches removed. Nothing there has notes yet. Commons search kept failing, so these places are below 8 photos (count in brackets) and need another pass before their phase starts:

| Stage | Still short |
|---|---|
| 1 | gravesend (6), slade-green-depot (1), abbey-wood (6) |
| 2 | plumstead-portal (3) |
| 3 | one-canada-square (6), west-india-quay (0) |
| 4 | district-tunnel (6), westminster-station (5), s7-stock (6), jubilee-canary-wharf (6) |
| 5 | victoria-station (6), little-ben (0), westminster-cathedral (5), grosvenor-bridge (0), battersea-power-station (4) |

## Phase 1 order of work

1. Smoke test r188 in both backends, then the stress scene.
2. Smooth centreline and grey city from the data.
3. Game core with tests, then the fairness test.
4. Chase camera, bridge camera, named shots.
5. Obstacles, trains you can run on, difficulty, restart.
6. Sightline screenshots for all eight camera points.

## Phase 1 results (22 December 2026)

| Test | Result |
|---|---|
| Risk 1, bridge view | Passed by measurement. London Eye clear for about 150 m and Elizabeth Tower for about 220 m, so 7 s and 10 s, on wide and upright screens. No obstacles while turned. A person has not yet judged how it feels |
| Risk 3, cost and stutter | r188 stays pinned. Stress scene: about 11 ms of GPU time in WebGPU. WebGL 2 with every effect on is unusable (about 50 ms a frame), so it needs fewer effects |
| Grey stage, full run | 60 fps, no frame over 25 ms, on the Apple M6 at 1920 x 1080 in WebGPU. WebGL 2 also 60 fps with one 34 ms frame |
| Medium on an Intel laptop | Not tested. Needs that machine |

Rules learned:
- **Warm every material during loading**, then wait for the graphics card to finish. New materials otherwise freeze a frame for up to 370 ms.
- No floating origin for Stage 6. Nothing is more than 3 km from Charing Cross and each city block has its own local origin.
- The sun uses its true direction but is held 4 degrees up in the grey build so shapes stay readable. Phase 2 replaces this.
- River level is set at 2.9 m, an estimate for a spring tide on 24 December. Check it against a tide table.

Left for later: sleigh ride, sound, choosing a character. The cracker shield works by itself instead of on a key press.

## Owner feedback for Phase 2 (22 December 2026)

The owner's words, in short: nothing looks real yet and everything must. Each item below has to pass before Phase 2 is finished.

| What looked fake | What replaces it |
|---|---|
| Runner is not a real human, running and jumping look wrong | Realistic rigged person with recorded running. Jump, landing, slide and stumble animated on the same body, with a run-up and weight on landing |
| Trains | Networker modelled from photos: doors, lit seats and passengers, dirt, reflections |
| Barriers and other obstacles | Real railway objects modelled from photos |
| Rails and track | Polished rail tops, rusty sides, fixings, real stones, worn sleepers |
| The ramp up to the roofs | A believable object, such as a loading ramp or a parked flat wagon |
| River | Brown-green, moving, with stretched reflections |
| Buildings, brick, walls | Real brick and stone surfaces, windows with depth, lit rooms |
| The Shard and other glass towers | Separate glass panes reflecting sky and neighbours, floors behind them |

### Sources found for the runner and people

Microsoft Rocketbox: 115 realistic rigged people and recorded run cycles (`m_run_fast_01`, `f_run_fast_01`, run start, run stop). MIT licence, which allows use in a web game. It has no jump clip. MIT is not on the licence list in `CLAUDE.md`, so the owner has to agree first.

## Phase 2 results (23 December 2026)

Stage 6 is modelled, lit and dressed from London Bridge to Trafalgar Square. **It does not pass the realism scorecard yet**: every line has to be 4 and three are 3: Materials, Life and Clean image.

| Line | Round 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Recognition | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Proportion | 3 | 3 | 3 | 3 | 3 | 4 | 4 | 3 | 4 |
| Light | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Materials | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Ground | 3 | 3 | 3 | 3 | 4 | 4 | 4 | 3 | 4 |
| Depth | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Life | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Wear | 3 | 3 | 4 | 3 | 3 | 3 | 4 | 3 | 4 |
| Christmas | 2 | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Clean image | 2 | 2 | 3 | 2 | 3 | 3 | 3 | 3 | 3 |

Each round was scored by a fresh `realism-critic`, and reviewers differ by about a point: round 8 was stricter than 7 on nearly the same pictures. Render and photo pairs are in `shots/compare/<place>/`; the last set is `round15.jpg`.

### Speed (Apple M6, Chrome, WebGPU, 1920 x 1080, whole run)

| | High | Medium |
|---|---|---|
| Average | 60.0 fps | 60.0 fps |
| 1 percent low | 53.1 fps | 53.3 fps |
| Worst frame | 33.3 ms (one, at s = -139) | 19.0 ms |
| Frames over 25 ms | 1 | 0 |
| First load | 6.4 s | 5.7 s |
| Download | 21.48 MB of 25 | 15.19 MB of 18 |

Low downloads 11.97 MB of 12. Over budget: the heaviest view draws 1,338 objects and 9.4 million triangles, against targets of 500 and 3 million. This Mac copes; the Intel laptop and phones are not tested.

### Still looks fake, biggest first
1. People close to the camera are simple models with stiff poses. The owner decided on 23 December 2026 not to download more people.
2. Waterloo East: brick too coarse and red, windows like flat light boxes, canopy edge like speckled concrete.
3. (Fixed on 23 December 2026, see the end of this file.) Trafalgar Square was one flat floor.
4. A blank overhanging slab and empty paving beside Waterloo Road (s = 1900).
5. Southwark Cathedral's east end is simplified: three stepped lancets, a traceried round window and flint walls are missing.
6. Lamp reflections on wet streets are soft patches instead of broken streaks.
7. Neighbouring track beds are flat texture, with no loose stone.
8. Small errors: platform coping past its wall at Charing Cross, dotted twigs, pieces crossing in the concourse (s = 2846), a broken kerb (s = 2990).
9. The theatre beside Charing Cross is a plain box, and the covered stairs to the platforms are missing.
10. The City towers are missing: they lie east of the downloaded map. Cannon Street's towers are hidden by buildings from every viewpoint tried.
11. Eleanor Cross stands about 10 m from its true spot, because the running line passes through it.

## Phase 3 results (23 December 2026)

The Elizabeth line (Abbey Wood, the Plumstead ramp, the tunnel, Woolwich) and the District line (Cannon Street, Mansion House, Blackfriars, Temple) are playable from the start screen, or with `?stage=2` and `?stage=4`. **Neither passes the realism scorecard yet.** Every line has to be 4.

| Line | Elizabeth, rounds 1 to 5 | District, rounds 1 to 5 |
|---|---|---|
| Recognition | 3 3 3 3 3 | 3 3 3 3 4 |
| Proportion | 2 3 3 3 3 | 3 3 3 3 3 |
| Light | 3 3 3 4 4 | 2 3 3 3 3 |
| Materials | 2 3 3 3 3 | 2 3 2 2 3 |
| Ground | 3 3 3 3 3 | 2 3 3 3 3 |
| Depth | 3 3 3 3 3 | 3 3 3 3 4 |
| Life | 2 2 2 2 3 | 3 3 3 3 3 |
| Wear | 2 3 3 2 3 | 2 3 2 2 3 |
| Christmas | 2 2 3 3 3 | 2 3 3 3 3 |
| Clean image | 2 3 2 3 3 | 3 2 3 3 2 |

Round 5's reviewer said a player could not confuse the two lines. After round 5, the shopping bags were given handles and the tan disc in the last District tunnel was made dark. Those two changes have not been scored.

Evidence: `shots/abbey-wood-to-tunnel.mp4`, `shots/compare/<place>/round5.jpg`, `shots/stage2/`, `shots/stage4/`, `shots/verify-output.txt`.

### Speed (Apple M6, Chrome, WebGPU, 1920 x 1080, whole run)

| | Elizabeth High | Medium | District High | Medium | Surface High | Medium |
|---|---|---|---|---|---|---|
| Average fps | 60.0 | 60.0 | 60.0 | 60.0 | 60.0 | 60.0 |
| 1 percent low | 52.9 | 53.3 | 53.4 | 53.3 | 52.4 | 53.4 |
| Frames over 25 ms | 1 | 0 | 0 | 0 | 3 | 0 |

### Sun shadows were missing everywhere until now
The shadow camera stopped at 500 m but the light stood 600 m back, so no sun shadow was ever drawn, in Phase 2 either. Fixed in `src/render/scene.ts`. To hold 60 fps, shadows reach 260 m on High and 180 m on the other settings, and the two far shadow layers refresh on alternate frames. All Stage 6 pictures were retaken. Stage 6 has not been scored again since.

### Not built
Whitechapel, Canary Wharf, Custom House, Embankment, Westminster, St James's Park, Victoria and the Jubilee branch. The three lines do not yet join into one journey.

### Different from the real place
- Abbey Wood now has two island platforms, four tracks and the flats, but three tracks run between the platforms where the real station has two, and two covered footbridges stand in for the curved station building.
- The Elizabeth tunnel is shortened. No photo of the finished tunnel or ramp was found.
- The District line's open cuttings are invented, and so is its depth. Mansion House and Temple have no photos to check against.
- Cannon Street's curve looks weaker than in the photos. It follows the map.
- The Elizabeth line train has its own cab. The other two lines share one body shape with different paint.

### Still looks fake, biggest first
1. People have stiff poses, and some hold out an empty hand.
2. Sheds beside the Plumstead ramp are blank boxes.
3. Woolwich's screen doors look flat grey instead of dark mirrored glass.
4. District platform floors are duller than the wet shine in the photos.
5. Bare trees and bushes at Abbey Wood look like dark blobs.
6. Tunnel wall marks and concrete stains repeat.
7. Christmas dressing is the same at each District station.

## Filling the gaps (23 December 2026, later)

Asked for by the owner: fix the biggest faults left, and make oncoming trains something to dodge. **No line passes the scorecard yet.**

- **Oncoming trains** now also come down the runner's own lane, with bright lamps, a horn and rising rumble. Trains per run, before and after (aimed at the runner in brackets): London Bridge 7.3 (2.0) to 10.9 (6.4), Elizabeth 2.7 (0.6) to 4.0 (1.8), District 5.7 (1.1) to 6.6 (3.7). A test proves a clear lane is always left. `node tools/charge.mjs` takes pictures of one arriving.
- **Old bug fixed:** obstacles could be placed in the path of a coming train after a roof section.
- **Abbey Wood** rebuilt from photo 118550521 (`src/world/abbey.ts`).
- **Elizabeth line train** has its own raked white nose (`tools/blender/train.py -- --cross`).
- **Ramp slab** has uneven pours, repairs, cracks, rust, rain puddles and clutter.
- **People** shift their weight, turn their heads, and have folds in their clothes.

| Line | Elizabeth, round 9 | District, round 9 | London Bridge, round 22 |
|---|---|---|---|
| Recognition | 4 | 4 | 4 |
| Proportion | 3 | 3 | 3 |
| Light | 4 | 3 | 4 |
| Materials | 3 | 3 | 3 |
| Ground | 3 | 3 | 3 |
| Depth | 3 | 3 | 3 |
| Life | 3 | 3 | 3 |
| Wear | 3 | 3 | 3 |
| Christmas | 3 | 4 | 3 |
| Clean image | 3 | 3 | 2 |

London Bridge lost a point for clean image because the picture tool had removed the train under the runner on the bridge. That was a fault in the still pictures, not in play. It is fixed and the pictures retaken, but not scored again. The darker coats, warmer cutting brick, browner Plumstead roofs and clearer District floors also came after the round 9 scores.

Speed: all three lines average 60 fps on High and Medium. On High, London Bridge drops 10 to 17 frames near s = -200, where script time is about 10 ms a frame. The version saved before this round does the same in the same test.

### Still looks fake, biggest first
1. People up close: simple faces, and groups that stand apart.
2. (Fixed on 23 December 2026, see the end of this file.) Trafalgar Square was one flat floor.
3. The City towers are missing from the bridge view. They lie outside the downloaded map.
4. Plumstead's houses are plain boxes with repeated windows, and office glass has little behind it.
5. Woolwich's floor highlights are separate blobs, and its screen doors are murky.
6. District platform floors lack the wet shine of the photos, and the cuttings look pale from inside the tunnel.
7. The Elizabeth tunnel lining is too clean, and has no side walkway.
8. Waterloo East has three tracks between its platforms. The real station has two.

## Trafalgar Square and the first live version (23 December 2026)
- The square has its real levels from the Environment Agency heights: the sunken square, the terrace, the central steps with people sitting on them, sloping side walls, corner steps with handrails, and balustrades. The run ends at the head of the north-east corner steps.
- The paving has uneven slabs, stains and puddles. The crowd stands in groups, with carol singers near the tree.
- Different from the real place: the opening beside the north-east steps and the chestnut barrow are invented, and the statue of George IV is left out because it would hide the tree.
- The fountain is still a solid plume. The square has not been scored since the change: the owner chose on 23 December 2026 to leave the realism scoring aside and put a live version up first.
- The city data files are gzipped in `public/data`, because hosts often do not compress `.bin`. Reference photos and test pictures are left out of Git.

## Faster loading and Christmas menus (23 December 2026)
- A first visit spent about 32 seconds compiling 333 shaders one after another. `src/render/prepare.ts` now asks for all of them at once in the background. On the owner's Mac with nothing stored: London Bridge 34 s to about 12 s, Elizabeth line about 7 s, District line about 6 s, plus the download.
- `node tools/load-time.mjs [url] [query] [mbit]` measures a true first visit: it makes every shader unique, so nothing is already stored.
- The menus have a fir garland, baubles, fairy lights and a candy-striped progress bar. The garland is drawn by `node tools/garland.mjs`. Only opacity and position are animated, so the lights keep moving while the game is busy. They are hidden during play and still for people who ask for less motion.
- Live at https://tinsel-line.vercel.app, deployed from `master`.
