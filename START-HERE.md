# Start here

## What is in this folder

| File | What it is for |
|---|---|
| `PROMPTS.md` | The prompts you paste, one per phase |
| `CLAUDE.md` | Short rules Claude Code reads in every session |
| `docs/GAME_SPEC.md` | The game: controls, route map, six stages, Christmas, obstacles |
| `docs/LOCATIONS.md` | Every landmark, how it looks, and which side of the track it is on |
| `docs/REALISM_PIPELINE.md` | How to turn real photos into realistic 3D, plus light, materials and licences |
| `docs/ACCEPTANCE.md` | What counts as finished, with a realism scorecard |
| `data/landmarks.json` | Positions, heights and photo search terms |
| `tools/fetch-refs.mjs` | Downloads openly licensed photos so Claude Code can look at them |
| `refs/` | A starter set of real photos for the finale stage, with authors and licences in `manifest.json` |
| `.claude/` | A realism judge, and a check that stops Claude finishing with broken code |

`.claude` is a hidden folder. On a Mac press `Cmd + Shift + .` to see it.

## Set up

1. Use your Mac mini if it has an Apple chip. Test on your laptop as the Medium setting.
2. Install Node 22 or newer, Git, and Blender 5.1 or newer.
3. Unzip this folder, open a terminal inside it, and run:

   ```bash
   git init && git add -A && git commit -m "Project brief"
   claude
   ```

4. In Claude Code: `/model opus`, then `/effort high`.
5. Connect Blender. The official add-on is at blender.org/lab/mcp-server. The community one is quicker to add:

   ```bash
   claude mcp add blender uvx blender-mcp
   ```

   It also needs its add-on switched on inside Blender. If neither works, carry on. Claude Code can run Blender from scripts.
6. Give Claude Code a browser so it can see the game and search for photos. Start it with `claude --chrome`, with the Claude in Chrome extension installed.
7. If you still have the Midnight Line code, add this line to the end of the Phase 0 prompt:

   ```text
   My earlier runner game is at: <folder path>
   ```

8. Paste Phase 0 from `PROMPTS.md`.

## Four things that will decide how real it looks

**1. Your own photos.** You are in London, so this is your biggest advantage. Take them from public places on a cloudy day: straight-on shots of Shell Centre, the station fronts, brick viaducts, the South Bank market. Film out of the train window between London Bridge and Charing Cross. Put them in `refs/<landmark-id>/mine/`.

**2. Do not skip Phase 2.** It makes one short stretch look right before the rest is built. If you build the whole map first, you will have a large game that looks average, and fixing it means doing everything again.

**3. Judge with photos.** "Make it more realistic" gives Claude nothing to aim at. "The brick in this shot is too orange and too clean compared to this photo" does.

**4. Commit after every phase.** Then you can always go back.

## What to expect

This will not come out of one prompt. Phase 2 will need several rounds.

A browser game can look very good, but it will not be the same as a photo. The honest target is a modern console game that Londoners recognise instantly.

## Rules to know about

- **Google 3D maps are not allowed** as a source for models. Their terms ban extracting or tracing from them. The kit uses open map and laser height data.
- **TfL protects its logo and font.** The kit uses real place names with its own sign design. For the real thing you would need a licence from TfL.
- **Shell Centre is beside Waterloo,** across the river from Charing Cross. You see it from Hungerford Bridge, so it is in the finale.

## Where the facts came from

- Shell Centre: en.wikipedia.org/wiki/Shell_Centre and Companies House (Shell plc, 04366849)
- Building heights: en.wikipedia.org/wiki/List_of_tallest_buildings_and_structures_in_London
- Elizabeth line beside the North Kent line: kentrail.org.uk/plumstead_crossrail.htm
- Southeastern trains: en.wikipedia.org/wiki/North_Kent_Line
- New DLR trains: ianvisits.co.uk/articles/first-of-54-new-dlr-trains-re-enters-passenger-service-92371
- Laser height data: environment.data.gov.uk/dataset/9ba4d5ac-d596-445a-9056-dae3ddec0178
- Google map tile rules: developers.google.com/maps/documentation/tile/policies
- TfL brand rules: tfl.gov.uk/info-for/open-data-users/design-and-branding
- three.js WebGPU: threejs.org/manual/en/webgpurenderer.html
- Claude Code advice: code.claude.com/docs/en/best-practices and code.claude.com/docs/en/goal
- Christmas dates: londonist.com/london/christmas-in-london
- Bridges, stations and towers in the finale: checked by eye against the photos in `refs/`
- Sun position: calculated for 24 December 2026
