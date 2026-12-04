#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

readonly SCRIPT=scripts/check-apk-tools-index.sh
readonly RULES=packages/app-shell/tool-bundle-rules.json
SCRATCH=$(mktemp -d) || exit 1
readonly SCRATCH
trap 'rm -rf "$SCRATCH"' EXIT

readonly EXIT_OK=0
readonly EXIT_MISMATCH=1
readonly EXIT_USAGE=3

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$PWD/$RULES" "$1"
}

INDEX=$(rule index)
readonly INDEX
INDEX_SIG=$(rule indexSig)
readonly INDEX_SIG

readonly STAGED="$SCRATCH/staged"
mkdir -p "$STAGED"
printf '{"tools":[]}\n' >"$STAGED/$INDEX"
printf 'signature' >"$STAGED/$INDEX_SIG"

apk() {
  local name=$1 index=$2 sig=$3
  local tree="$SCRATCH/tree-$name"
  mkdir -p "$tree/assets"
  [[ -z $index ]] || printf '%s' "$index" >"$tree/assets/$INDEX"
  [[ -z $sig ]] || printf '%s' "$sig" >"$tree/assets/$INDEX_SIG"
  printf 'dex' >"$tree/classes.dex"
  (cd "$tree" && zip -qr "$SCRATCH/$name.apk" .)
  echo "$SCRATCH/$name.apk"
}

PASS=0
FAIL=0

expect() {
  local name=$1 want_exit=$2 want_text=$3
  shift 3
  local output status problem=""
  output=$("$@" 2>&1)
  status=$?
  if ((status != want_exit)); then
    problem="exit $status, want $want_exit"
  elif [[ $output != *"$want_text"* ]]; then
    problem="output lacks '$want_text'"
  fi
  if [[ -z $problem ]]; then
    PASS=$((PASS + 1))
    echo "ok   $name"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL $name — $problem"
    echo "$output" | sed 's/^/     /'
  fi
}

readonly STAGED_INDEX=$'{"tools":[]}\n'
expect "passes an APK whose index and signature are the staged ones" "$EXIT_OK" "ok" \
  "$SCRIPT" "$(apk same "$STAGED_INDEX" signature)" "$STAGED"
expect "fails an APK with no index" "$EXIT_MISMATCH" "assets/$INDEX" \
  "$SCRIPT" "$(apk no-index "" signature)" "$STAGED"
expect "fails an APK with no index signature" "$EXIT_MISMATCH" "assets/$INDEX_SIG" \
  "$SCRIPT" "$(apk no-sig "$STAGED_INDEX" "")" "$STAGED"
expect "fails an APK whose index differs from the staged one" "$EXIT_MISMATCH" "assets/$INDEX" \
  "$SCRIPT" "$(apk other-index '{"tools":[1]}' signature)" "$STAGED"
expect "fails an APK whose signature differs from the staged one" "$EXIT_MISMATCH" "assets/$INDEX_SIG" \
  "$SCRIPT" "$(apk other-sig "$STAGED_INDEX" forged)" "$STAGED"
expect "refuses an APK that does not exist" "$EXIT_USAGE" "no such APK" \
  "$SCRIPT" "$SCRATCH/none.apk" "$STAGED"

echo
echo "check-apk-tools-index.test: $PASS passed, $FAIL failed"
((FAIL == 0))
