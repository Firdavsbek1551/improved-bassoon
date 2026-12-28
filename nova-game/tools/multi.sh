#!/bin/bash
# tools/multi.sh OUTDIR name=query ...   renders several review views, four at a time
O=$1; shift; printf '%s\n' "$@" | xargs -P 4 -I{} bash -c 'n="${1%%=*}"; q="${1#*=}"; timeout 110 node tools/shot.mjs "http://localhost:5173/?$q" "$0/$n.png" 960 540 2>&1 | grep -v CONNECTION_REFUSED | sed "s/^/$n: /"' "$O" {}
cd "$O"; montage $(for a in "$@"; do echo "${a%%=*}.png"; done) -tile 2x -geometry +4+4 sheet.png
