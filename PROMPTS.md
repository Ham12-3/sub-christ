# Prompts to paste into Claude Code

Working title: **The Tinsel Line** (change it to anything you like).

Paste one prompt per phase, in order. Look at the result after each phase before you move on.

Between phases, type `/clear` so the next phase starts fresh. Everything Claude needs to carry over is saved in files.

Before you start: `/model opus`, then `/effort high`. Use `/effort xhigh` for Phase 2, which decides how real the game looks.

---

## Phase 0: Research and plan

```text
I want you to build a Christmas endless runner that plays in the browser: three lanes, swipe or arrow keys, in the style of the endless runner genre, set on the real railways of London on the afternoon of Christmas Eve. The whole point of this game is that it looks real. A Londoner should be able to look at a screenshot and name the exact spot.

Read these first, in full:
@CLAUDE.md
@docs/GAME_SPEC.md
@docs/LOCATIONS.md
@docs/REALISM_PIPELINE.md
@docs/ACCEPTANCE.md
@data/landmarks.json

What the finished game contains:
- Southeastern trains in the open air, from Gravesend through Kent and south east London into London Bridge, Cannon Street and Charing Cross.
- The Elizabeth line: fast, on the surface at Abbey Wood, then down through the Plumstead tunnel entrance.
- The DLR: elevated track through Canary Wharf, then down into the tunnel to Bank.
- The Underground: the District line from Monument through Cannon Street and Westminster to Victoria, and the Jubilee line as a branch.
- The player moves between these during a run, with no loading screen, including from daylight into tunnels and back out.
- Landmarks at true size and true position: The Shard, Southwark Cathedral, St Paul's, Cannon Street station towers, Shell Centre, the London Eye, the Houses of Parliament and Elizabeth Tower, Hungerford Bridge, Charing Cross, Trafalgar Square with its tree, Victoria station, Westminster Cathedral, Battersea Power Station and Canary Wharf.
- Christmas everywhere it would really be: lights, trees, markets, wreaths, shop windows, people in winter coats, frost and light snow.

Be ambitious about the look. Be strict about the order of work: one short stretch at full quality first, then the rest of the map to that same standard.

In this phase, do research and planning only. Do not write game code yet.

1. Check my machine: OS, GPU, Node version, whether Blender is installed and which version, and whether a Blender MCP server is connected. Tell me plainly what is missing and what you will do without it.
2. If I have given you the path to my earlier runner game (Midnight Line, London Bridge to Waterloo), read its code. Tell me what is worth reusing for lanes, input, collision, spawning and scoring, and what must be rebuilt because it would hold back the realism.
3. Collect real photographs. Some are already in refs/ for the Phase 2 stretch. Run `node tools/fetch-refs.mjs` to download openly licensed photos for every landmark in data/landmarks.json, with their licences recorded. Open the images and actually look at them. Delete the ones that are wrong, blurry, out of date or blocked by scaffolding. Search for more until every landmark in the Phase 2 stretch has at least 8 useful photos from different angles, including at least one from track level or river level, and one at dusk.
4. For each landmark in the Phase 2 stretch, write refs/<id>/NOTES.md from what you see in the photos: materials, colours as hex values sampled from the photos, window rhythm (count the bays and floors), roofline, what is lit at dusk, and the three details that make it recognisable.
5. Get the real geometry: OpenStreetMap building footprints, building parts and railway lines, and Environment Agency 1m LIDAR heights. Record sources, dates and licences in data/SOURCES.md.
6. Check the facts in docs/LOCATIONS.md against what you find. Where I am wrong, correct the file and tell me what you changed.
7. Check the current three.js release and its WebGPU docs before you decide on rendering. Do not rely on memory for the API.
8. Write PLAN.md: the architecture, the asset list for Phase 2 with a method for each asset (modelled from data, facade from photo, library asset, generated prop), the frame and memory budget, the riskiest three things and how you will test each one early.

Then stop and show me: the plan, a contact sheet of the reference photos for the Phase 2 stretch, and any question where my answer would change what you build.
```

