# Places, landmarks and camera points

"Left" and "right" mean as the runner faces along the direction of travel.

Checked in Phase 0 on 22 December 2026. Bearings and distances for Stage 6 are measured from OpenStreetMap and LIDAR (`data/geo/`). Items still marked **(unconfirmed)** could not be verified. The list of changes is at the end of this file. Coordinates and search terms are in `data/landmarks.json`.

---

## Stage 6: London Bridge to Charing Cross (build this first)

Heading west, then west-north-west (295 degrees) over the river. The low sun is on the left: about 65 degrees left of the track on the bridge. The real route from the London Bridge platforms to Charing Cross is 2,847 m, so this stage can be built at true scale.

**Framing warning.** The specified camera sees 47 degrees either side on a 16:9 screen and only 15 on an upright phone. On the bridge every left-hand landmark is further round than that, so the camera must turn left there. `s` below is metres from the London Bridge platforms; bearings are relative to the track, negative is left.

| Camera point | What you see | Side |
|---|---|---|
| `london-bridge-depart` | The Shard straight up beside the station, too tall to fit in view. From the platform stop it is already behind (-110), so start the run 500 m further east (s = -500), where it stands almost dead ahead for 400 m | Left, then behind |
| `borough-viaduct` | Southwark Cathedral tower, very close, with Borough Market roofs below. s = 120 (dead ahead) to 240 (+67) | Right |
| `cannon-street-glimpse` | St Paul's across the river, and the tips of Cannon Street's towers. A real glimpse: LIDAR shows about 9 m of tower above the roofs near s = 120 (+35), for a second or so. Lift the camera here | Right |
| `waterloo-east` | Narrow brick viaduct, rooftops level with the track, London Eye almost dead ahead. LIDAR shows a newer tower at Southbank Place, about 100 m tall, hiding all but the top few metres of Shell Centre. The photos that show it clearly here are from 2009 to 2013. s = 1510 to 1730 | Ahead |
| `hungerford-west` | London Eye (-92 to -141), Elizabeth Tower and Parliament across the water (-76 to -104), sun (-65) to the right of both. Shell Centre is behind the runner (-140 or more). s = 2330 to 2750. With the camera turned 40 degrees left, take the shot between s = 2200 and 2480: the Eye leaves the frame at about 2330, Elizabeth Tower at about 2480 | Left, camera turned |
| `hungerford-east` | Southbank Centre, Waterloo Bridge, St Paul's and the City towers | Right |
| `charing-cross-arrive` | The big arched building over the platforms swallows the track | Ahead |
| `trafalgar-finish` | The tree, Nelson's Column, the National Gallery | Ahead |

### The Shard
- 309.6 m tall, 72 habitable storeys.
- Eight sloping glass faces that lean in and **do not meet** at the top. The open, broken tip is what people recognise.
- Pale, slightly reflective glass that takes the colour of the sky. Lower floors look darker.
- At dusk: scattered office lights low down, the top lit. This year's Christmas lights run from 1 December to 5 January on the top 20 storeys, with an advent calendar theme.

### Southwark Cathedral
- Flint and pale stone, square central tower with four tall corner pinnacles.
- The railway passes extremely close. That tightness is the feeling to capture.

### Cannon Street station
- Two square yellow brick towers face the river, from the 1860s station, about 37 m tall. Each has an open arched top stage and a pale square dome with a small lantern, red trim and a weathervane.
- Offices stand between and behind them where the old arched roof used to be.
- The railway bridge has a green painted deck on rows of thick fluted iron columns standing in the river. Concrete collars added in the 1980s cover the column tops.

### Shell Centre
- The global headquarters of Shell plc: 2 York Road, SE1, on the South Bank beside Waterloo. It is **across the river from** Charing Cross, not next to it. The runner passes 140 m from it, on the left at s = 2180, just before the bridge. Phase 1 showed that newer towers beside the track hide it there. It comes clear on the bridge from s = 2210 to 2250, about 108 degrees left, so a camera turned 65 degrees shows it together with the London Eye and Elizabeth Tower (`hungerford-shell`). The 40 degree turn used in play does not reach it. Later on the bridge it is behind the runner, and at Waterloo East newer towers hide most of it.
- 107 m tall, 27 storeys (26 numbered plus a mezzanine), finished in 1962.
- Pale Portland stone, which turns orange in low sun, with rows of small, separate, upright bronze-framed windows. A plain, solid block with a very regular grid. Count the bays.
- Newer residential towers now stand around it. Include them or the view will look 15 years old.
- Leave the company logo off.

