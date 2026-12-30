#!/bin/bash
# 依次重建 ../map 与 ../tex/ground.webp、../tex/map.webp
# pip install numpy scipy shapely opencv-python-headless pillow mapbox-vector-tile
set -e
cd "$(dirname "$0")"
for s in p1_load p2_bld p3_road p4_attr p5_out p6_far p7_water; do echo "== $s"; python3 $s.py; done