---

## Phase 1: A playable grey version

```text
Read @PLAN.md, @docs/GAME_SPEC.md and @docs/ACCEPTANCE.md.

Build the game core with plain untextured shapes, on the London Bridge to Charing Cross stretch only. The shapes must already be the right size and in the right place, built from the OpenStreetMap and LIDAR data.

Include: three lanes, jump, slide, lane change, touch and keyboard, chase camera, trains you can run on top of, obstacles, collectables, the difficulty curve, crash and restart, score, pause, and the debug URL parameters in docs/ACCEPTANCE.md that let you jump to any point and take the same screenshot every time.

Get the feel right now, while everything is cheap to change: input answers within one frame, jumps are forgiving, and every obstacle pattern can be survived. Write a test that proves the last one by simulating 1,000 seeded runs.

Then check the sightlines. Take a screenshot at each camera point listed for Stage 6 in docs/LOCATIONS.md and confirm the landmark is in view, on the correct side, and not hidden by a train or a wall. Fix the track curve or the camera until it is.

Finish by running `npm run verify` and showing me the output, the sightline screenshots, and how to play it locally.
```

---

## Phase 2: Make one stretch look real

This is the phase that decides everything. Do not go past it until you are happy with the screenshots.

```text
Read @docs/REALISM_PIPELINE.md, @docs/LOCATIONS.md, @PLAN.md and every refs/*/NOTES.md for Stage 6.

Take the London Bridge to Charing Cross stretch from grey shapes to the final look. This stretch sets the standard for the whole game.

Work in this order, and take a screenshot after each step:
1. Light first. Real sun position for London on 24 December, sky, exposure, tone mapping, shadows, haze over the river. Get grey shapes looking like a real winter afternoon before you add any texture.
2. Track, ballast, sleepers, third rail, cables, signals, viaduct brick, platforms. The player looks at the ground more than anything else, so this gets the most detail per metre.
3. The hero landmarks, one at a time, using the photo to 3D method in docs/REALISM_PIPELINE.md.
4. Trains, inside and out, with lit interiors and passengers.
5. The Thames, with moving water and real reflections.
6. The background city, so there is never an empty horizon.
7. Christmas dressing, people, birds, breath in cold air, light snow, wet surfaces.
8. Camera behaviour and post effects, used lightly.

For each landmark, match the camera of one reference photo, render the same view, put the two side by side, and list the differences. Fix the biggest ones and repeat, at least three rounds per landmark. Save each round in shots/compare/<id>/.

Then have the realism-critic subagent score the stage from the screenshots and the reference photos. Fix what it finds until every line in the realism scorecard in docs/ACCEPTANCE.md is 4 or higher.

Do not lower the quality to reach the frame rate without telling me. If the two conflict, show me both versions and the numbers.

Finish with: the side by side pairs, the scorecard, the performance report on the High and Medium settings, and an honest list of what still looks fake.
```

If you want Claude to keep going on its own until the standard is met, set this after pasting the prompt above:

```text
/goal Every Stage 6 landmark has at least 3 saved comparison rounds in shots/compare, the realism-critic subagent's latest scorecard, printed in this conversation, shows every line at 4 or higher, and `npm run verify` has been run after the last code change and exits 0. Or stop after 40 turns and report what is left.
```

---

## Phase 3: Going underground

