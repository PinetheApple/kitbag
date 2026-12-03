#!/usr/bin/env bash
set -euo pipefail

readonly EXIT_USAGE=64
readonly EXIT_DOWNLOAD=65
readonly EXIT_CHECKSUM=66
readonly EXIT_BUILD=67
readonly EXIT_MISSING_TOOL=69

readonly ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly OUT="$ROOT/native/audio_core/assets/instruments"
readonly FREEPATS="https://freepats.zenvoid.org"
readonly MUSESCORE="https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General"

usage() {
  cat <<EOF
Usage: $(basename "$0") WORK_DIR

Downloads the pinned piano, guitar and strings sources into WORK_DIR (new or
empty), checks their sha256, and rebuilds $OUT:
trimmed, looped, 32 kHz mono FLAC with instrument.txt and manifest.json.

Exit codes: $EXIT_USAGE usage, $EXIT_DOWNLOAD download, $EXIT_CHECKSUM checksum,
$EXIT_BUILD build, $EXIT_MISSING_TOOL missing tool.
EOF
}

fetch() {
  local url=$1 name=$2 sum=$3
  if ! curl -sSL --fail --max-time 600 -o "$WORK/$name" "$url"; then
    echo "download failed: $url" >&2
    exit "$EXIT_DOWNLOAD"
  fi
  if ! echo "$sum  $WORK/$name" | sha256sum --check --status; then
    echo "checksum mismatch: $name (upstream changed; review before re-pinning)" >&2
    exit "$EXIT_CHECKSUM"
  fi
}

[[ ${1:-} == -h || ${1:-} == --help ]] && { usage; exit 0; }
[[ $# -eq 1 ]] || { usage >&2; exit "$EXIT_USAGE"; }
readonly WORK=$1
if [[ -e $WORK && -n $(ls -A "$WORK") ]]; then
  echo "work dir must be new or empty: $WORK" >&2
  exit "$EXIT_USAGE"
fi
for tool in curl 7z ffmpeg uv sha256sum; do
  command -v "$tool" >/dev/null || { echo "missing tool: $tool" >&2; exit "$EXIT_MISSING_TOOL"; }
done
mkdir -p "$WORK/piano" "$WORK/guitar"

fetch "$FREEPATS/Piano/UprightPianoKW/UprightPianoKW-small-SFZ+FLAC-20190703.7z" piano.7z \
  e346ef198fcda0694fc66ddb80c2db2a1c700e96e3a1801930e3cebfed37047f
fetch "$FREEPATS/Guitar/SpanishClassicalGuitar/SpanishClassicalGuitar-SFZ+FLAC-20190618.7z" guitar.7z \
  903916921a21662d2237ade7f0e98e55de93cb7b86da219e4e10f4ad385b8f5e
fetch "$MUSESCORE/MuseScore_General.sf3" MuseScore_General.sf3 \
  5b85b6c2c61d10b2b91cddd41efcce7b25cd31c8271d511c73afafbef20b6fa3
fetch "$MUSESCORE/MuseScore_General_License.md" MuseScore_General_License.md \
  5ad8d737e13c7f01f5b9674872a82a92b4ba253603e8ed14b9db12293550b4b9
fetch "$MUSESCORE/MuseScore_General_Sample_Sources.csv" MuseScore_General_Sample_Sources.csv \
  cbec757614fa47d2ba71a2f1276bf010918261d94987cfb678352e9755e9bdd4

7z x -y -o"$WORK/piano" "$WORK/piano.7z" >/dev/null
7z x -y -o"$WORK/guitar" "$WORK/guitar.7z" >/dev/null

if ! uv run --script "$ROOT/scripts/instrument_samples/build.py" "$WORK" "$OUT"; then
  echo "build failed" >&2
  exit "$EXIT_BUILD"
fi
cp "$WORK/MuseScore_General_License.md" "$OUT/strings/LICENSE-MuseScore_General.md"
echo "rebuilt $OUT"
