#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

readonly SCRIPT=scripts/check-tool-status.sh
readonly STATUS_SOURCE=tools/status.json
SCRATCH=$(mktemp -d) || exit 1
readonly SCRATCH
trap 'rm -rf "$SCRATCH"' EXIT

readonly EXIT_OK=0
readonly EXIT_REJECTED=1
readonly EXIT_USAGE=3

readonly REVOCATION_KEY=test-revocation-1
readonly TOOL_KEY=test-tools-1

key() {
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$SCRATCH/$1.key" 2>/dev/null
}

spki() {
  openssl pkey -in "$SCRATCH/$1.key" -pubout -outform DER 2>/dev/null | base64 -w0
}

for id in "$REVOCATION_KEY" "$TOOL_KEY"; do
  key "$id" || {
    echo "check-tool-status.test: openssl cannot make a P-256 key" >&2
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

status_as() {
  local name=$1 key_id=$2 signer=$3
  local dir="$SCRATCH/$name"
  mkdir -p "$dir"
  sed "s/\"keyId\": \"[^\"]*\"/\"keyId\": \"$key_id\"/" "$STATUS_SOURCE" >"$dir/status.json"
  [[ -z $signer ]] || openssl dgst -sha256 -sign "$SCRATCH/$signer.key" -out "$dir/status.json.sig" "$dir/status.json"
  echo "$dir/status.json"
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

expect "verifies a status signed by the pinned revocation key" "$EXIT_OK" "verified" \
  "$SCRIPT" --keys "$PINS" --status "$(status_as good "$REVOCATION_KEY" "$REVOCATION_KEY")"
expect "skips, and says so, while the status has no signature" "$EXIT_OK" "skipped" \
  "$SCRIPT" --keys "$PINS" --status "$(status_as unsigned "$REVOCATION_KEY" "")"
expect "rejects a signature made with another key" "$EXIT_REJECTED" "does not verify with $REVOCATION_KEY" \
  "$SCRIPT" --keys "$PINS" --status "$(status_as other "$REVOCATION_KEY" "$TOOL_KEY")"
expect "rejects a status signed by a tool key" "$EXIT_REJECTED" "not a pinned revocation key" \
  "$SCRIPT" --keys "$PINS" --status "$(status_as tool "$TOOL_KEY" "$TOOL_KEY")"
expect "refuses a pin file that does not exist" "$EXIT_USAGE" "cannot read" \
  "$SCRIPT" --keys "$SCRATCH/none.json" --status "$(status_as missing-pins "$REVOCATION_KEY" "$REVOCATION_KEY")"

echo
echo "check-tool-status.test: $PASS passed, $FAIL failed"
((FAIL == 0))
