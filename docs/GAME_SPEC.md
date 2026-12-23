# Game spec

## The idea in three lines

It is the afternoon of Christmas Eve. You have presents to deliver and the last trains are leaving.

You run, jump and slide along London's real railways, changing from open-air trains to the Elizabeth line, the DLR and the Underground.

The run starts in low gold sun at Gravesend and ends at dusk under the Christmas tree in Trafalgar Square.

## Controls and feel

| Action | Keyboard | Touch |
|---|---|---|
| Change lane | Left / Right or A / D | Swipe left / right |
| Jump | Up, W or Space | Swipe up |
| Slide | Down or S | Swipe down |
| Use board or shield | Shift or double tap Space | Double tap |
| Pause | Esc or P | Button |

- Input is answered on the next frame. Buffer the next input for 150 ms.
- Allow a jump for 100 ms after leaving an edge.
- Lane change takes about 0.18 s with a small body lean. Changing lane in the air works.
- Hitting the side of something is a stumble. Two stumbles within 5 seconds, or one head-on hit, ends the run.
- Speed starts at 11 m/s and rises to 24 m/s over about 3 minutes. The Elizabeth line adds 20 percent. These are starting values, so tune them by playing.
- Camera sits 3.2 m behind and 2.3 m above the runner, looking slightly down, 62 degree field of view, opening to 70 at top speed. It lifts by about 2 m when a landmark moment starts. On Hungerford Bridge it also turns 40 degrees left (65 on an upright phone, 20 with reduced motion) while the track is free of obstacles. Distances and timing are in `PLAN.md`.

## The runner

Four original characters in real winter clothes. Suggested: a student with a scarf and backpack, a nurse going home after a shift, a bike courier, a granddad who is much faster than he looks. Realistic proportions, cloth that moves, visible breath in the cold.

What chases you: a runaway maintenance trolley loaded with presents, orange lights flashing. It appears close behind after a stumble.

## Things to collect

| Item | What it does |
|---|---|
| Gold bells | Main currency, placed in lines and arcs that show the safe path |
| Mince pies | Score bonus |
| Present parcels | One hidden in each stage, for completion |
| Magnet (candy cane) | Pulls bells in for 10 s |
| Cracker shield | Takes one hit |
| Spring boots | Higher jumps for 10 s |
| Sleigh ride | Lifts you above the city for 10 s |

**The sleigh ride is the show-off moment.** It flies you up over the rooftops with the whole skyline in view, so the player sees the real shape of London. Design it as a sightseeing shot.

## Route map

These are real interchanges. The player changes line by taking a marked lane, ramp or staircase during the run.

```text
Gravesend
   |  Southeastern (open air)
Abbey Wood ---- Elizabeth line ---- Woolwich ---- Custom House ---- Canary Wharf
   |                                                                 |        |
   |  Southeastern                                                  DLR    Jubilee
Woolwich Arsenal ---- DLR (under the river, Royal Docks) -- Poplar --|        |
   |                                                                Bank      |
Greenwich viaduct                                                    |        |
   |                                                             Monument     |
London Bridge -------------------------------------------------------|--------+
   |        \                                                        |  District
   |         Cannon Street ------------------------------------ Cannon Street
Waterloo East                                                        |
   |                                                            Westminster
Hungerford Bridge                                                    |
   |                                                              Victoria
Charing Cross                                                        |
                                            (Southeastern, Battersea, London Bridge)
```

Real trains from Gravesend to Charing Cross mostly run through Sidcup today. The game takes the Woolwich route because that is where the Elizabeth line and DLR interchanges are. This is a choice, not a mistake.

## Grand Tour: six stages

Each stage is about 2 to 3 minutes. Time of day moves forward across the tour.

| # | Stage | Line | Setting | Clock |
|---|---|---|---|---|
| 1 | Gravesend to Abbey Wood | Southeastern | Open air: river, chalk, back gardens | 14:15 |
| 2 | Abbey Wood to Canary Wharf | Elizabeth line | Open air, tunnel, brief daylight at Custom House, tunnel | 14:40 |
| 3 | Canary Wharf to Bank | DLR | High viaduct between towers, then tunnel | 15:00 |
| 4 | Monument to Victoria | District line | Underground, with a street moment at Westminster | 15:15 |
| 5 | Victoria to London Bridge | Southeastern | Street moment at Victoria, river bridge, Battersea, brick viaducts | 15:30 |
| 6 | London Bridge to Charing Cross | Southeastern | The finale: Shard, Borough, Shell Centre, London Eye, Parliament | 15:45 to 16:05 |

