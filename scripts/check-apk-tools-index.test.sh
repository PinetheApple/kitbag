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
readonly EXIT_CANNOT_CHECK=2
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

readonly BRIDGED_ASSET=tool-tuner-1.0.0.kbt
readonly BRIDGED_INDEX="{\"tools\":[{\"id\":\"tuner\",\"asset\":\"$BRIDGED_ASSET\"}]}"
readonly BUNDLE='tuner bundle'
readonly BRIDGE_STAGED="$SCRATCH/bridge-staged"
mkdir -p "$BRIDGE_STAGED"
printf '%s' "$BRIDGED_INDEX" >"$BRIDGE_STAGED/$INDEX"
printf 'signature' >"$BRIDGE_STAGED/$INDEX_SIG"
printf '%s' "$BUNDLE" >"$BRIDGE_STAGED/$BRIDGED_ASSET"
readonly BRIDGE="$SCRATCH/bridge.json"
printf '{"windowDays":180,"conversions":[{"toolId":"tuner","shippedOn":"2027-01-10"},{"toolId":"library"}]}' >"$BRIDGE"
readonly BROKEN_BRIDGE="$SCRATCH/broken-bridge.json"
printf '{"windowDays":180}' >"$BROKEN_BRIDGE"
readonly IN_WINDOW=2027-02-01

apk() {
  local name=$1 index=$2 sig=$3
  shift 3
  local tree="$SCRATCH/tree-$name" extra
  mkdir -p "$tree/assets"
  [[ -z $index ]] || printf '%s' "$index" >"$tree/assets/$INDEX"
  [[ -z $sig ]] || printf '%s' "$sig" >"$tree/assets/$INDEX_SIG"
  for extra in "$@"; do
    printf '%s' "${extra#*=}" >"$tree/assets/${extra%%=*}"
  done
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

bridged() {
  "$SCRIPT" --bridge "$BRIDGE" --today "$IN_WINDOW" "$1" "$BRIDGE_STAGED"
}

expect "passes an APK that carries each bridged bundle byte for byte" "$EXIT_OK" "1 bridged tool(s)" \
  bridged "$(apk bridged "$BRIDGED_INDEX" signature "$BRIDGED_ASSET=$BUNDLE")"
expect "fails an APK that lacks a bridged bundle" "$EXIT_MISMATCH" "assets/$BRIDGED_ASSET" \
  bridged "$(apk no-bundle "$BRIDGED_INDEX" signature)"
expect "fails an APK whose bridged bundle differs from the staged one" "$EXIT_MISMATCH" "assets/$BRIDGED_ASSET" \
  bridged "$(apk other-bundle "$BRIDGED_INDEX" signature "$BRIDGED_ASSET=forged")"
expect "fails an APK that carries a bundle the release does not bridge" "$EXIT_MISMATCH" "assets/tool-stale-0.1.0.kbt" \
  bridged "$(apk stale-bundle "$BRIDGED_INDEX" signature "$BRIDGED_ASSET=$BUNDLE" "tool-stale-0.1.0.kbt=stale")"
expect "cannot check against a malformed tool-bridge.json" "$EXIT_CANNOT_CHECK" "conversions" \
  "$SCRIPT" --bridge "$BROKEN_BRIDGE" "$(apk broken-bridge "$BRIDGED_INDEX" signature)" "$BRIDGE_STAGED"

echo
echo "check-apk-tools-index.test: $PASS passed, $FAIL failed"
((FAIL == 0))
