# Data sources

All downloaded on 22 December 2026.

| File | What | Source | Licence | Credit to show |
|---|---|---|---|---|
| `osm/stage6-buildings.json` | 10,113 building outlines and parts (4,925 parts, 3,586 with heights) | OpenStreetMap through overpass-api.de, box 51.4985,-0.1320 to 51.5160,-0.0830 | ODbL 1.0 | © OpenStreetMap contributors |
| `osm/stage6-rail.json` | Tracks, platforms, signals, points, bridges, same box. OSM data time 2026-12-22T18:00Z | As above | ODbL 1.0 | As above |
| `osm/stage6-east.json` | Tracks and buildings for the approach from the east, 51.4985,-0.0832 to 51.5070,-0.0700 | As above | ODbL 1.0 | As above |
| `lidar/stage6-dsm.tif` | LIDAR Composite last-return surface model, 1 m, E 529400-533400, N 179600-181800 | Environment Agency WCS, dataset 9ba4d5ac-d596-445a-9056-dae3ddec0178 | Open Government Licence v3 | © Environment Agency copyright and/or database right |
| `lidar/stage6-dtm.tif` | LIDAR Composite terrain model, 1 m, same box | Environment Agency WCS, dataset 13787b9a-26a4-4775-8523-806d13af58fc | OGL v3 | As above |
| `lidar/stage6-east-*.tif` | Both models, E 533400-534400, N 179600-180600 | As above | OGL v3 | As above |
| `osm/stage6-river.json` | River Thames, bridge and platform outlines, 51.4960,-0.1360 to 51.5170,-0.0700 | As above | ODbL 1.0 | As above |
| `osm/stage6-south.json` | Buildings south of the main box, 51.4900,-0.1360 to 51.4986,-0.1000 | As above | ODbL 1.0 | As above |
| `lidar/stage6-south-*.tif` | Both LIDAR models, E 529400-533400, N 178600-179600 | Environment Agency WCS | OGL v3 | As above |
| `osm/stage2.json` | Tracks, buildings and trees, Abbey Wood to Plumstead | OpenStreetMap, Overpass API | ODbL 1.0 | © OpenStreetMap contributors |
| `lidar/stage2-*.tif` | Both LIDAR models, E 544600-547900, N 178500-179400 | Environment Agency WCS | OGL v3 | © Environment Agency copyright and/or database right |
| `../public/data/stage2*` | Built world for the Elizabeth line. Made by `npm run data:stage2` | Derived from the two rows above | ODbL and OGL v3 | Both credits |
| `../public/data/stage4*` | Built world for the District line. Made by `npm run data:stage4` from `osm/stage6-rail.json` and `osm/stage6-buildings.json` | Derived from those files | ODbL | © OpenStreetMap contributors |
| `../public/data/stage6*` | The built world: track line, landmarks, meshes. Made by `npm run data` | Derived from the files above | ODbL and OGL v3 | Both credits |
| `geo/*.json` | Route and landmark positions worked out from the files above | `tools/geo/*.py` | Derived from ODbL data: if published as a database, ODbL applies | Both credits |
| `../refs/` | Reference photos, author and licence per file in `refs/manifest.json` | Wikimedia Commons | Per file: CC0, public domain, CC BY or CC BY-SA | Per file |

The LIDAR files are not in Git because of their size. Rebuild them:

    tools/geo/fetch-lidar.sh stage6 529400 179600 533400 181800
    tools/geo/fetch-lidar.sh stage6-east 533400 179600 534400 180600
    tools/geo/fetch-lidar.sh stage6-south 529400 178600 533400 179600
    tools/geo/fetch-lidar.sh stage2 544600 178500 547900 179400

## Coordinates

WGS84 longitude and latitude convert to British National Grid (EPSG:27700). World origin is the Charing Cross platform stop at E 530278.3, N 180436.3. x is east, z is south, y is up.

The scripts use the OSTN15 grid (stated accuracy 1 m) and stop with an error if it is not available. It is downloaded by PROJ when `PROJ_NETWORK=ON`, which `npm run data` sets. Without it PROJ silently uses a 2 m approximation that is 1.8 m off here. Shard to Elizabeth Tower measures 2,679.4 m on the grid and 2,679.9 m directly from longitude and latitude, so there is no datum error.

## Known limits

- LIDAR last returns miss thin things. It gives the Shard 296 m (published 309.6), Elizabeth Tower 91 m (96) and Nelson's Column 14 m (51.6). Use published heights for those.
- It agrees well on solid buildings: Shell Centre 107.2 m (107), London Eye 137.4 m (135).
- The survey date of each LIDAR tile was not checked. Very new buildings may be missing or show as they were during construction.
- OSM has no height for Southwark Cathedral, Charing Cross, Nelson's Column or the Palace of Westminster outline. Use LIDAR and published figures.
- Bridge decks and station roofs appear in the surface model, so track height under canopies must be interpolated.