Build order is different: **Stage 6 first**, then 2 and 4, then 3, then 1 and 5.

### Street moments

The District line is underground, so the player would never see Parliament or Victoria from it. Two short sections solve this.

- **Westminster (25 s):** up the escalator, out of the station exit, across the pavement with Elizabeth Tower right above you, past Westminster Bridge, back down.
- **Victoria (30 s):** up through the Underground station, across the bus station and the main concourse under its Christmas decorations, and out onto the platforms for Stage 5.

### The finale

Leave London Bridge under the Shard. Rattle over Borough Market with Southwark Cathedral on the right. Pass Waterloo East and see the Shell Centre tower ahead on the left. Come out onto Hungerford Bridge at sunset: river on both sides, London Eye and Shell Centre behind on the left, Parliament on the left across the water. Run into Charing Cross, through the station and out to the tree in Trafalgar Square, where carol singers are waiting.

## Endless mode

The route picks a new line at each interchange from a seeded random choice. Never repeat the same stretch twice in a row. The clock loops between 14:15 and 16:05.

## Tunnel width

Read this before building anything underground.

In the open air, each lane is one railway track, about 3.4 m from the next. That works because railways here have two, four or more tracks.

Single-track tunnels do not have room for that. A running tunnel on the Elizabeth line is about 6.2 m across inside, and Jubilee line tunnels are narrower. A train fills the tunnel completely, so there is nowhere to dodge it.

So lane width is a setting for each type of place:

| Place | Lane spacing | What the lanes are | Trains as obstacles? |
|---|---|---|---|
| Open air and viaduct | 3.4 m | One track each | Yes |
| DLR viaduct | 3.0 m | Two tracks and the walkway | Yes, on two lanes at most |
| District line tunnel | 2.5 m | Two tracks and the space between them | Yes, on one lane at a time |
| Station platforms, wide caverns and crossovers | 3.0 to 3.4 m | Tracks and platforms | Yes |
| Elizabeth line and Jubilee single tunnel | 1.7 m | Left walkway, centre of the track, right side | No |

In single tunnels, use trolleys, barriers, tool boxes, hanging cables and work lights as obstacles. Use these sections for speed and for a **tunnel chase**: train lights appear far behind you and you must reach the next cross passage or station before it arrives. Widen into stations and crossovers often.

## Obstacles

Every obstacle is something you could really find there, dressed for Christmas where that makes sense.

- **Block a lane:** parked trains, buffer stops, engineering trolleys, stacks of sleepers.
- **Jump over:** cable drums, low barriers, luggage, fallen garlands, crates of clementines.
- **Slide under:** half-lowered barriers, signal arms, scaffold planks, strings of lights.
- **Run on top of:** train roofs, reached by ramps. On lines with overhead wires keep the player off the roof.
- **Moving:** oncoming trains, with headlights and rail sound at least 1.5 s before they arrive. Some come down the runner's own lane, with a horn, and a clear lane is always left to dodge into.

Rules for the generator: always leave at least one lane that can be survived, give at least 0.9 s of reading time at the current speed, and never hide an obstacle in glare or darkness.

## Christmas

Aim for how London really looks on Christmas Eve, not a theme park.

- Warm string lights along the South Bank, wooden market cabins, steam from food stalls.
- The Norwegian spruce in Trafalgar Square, tall and narrow, with **vertical** strings of white lights.
- Trees in station concourses, wreaths on doors, lit shop windows, office lights still on.
- Back gardens in Kent with uneven home-made lights, seen from the train line.
- People with shopping bags, gift wrap, Santa hats, a brass band or carol singers at stations.
- Frost on sleepers and roofs, light snow in the air, a thin dusting on ledges. Keep the tracks readable.
- Reindeer and sleigh appear only in the sleigh ride.

## Railway safety

The first screen says, in plain words: *This is a game. Never go onto a real railway. The rails carry electricity and trains cannot stop in time.*

## Out of scope

Online multiplayer, accounts, payments, adverts, and driving the trains.
