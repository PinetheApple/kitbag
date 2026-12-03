#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

readonly SCRIPT=scripts/release-tools.sh
readonly RULES=packages/app-shell/tool-bundle-rules.json
readonly STATUS_SOURCE=tools/status.json
SCRATCH=$(mktemp -d) || exit 1
readonly SCRATCH
trap 'rm -rf "$SCRATCH"' EXIT

readonly EXIT_OK=0
readonly EXIT_REJECTED=1
readonly EXIT_NO_KEY=2
readonly EXIT_USAGE=3
readonly EXIT_BUILD_FAILED=4
readonly EXIT_UNSIGNED_STATUS=6

readonly TOOL_KEY=test-tools-1
readonly REVOCATION_KEY=test-revocation-1
readonly OTHER_KEY=test-other-1

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$PWD/$RULES" "$1"
}

key() {
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$SCRATCH/$1.key" 2>/dev/null
}

spki() {
  openssl pkey -in "$SCRATCH/$1.key" -pubout -outform DER 2>/dev/null | base64 -w0
}

for id in "$TOOL_KEY" "$REVOCATION_KEY" "$OTHER_KEY"; do
  key "$id" || {
    echo "release-tools.test: openssl cannot make a P-256 key" >&2
    exit 1
  }
done

readonly PINS="$SCRATCH/tool-keys.json"
cat >"$PINS" <<PINS
{
  "schema": 1,
  "keys": [
    { "keyId": "${REVOCATION_KEY}", "role": "revocation", "spkiBase64": "$(spki "$REVOCATION_KEY")" },
    { "keyId": "${TOOL_KEY}", "role": "tools", "status": "current", "spkiBase64": "$(spki "$TOOL_KEY")" }
  ]
}
PINS

status_signed_as() {
  local dir="$SCRATCH/status-$1-$2"
  mkdir -p "$dir"
  sed "s/\"keyId\": \"[^\"]*\"/\"keyId\": \"$1\"/" "$STATUS_SOURCE" >"$dir/status.json"
  openssl dgst -sha256 -sign "$SCRATCH/$2.key" -out "$dir/status.json.sig" "$dir/status.json"
  echo "$dir/status.json"
}

STATUS=$(status_signed_as "$REVOCATION_KEY" "$REVOCATION_KEY")
readonly STATUS
STATUS_BY_TOOL_KEY=$(status_signed_as "$TOOL_KEY" "$TOOL_KEY")
readonly STATUS_BY_TOOL_KEY
STATUS_BAD_SIG=$(status_signed_as "$REVOCATION_KEY" "$OTHER_KEY")
readonly STATUS_BAD_SIG
readonly STATUS_UNSIGNED="$SCRATCH/unsigned/status.json"
mkdir -p "$SCRATCH/unsigned" && cp "$STATUS" "$STATUS_UNSIGNED"

readonly NO_TOOLS="$SCRATCH/packages-none"
readonly BROKEN_TOOLS="$SCRATCH/packages-broken"
mkdir -p "$NO_TOOLS" "$BROKEN_TOOLS/tool-broken"
echo '{ "name": "@kitbag/tool-broken", "kitbag": { "downloadable": true } }' >"$BROKEN_TOOLS/tool-broken/package.json"

SIGNING_KEY=$(base64 -w0 "$SCRATCH/$TOOL_KEY.key")
readonly SIGNING_KEY
EXPECTED=$(printf '%s\n' "$(rule index)" "$(rule indexSig)" "$(rule status)" "$(rule statusSig)" | sort)
readonly EXPECTED

PASS=0
FAIL=0
OUT=""

