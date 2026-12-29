#!/usr/bin/env bash
# Cuts single calls for `src/sound/recordings` from the recordings matchmaking and arrivals play. Needs sox and ffmpeg.
set -euo pipefail
features=$(cd "$(dirname "$0")/../.." && pwd)
out="$features/seat-map/src/sound/recordings"
birds="$features/matchmaking/src/cues/birdsong/recordings"
jungle="$features/arrivals/public/sounds/jungle"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# cut <recording> <name> <start> <seconds> <high-pass Hz>
cut() {
  sox "$1" "$work/$2.wav" remix - trim "$3" "$4" highpass "$5" highpass "$5" fade t 0.01 0 0.04 norm -3
  ffmpeg -v error -y -i "$work/$2.wav" -ac 1 -b:a 64k -map_metadata -1 "$out/$2.mp3"
}

cut "$birds/blackbird.mp3" blackbird-1 0.05 0.82 900
cut "$birds/blackbird.mp3" blackbird-2 0.98 0.72 900
cut "$birds/blackbird.mp3" blackbird-3 3.10 0.95 900
cut "$birds/cardinal.mp3" cardinal-1 2.84 0.95 1800
cut "$birds/cardinal.mp3" cardinal-2 7.72 1.05 1800
cut "$birds/chickadee.mp3" chickadee-1 0.28 1.06 2500
cut "$birds/chickadee.mp3" chickadee-2 6.46 0.90 2500
cut "$birds/chickadee.mp3" chickadee-3 10.02 0.90 2500
cut "$jungle/fieldcricket.mp3" cricket-1 1.85 0.19 2000
cut "$jungle/fieldcricket.mp3" cricket-2 2.07 0.19 2000
cut "$jungle/fieldcricket.mp3" cricket-3 4.69 0.19 2000
cut "$jungle/fieldcricket.mp3" cricket-4 6.27 0.19 2000
