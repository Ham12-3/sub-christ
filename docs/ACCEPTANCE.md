# What "done" means

Every item needs evidence: a command and its output, a screenshot, or a recording.

## Debug controls to build in Phase 1

Fixed views are what make before and after comparison possible.

| URL parameter | Effect |
|---|---|
| `?stage=6` | Start at a stage |
| `&t=42` | Jump to 42 seconds into the stage |
| `&seed=7` | Same obstacles every time |
| `&shot=hungerford-west` | Go to a named camera point, freeze, hide the interface |
| `&clock=15:45` | Force the time of day |
| `&quality=high` | Force a quality level |
| `&backend=webgl` | Force the WebGL 2 fallback |
| `&god=1` | Cannot crash |
| `&stats=1` | Frame time, draw calls, triangles, memory |

When a shot is ready to capture, set `window.__SHOT_READY__ = true`.

## `npm run verify`

Exits 0 only when all of these pass:

1. Typecheck and lint.
2. Unit tests: lane logic, collision, input buffering, scoring, seeded generator.
3. Fairness test: 1,000 seeded runs, each with a survivable path at every moment.
4. Position test: every hero landmark within 5 m of its OpenStreetMap position after conversion, and within 2 percent of its published height.
5. Production build.
6. Asset budget: download sizes within the table in `REALISM_PIPELINE.md`.
7. Licence check: every file in the shipped assets folder has an entry in `data/licences.json` with source, author, licence and link.

## Realism scorecard

Scored by the `realism-critic` subagent from screenshots next to reference photos. 1 is clearly fake, 3 is a good indie game, 5 could be mistaken for a photo at a glance. **Pass is 4 or higher on every line.**

| Line | Question |
|---|---|
| Recognition | Can you name the place with no signs or captions? |
| Proportion | Do heights, widths and window counts match the photo? |
| Light | Does it look like late afternoon in late December in London? |
| Materials | Can you tell brick, stone, glass and metal apart by how they take light? |
| Ground | Do track, ballast and platforms hold up close to the camera? |
| Depth | Is there a believable near, middle and far, with no empty horizon? |
| Life | People, trains, birds, steam, lit rooms, movement? |
| Wear | Dirt, damp, repairs, small variation? |
| Christmas | Does it look like real London at Christmas? |
| Clean image | No shimmer, popping, repeats, floating or clipping? |

A 5 should be rare. If everything scores 5, the scoring is wrong.

## Performance

- `npm run perf` plays each stage automatically and reports average, 1 percent low and worst frame.
- High: 60 fps average and 50 fps for the 1 percent low, on the owner's best machine.
- Medium: 60 fps average and never below 40, on an Intel Iris Xe laptop.
- No frame longer than 100 ms at a stage change.
- Memory flat over a 15 minute run.
- Report the machine and browser with every number. Never report a number that was not measured.

## Play

- A new player understands the controls in 10 seconds without reading.
- Input is answered on the next frame.
- Restart after a crash takes under 1 second.
- Surface to tunnel and back happens with no loading screen or freeze.
- Works in current Chrome, Edge, Safari and Firefox, and on a phone held upright.

## Every stage

- All of its camera points in `LOCATIONS.md` have a saved screenshot, with the landmark visible on the correct side.
- At least 3 comparison rounds are saved for each hero landmark.
- The scorecard passes.

## Before release

- Railway safety message on the first screen.
- No flashing above 3 times per second.
- Obstacles can be told apart without colour.
- Reduced motion setting works.
- Credits page is complete and made from the licence records.
- No roundel, Johnston font, Tube map or company logos in the build.
- The owner has said yes to the deployment.
