#!/bin/bash
# 依次重建 ../map 与 ../tex/ground.webp、../tex/map.webp
# pip install numpy scipy shapely opencv-python-headless pillow mapbox-vector-tile
# 分两遍：第一遍只用 2020 年测绘，得到道路、铁路和山手线的位置；
# 第二遍补上之后落成的塔楼与空地上的楼，并把挡住轨道、道路的部分切开。
set -e
cd "$(dirname "$0")"
SITE="${TOKYO_SITE:-..}"
run(){ for s in "$@"; do echo "== $s"; python3 $s.py; done; }
run p1_load p2_bld
cp b.pkl b_base.pkl
python3 -c "import pickle;[pickle.dump([],open(f,'wb')) for f in('newk.pkl','base.pkl')]"
run p3_road p4_attr p6_far
cp net.pkl net_before.pkl; cp net2.pkl net2_ref.pkl; cp "$SITE/map/yamanote.json" yama_ref.json
run p2b_osm p2c_new p3_road p4_attr p5_out p6_far p7_water
