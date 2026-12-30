#!/bin/bash
# 下载生成地图所需的公开数据（约数 GB，PLATEAU 仓库较大）。用法：cd tools && ./fetch_sources.sh && ./build.sh
set -e
mkdir -p data && cd data
[ -d plateau-lod2-mvt ] || git clone --depth 1 https://github.com/indigo-lab/plateau-lod2-mvt
[ -d aj ] || git clone --depth 1 https://github.com/Ajiro3/Ajiro3.github.io-tokyo aj
[ -d cads ] || git clone --depth 1 https://github.com/CaDs/tokyo cads
[ -d gairoju ] || git clone --depth 1 https://github.com/shiwaku/tokyo-gairoju-3d-on-maplibre gairoju
