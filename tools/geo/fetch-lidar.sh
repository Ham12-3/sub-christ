#!/bin/bash
# Downloads Environment Agency 1 m LIDAR (last-return DSM and DTM) for a British National Grid box.
# Usage: tools/geo/fetch-lidar.sh stage6 529400 179600 533400 181800
set -euo pipefail
name=$1; W=$2; S=$3; E=$4; N=$5
base=https://environment.data.gov.uk/spatialdata
get() {
  curl -fsS -m 300 -o "data/lidar/$name-$1.tif" -w "$1 %{http_code} %{size_download}\n" \
    "$base/$2/wcs?service=WCS&version=2.0.1&request=GetCoverage&CoverageId=$3&format=image/tiff;application=geotiff&subset=E($W,$E)&subset=N($S,$N)"
}
get dsm lidar-composite-digital-surface-model-last-return-dsm-1m 9ba4d5ac-d596-445a-9056-dae3ddec0178__Lidar_Composite_Elevation_LZ_DSM_1m
get dtm lidar-composite-digital-terrain-model-dtm-1m 13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m