### London Eye
- 135 m tall, with 32 egg-shaped glass capsules on the **outside** of the rim.
- White steel. Spokes are thin cables. It leans out over the river, held by two legs on the land side only.
- Turns very slowly. Lit in one colour at dusk.
- County Hall is right next to it: long, pale stone, with a curved centre.

### Hungerford Bridge
- The railway bridge is a heavy lattice girder of 1864 wrought iron with criss-cross bracing: dark green top and bottom beams, pale grey bracing. Repainting began in 2025 and runs to about 2028, so the paint is patchy today. **It stands between the track and the river, so at normal camera height it blocks the view.** Raise the camera above the top beam on the bridge, or put a line of train roofs here so the runner is up high. Do not remove the truss: seeing it flash past is part of the place.
- White footbridges run along both sides, hung from leaning white masts with fans of thin rods. You see the river **through** these rods.

### Houses of Parliament and Elizabeth Tower
- Honey-coloured limestone covered in thin vertical lines. In low sun this reads as texture, so do not simplify it to flat walls.
- Elizabeth Tower: 96 m, four clock faces with white glass, dark blue hands and gold trim since the restoration. The dial frames are dark blue too.
- Victoria Tower at the other end is much thicker but only slightly taller (98.5 m), with a flag.
- Westminster Bridge in front is painted green.

### 80 Strand
- The former Shell-Mex House, on the north bank to the right of the bridge. White, stepped, 1930s, with a huge clock facing the river. Easy to confuse with Shell Centre. Include it as background.

### Charing Cross station
- River side: a pale grey granite office building (Embankment Place, 1986 to 1991) sits on top of the platforms. It has one giant glazed arch in the middle and stepped blocks with stubby round columns on each side.
- Street side: a Victorian hotel front with a tall stone cross in the forecourt.

### Trafalgar Square
- The tree is a Norwegian spruce, usually over 20 m tall, given by Norway every year since 1947. Its lights hang in vertical lines: white in 2019 photos, warm gold in 2022, 2023 and January 2026.
- Nelson's Column, 51.6 m, four bronze lions, two fountains, the National Gallery behind.

### Background to include
St Paul's (111 m), 22 Bishopsgate (278 m), the Leadenhall Building (225 m), the Gherkin (180 m), 20 Fenchurch Street, One Blackfriars (163 m), Tate Modern's chimney.

---

## Stage 1: Gravesend to Abbey Wood

Wide sky, estuary light, ordinary homes. This is where the player learns the game.

- **Gravesend:** Victorian station in a cutting, then glimpses of the wide Thames.
- **Northfleet and Swanscombe:** white chalk cliffs and old quarries.
- **Stone Crossing to Dartford:** the Queen Elizabeth II Bridge on the right, tall cable-stayed masts on the horizon.
- **Slade Green:** a large train depot. Rows of parked trains make a good obstacle section.
- **Erith to Belvedere:** back gardens, allotments, warehouses, the river on the right.
- **Abbey Wood:** a modern station with a large curved timber roof. Two railways side by side. This is the change point.

Christmas here means home-made garden lights, inflatable snowmen, one very over-decorated house, and small trees on platforms.

Trains: Class 465 Networker, Class 376 and Class 707, in blue. Third rail power, so **no overhead wires**.

---

## Stage 2: Abbey Wood to Canary Wharf (Elizabeth line)

1. **Abbey Wood, open air.** From here to Plumstead the Elizabeth line runs right beside the Southeastern tracks, on the right. The player changes lanes from one railway to the other.
2. **Plumstead portal.** Concrete walls rise, then the tunnel mouth. This is the first descent, and the most important transition in the game.
3. **Woolwich.** Underground station, wide and calm.
4. **Under the Thames, up to daylight, through the short Connaught Tunnel, then Custom House,** beside the ExCeL centre and the Royal Docks. A few seconds of low sun.
5. **Down again to Canary Wharf,** a long station below the dock water.

How it looks: smooth pale curved concrete panels, soft indirect light, full-height glass platform doors at underground stations, wide clean platforms, purple as the accent colour. Tunnels are round and roomy.

Trains: Class 345, nine cars, long and walk-through, purple and white with a dark front. Overhead wires, so keep the runner off the roof.

---

## Stage 3: Canary Wharf to Bank (DLR)

- **Canary Wharf station:** three curved glass arches, squeezed between towers, with shops underneath.
- **One Canada Square:** 235 m, steel-clad, square, with a **pyramid** roof and a blinking light. Beside it stand 8 and 25 Canada Square, 200 m each. Many newer towers stand to the south and west.
- **West India Quay:** old brick warehouses along the dock on one side, glass towers on the other.
- **Westferry, Limehouse, Shadwell:** Victorian brick viaduct, rooftops, a view of the City towers growing ahead with the low sun to their left.
- **The ramp down to Bank:** the track splits and drops steeply into a narrow tunnel.
- **Bank:** deep, curved and tight.