```text
Read @docs/GAME_SPEC.md (stages 2 and 4, and the section on tunnel width), @docs/LOCATIONS.md and @docs/REALISM_PIPELINE.md. Match the quality of the finished Stage 6.

Build the Elizabeth line stage and the District line stage, and the moments that join them to the surface.

The moment of going underground is one of the best parts of this game, so treat it as its own piece of work: the cutting walls rise, the sky narrows, the tunnel mouth arrives, the light drops, your eyes adjust over about a second, the sound closes in, and the tunnel lights start to pass. Coming back out does the reverse, with a brief bloom of daylight. No loading screen, no fade to black.

Collect reference photos for these stages the same way as Phase 0, and compare the same way as Phase 2.

Each system must be recognisable without reading a sign. The Elizabeth line is wide, pale, smooth and fast. The District line is Victorian brick, soot, cables, and double track. If someone could mix them up, they are not finished.

Finish with a recording of one continuous run from Abbey Wood in daylight into the tunnel, the comparison pairs, the scorecard and `npm run verify` output.
```

---

## Phase 4: The DLR and Canary Wharf

```text
Read @docs/GAME_SPEC.md (stage 3), @docs/LOCATIONS.md and @docs/REALISM_PIPELINE.md. Match the quality of the finished stages.

Build the DLR stage: Canary Wharf, West India Quay, Westferry, Limehouse, Shadwell, then down the ramp into the tunnel to Bank.

What makes it feel like the DLR: you are high up on narrow concrete track, between glass towers and over dock water, with tight bends and steep slopes. Height is the feeling to aim for. The glass towers must reflect the sky and each other, or they will look like plastic.

Same method: photos, notes, real geometry, comparison rounds, scorecard, verify.
```

---

## Phase 5: Kent, Victoria and the full route map

```text
Read @docs/GAME_SPEC.md in full, @docs/LOCATIONS.md and @docs/REALISM_PIPELINE.md. Match the quality of the finished stages.

1. Build Stage 1, Gravesend to Abbey Wood. It should feel different from central London: wide sky, river, chalk cuttings, back gardens with Christmas lights, small stations.
2. Build Stage 5, Victoria to London Bridge, with Battersea Power Station.
3. Build the two street moments: Westminster and Victoria.
4. Join everything into the route map in docs/GAME_SPEC.md so the player can change line at the real interchanges during a run.
5. Build the two modes: Grand Tour (all six stages in order) and Endless (the route keeps choosing new lines).

Prove that streaming works: play a 15 minute automated run across every line, log memory every 10 seconds, and show me that it stays flat and that no frame takes longer than 100 ms at a stage change.
```

---

## Phase 6: Polish and release

```text
Read @docs/ACCEPTANCE.md and @docs/GAME_SPEC.md.

Bring the game to release quality:
- Sound: trains by type, tunnel echo, wind on the bridges, a distant choir, station crowd, footsteps by surface. Only CC0 or properly licensed audio, recorded in CREDITS.md. Christmas music must be a recording we are allowed to use, not only a tune that is old enough.
- Menus, character choice, settings, a photo mode that hides the interface, local high scores.
- Reduced motion, colour-safe obstacle cues, remappable keys, a flashing lights check.
- The railway safety message on the first screen.
- CREDITS.md and an in-game credits page, generated from the licence records.
- A look at every item in docs/ACCEPTANCE.md, with evidence for each.

Then use a fresh subagent to review the whole project against docs/GAME_SPEC.md and docs/ACCEPTANCE.md. It should report missing requirements and real bugs, and skip style.

Fix what it finds. Prepare the Vercel deployment and show me the settings, but wait for my yes before you deploy.
```

---

## Short prompts for fixing things later

**When something looks fake**

```text
Look at shots/<file>.png next to refs/<id>/. Before you change anything, list the five differences that most give it away as computer graphics, biggest first. Say whether each is a light, material, geometry or scale problem. Fix the top two, take the same shot again, and show me both.
```

**When it is slow**

```text
Profile the scene at ?stage=6&t=42&quality=medium. Report CPU time, GPU time, draw calls, triangles and texture memory. Name the most expensive thing and fix only that. Show me before and after numbers and screenshots from the same camera.
```

**When I have my own photos**

```text
I have added my own photos to refs/<id>/mine/. Look at every one. Tell me which can become facade textures and which are only useful for reference, then rebuild the landmark from the best ones. My photos beat anything you found online.
```
