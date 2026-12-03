#!/usr/bin/env bash
set -euo pipefail

readonly EXIT_USAGE=64
readonly EXIT_DOWNLOAD=65
readonly EXIT_CHECKSUM=66
readonly EXIT_BUILD=67
readonly EXIT_MISSING_TOOL=69

readonly ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly OUT="$ROOT/native/audio_core/assets/instruments"
readonly TOOL_DIR="$ROOT/scripts/instrument_samples"

usage() {
  cat <<EOF
Usage: $(basename "$0") WORK_DIR
       $(basename "$0") --check

Downloads the sources pinned in $TOOL_DIR/sources.json into WORK_DIR (new
or empty), checks their sha256, and rebuilds $OUT:
trimmed, looped, 32 kHz mono FLAC with instrument.txt and manifest.json.
--check only verifies the shipped FLACs against their manifests.

Exit codes: $EXIT_USAGE usage, $EXIT_DOWNLOAD download, $EXIT_CHECKSUM checksum,
$EXIT_BUILD build or check, $EXIT_MISSING_TOOL missing tool.
EOF
}

fetch() {
  local name=$1 url=$2 sum=$3
  if ! curl -sSL --fail --max-time 600 -o "$WORK/$name" "$url"; then
    echo "download failed: $url" >&2
    exit "$EXIT_DOWNLOAD"
  fi
  if ! echo "$sum  $WORK/$name" | sha256sum --check --status; then
    echo "checksum mismatch: $name (upstream changed; review before re-pinning)" >&2
    exit "$EXIT_CHECKSUM"
  fi
}

downloads() {
  uv run --no-project python -I -c '
import json, sys
for d in json.load(open(sys.argv[1]))["downloads"]:
    print(d["name"], d["url"], d["sha256"], d.get("extract", "-"))
' "$TOOL_DIR/sources.json"
}

[[ ${1:-} == -h || ${1:-} == --help ]] && { usage; exit 0; }
[[ $# -eq 1 ]] || { usage >&2; exit "$EXIT_USAGE"; }
require() {
  for tool in "$@"; do
    command -v "$tool" >/dev/null || { echo "missing tool: $tool" >&2; exit "$EXIT_MISSING_TOOL"; }
  done
}

if [[ $1 == --check ]]; then
  require uv
  uv run --script "$TOOL_DIR/build.py" --check "$OUT" || exit "$EXIT_BUILD"
  echo "shipped FLACs match their manifests"
  exit 0
fi
require curl 7z ffmpeg uv sha256sum
readonly WORK=$1
if [[ -e $WORK && -n $(ls -A "$WORK") ]]; then
  echo "work dir must be new or empty: $WORK" >&2
  exit "$EXIT_USAGE"
fi
mkdir -p "$WORK"

while read -r name url sum extract; do
  fetch "$name" "$url" "$sum"
  if [[ $extract != - ]]; then
    mkdir -p "$WORK/$extract"
    7z x -y -o"$WORK/$extract" "$WORK/$name" >/dev/null
  fi
done < <(downloads)

if ! uv run --script "$TOOL_DIR/build.py" "$WORK" "$OUT"; then
  echo "build failed" >&2
  exit "$EXIT_BUILD"
fi
cp "$WORK/MuseScore_General_License.md" "$OUT/strings/LICENSE-MuseScore_General.md"
echo "rebuilt $OUT"