How it looks: narrow concrete deck, low walls, sharp bends, steep slopes. Third rail at the side, no overhead wires.

Trains have no driver's cab, so passengers sit at the front window. Two types run now: older red and blue ones, and the new five-car walk-through trains in white and turquoise, which came back into service on 7 September 2026 on the Stratford International to Woolwich Arsenal route. No evidence was found of them running to Bank yet, so showing them here is a choice.

---

## Stage 4: Monument to Victoria (District line)

- **The tunnel:** built by digging a trench and roofing it over. Two tracks together, brick side walls, iron beams or brick arches above, thick bundles of cable, soot. Now and then a gap opens to the sky.
- **Monument, Cannon Street, Mansion House, Blackfriars, Temple, Embankment:** shallow stations with platforms on the outside. Vary the tiles and columns using photos of each.
- **Westminster:** enormous grey concrete columns and crossing escalators in a deep open hall. It looks like science fiction. The street moment starts here.
- **Westminster street moment:** Elizabeth Tower directly above, Westminster Bridge, red buses, the London Eye across the river.
- **St James's Park, then Victoria.**

Trains: S7 stock, seven walk-through cars, red doors, white and blue sides. Four-rail power: one live rail outside the running rails, one in the middle.

**Jubilee branch (Canary Wharf to London Bridge):** deep round tunnel, ribbed walls, glass platform doors, huge silver-grey stations. Canary Wharf Underground station is like a concrete cathedral under a glass canopy.

---

## Stage 5: Victoria to London Bridge

- **Victoria street moment:** two station fronts side by side, one red brick with stone trim, one pale stone. Bus station in front, the Victoria Palace Theatre opposite, the small clock tower known as Little Ben, glass office blocks along Victoria Street.
- **Westminster Cathedral:** red brick with white stone stripes and a tall slim bell tower, about 87 m. Not the same as Westminster Abbey.
- **Grosvenor Bridge:** many tracks wide over the Thames.
- **Battersea Power Station:** on the left as you cross the river when leaving Victoria. Huge brown brick block, four white chimneys, one at each corner. The 2026 tree (12 m) is in Malaysia Square, on the south side, not by the river.
- **South London viaducts:** brick arches, rooftops, the Shard getting bigger ahead.

The track from Victoria to London Bridge exists through Peckham, but there is no direct regular train today. The game shortens this section.

---

## Track facts for all stages

- Distance between rails: 1.435 m. Sleepers about every 0.65 m.
- UK platforms are about 0.9 m above the rail. Trains are about 2.8 m wide and 3.8 m tall.
- Trains keep left.
- Signals are coloured lights: red, one yellow, two yellows, green.
- Lineside detail: grey equipment boxes, orange cables, white mile markers, graffiti, buddleia growing from brick, plastic bags in fences.

## Christmas 2026 in London

- Trafalgar Square tree lit from 3 December.
- Southbank Centre Winter Market open since 2 November: wooden cabins and lights along the river near the London Eye.
- Regent Street's glowing angels, Carnaby Street and Oxford Street are close by. They are not on the route, but can be seen in the sleigh ride.

- Trafalgar Square tree: 21 m this year, lit until 5 January.
- Southbank Centre Winter Market: until 3 January. Closed 25 and 31 December and 1 January. Christmas Eve is not a listed closure, but its hours that day are **(unconfirmed)**.
- Southeastern trains run on Christmas Eve and finish at about 10pm. Charing Cross, Waterloo East and Cannon Street then have no trains from 25 to 28 December, so any track-level filming must happen by the 24th.

## Changed in Phase 0

1. Shell Centre is not behind the London Eye from Hungerford Bridge. It is behind the runner. Newer towers now hide most of it from Waterloo East, and Phase 1 found it is hidden on the approach to the bridge too. Its one clear moment is on the bridge at s = 2210 to 2250, looking 65 degrees left.
2. The Shard is behind the runner from the London Bridge platforms onward.
3. On the bridge the sun is about 65 degrees left, not 80, and to the right of the London Eye and Parliament, not behind them.
4. Hungerford Bridge: green and grey wrought iron lattice, currently being repainted.
5. Cannon Street: yellow brick, square domes, about 37 m, collared columns.
6. Smaller corrections: Shell Centre storeys, Victoria Tower height, Embankment Place stone and date, Battersea tree, Connaught Tunnel, new DLR train route.

Not checked yet: most Stage 1 scenery, Stage 3 viaduct details, Stage 4 station details, the Jubilee branch and Little Ben. Check them at the start of their phases.