expect() {
  local name=$1 want_exit=$2 want_text=$3
  shift 3
  OUT="$SCRATCH/out-$((PASS + FAIL))"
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

check() {
  local name=$1
  shift
  if "$@"; then
    PASS=$((PASS + 1))
    echo "ok   $name"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL $name"
  fi
}

release_tools() {
  TOOLS_SIGNING_KEY=$SIGNING_KEY TOOLS_SIGNING_KEY_ID=$TOOL_KEY "$SCRIPT" --keys "$PINS" --out "$OUT" "$@"
}

staged_names() {
  ls -A "$1" | sort
}

out_empty() {
  [[ ! -d $1 || -z $(ls -A "$1") ]]
}

expect "stages an empty tool set signed with a test- key outside a release" "$EXIT_OK" "staged 0 tool(s)" \
  release_tools --status "$STATUS" --packages "$NO_TOOLS"
check "the output holds exactly the index, the status and their signatures" \
  test "$(staged_names "$OUT")" == "$EXPECTED"
check "the staged status is the source file byte for byte" cmp -s "$STATUS" "$OUT/$(rule status)"
check "the staged status signature is the source signature byte for byte" \
  cmp -s "$STATUS.sig" "$OUT/$(rule statusSig)"
STAGED=$OUT

readonly ASSETS="$SCRATCH/assets"
mkdir -p "$ASSETS"
expect "embeds the staged index and its signature" "$EXIT_OK" "embedded" "$SCRIPT" --embed "$ASSETS" "$STAGED"
check "the assets hold exactly the index and its signature" \
  test "$(staged_names "$ASSETS")" == "$(printf '%s\n' "$(rule index)" "$(rule indexSig)" | sort)"
expect "refuses to embed from a directory with no index" "$EXIT_USAGE" "no $(rule index)" \
  "$SCRIPT" --embed "$ASSETS" "$NO_TOOLS"

expect "refuses a test- signer as a release" "$EXIT_REJECTED" "not fit to ship" \
  release_tools --release --status "$STATUS" --packages "$NO_TOOLS"
check "a refused release stages nothing" out_empty "$OUT"

expect "fails with no TOOLS_SIGNING_KEY" "$EXIT_NO_KEY" "must both be set" \
  env -u TOOLS_SIGNING_KEY TOOLS_SIGNING_KEY_ID="$TOOL_KEY" "$SCRIPT" --keys "$PINS" --out "$SCRATCH/no-key" \
  --status "$STATUS" --packages "$NO_TOOLS"
expect "fails with no TOOLS_SIGNING_KEY_ID" "$EXIT_NO_KEY" "must both be set" \
  env -u TOOLS_SIGNING_KEY_ID TOOLS_SIGNING_KEY="$SIGNING_KEY" "$SCRIPT" --keys "$PINS" --out "$SCRATCH/no-key-id" \
  --status "$STATUS" --packages "$NO_TOOLS"
expect "fails with a TOOLS_SIGNING_KEY that is not a key" "$EXIT_NO_KEY" "not a usable key" \
  env TOOLS_SIGNING_KEY="$(base64 -w0 <<<'not a key')" TOOLS_SIGNING_KEY_ID="$TOOL_KEY" "$SCRIPT" --keys "$PINS" \
  --out "$SCRATCH/bad-key" --status "$STATUS" --packages "$NO_TOOLS"

expect "fails when the status file has no signature" "$EXIT_UNSIGNED_STATUS" "no $STATUS_UNSIGNED.sig" \
  release_tools --status "$STATUS_UNSIGNED" --packages "$NO_TOOLS"
expect "fails when the status signature does not verify" "$EXIT_REJECTED" "does not verify with $REVOCATION_KEY" \
  release_tools --status "$STATUS_BAD_SIG" --packages "$NO_TOOLS"
check "a bad status signature stages nothing" out_empty "$OUT"
expect "fails when a tool key signs the status file" "$EXIT_REJECTED" "not a pinned revocation key" \
  release_tools --status "$STATUS_BY_TOOL_KEY" --packages "$NO_TOOLS"

expect "fails the release when a tool does not build" "$EXIT_BUILD_FAILED" "could not build" \
  release_tools --status "$STATUS" --packages "$BROKEN_TOOLS"
check "a failed build stages nothing" out_empty "$OUT"

mkdir -p "$SCRATCH/full" && touch "$SCRATCH/full/stale"
expect "refuses an output directory that is not empty" "$EXIT_USAGE" "not empty" \
  "$SCRIPT" --out "$SCRATCH/full" --status "$STATUS" --packages "$NO_TOOLS"

echo
echo "release-tools.test: $PASS passed, $FAIL failed"
((FAIL == 0))
