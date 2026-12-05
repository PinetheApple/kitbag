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
readonly EXIT_CANNOT_RUN=7
readonly EXIT_BRIDGE=8

readonly TOOL_KEY=test-tools-1
readonly REVOCATION_KEY=test-revocation-1
readonly OTHER_KEY=test-other-1
readonly FAR_FUTURE=2099-01-01T00:00:00Z

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$PWD/$RULES" "$1"
}

sig_max_bytes() {
  node -e 'process.stdout.write(String(require(process.argv[1]).statusSchema.sigMaxBytes))' "$PWD/$RULES"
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

signed_status() {
  local name=$1 key_id=$2 signer=$3 edit=${4-}
  local dir="$SCRATCH/status-$name"
  mkdir -p "$dir"
  sed -e "s/\"keyId\": \"[^\"]*\"/\"keyId\": \"$key_id\"/" ${edit:+-e "$edit"} "$STATUS_SOURCE" >"$dir/status.json"
  openssl dgst -sha256 -sign "$SCRATCH/$signer.key" -out "$dir/status.json.sig" "$dir/status.json"
  echo "$dir/status.json"
}

STATUS=$(signed_status good "$REVOCATION_KEY" "$REVOCATION_KEY")
readonly STATUS
STATUS_BY_TOOL_KEY=$(signed_status by-tool-key "$TOOL_KEY" "$TOOL_KEY")
readonly STATUS_BY_TOOL_KEY
STATUS_BAD_SIG=$(signed_status bad-sig "$REVOCATION_KEY" "$OTHER_KEY")
readonly STATUS_BAD_SIG
STATUS_SELF_REVOKED=$(signed_status self-revoked "$REVOCATION_KEY" "$REVOCATION_KEY" \
  "s/\"revokedKeys\": \[\]/\"revokedKeys\": [\"$REVOCATION_KEY\"]/")
readonly STATUS_SELF_REVOKED
STATUS_FROM_FUTURE=$(signed_status future "$REVOCATION_KEY" "$REVOCATION_KEY" \
  "s/\"issuedAt\": \"[^\"]*\"/\"issuedAt\": \"$FAR_FUTURE\"/")
readonly STATUS_FROM_FUTURE
STATUS_LONG_SIG=$(signed_status long-sig "$REVOCATION_KEY" "$REVOCATION_KEY")
readonly STATUS_LONG_SIG
head -c "$(sig_max_bytes)" /dev/zero >>"$STATUS_LONG_SIG.sig"
readonly STATUS_UNSIGNED="$SCRATCH/unsigned/status.json"
mkdir -p "$SCRATCH/unsigned" && cp "$STATUS" "$STATUS_UNSIGNED"

readonly NO_TOOLS="$SCRATCH/packages-none"
readonly ONE_TOOL="$SCRATCH/packages-one"
mkdir -p "$NO_TOOLS" "$ONE_TOOL/tool-one"
echo '{ "name": "@kitbag/tool-one", "kitbag": { "downloadable": true } }' >"$ONE_TOOL/tool-one/package.json"

fake_tree() {
  local root=$1 stub=$2 body=$3 entry
  mkdir -p "$root/scripts"
  ln -s "$PWD/packages" "$root/packages"
  for entry in scripts/*.sh scripts/lib; do
    ln -s "$PWD/$entry" "$root/$entry"
  done
  rm "$root/scripts/$stub"
  printf '#!/usr/bin/env bash\n%s\n' "$body" >"$root/scripts/$stub"
  chmod +x "$root/scripts/$stub"
}

readonly BUILD_ENV="$SCRATCH/build-env"
readonly RECORDING_BUILD="$SCRATCH/recording-build"
fake_tree "$RECORDING_BUILD" build-tool.sh "env >'$BUILD_ENV'"
readonly NO_VERSION="$SCRATCH/no-version"
fake_tree "$NO_VERSION" version.sh 'exit 1'

SIGNING_KEY=$(base64 -w0 "$SCRATCH/$TOOL_KEY.key")
readonly SIGNING_KEY
EXPECTED=$(printf '%s\n' "$(rule index)" "$(rule indexSig)" "$(rule status)" "$(rule statusSig)" | sort)
readonly EXPECTED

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

release_tools_in() {
  local root=$1 out=$2
  shift 2
  TOOLS_SIGNING_KEY=$SIGNING_KEY TOOLS_SIGNING_KEY_ID=$TOOL_KEY "$root/$SCRIPT" --keys "$PINS" --out "$out" "$@"
}

release_tools() {
  release_tools_in "$PWD" "$@"
}

staged_names() {
  ls -A "$1" | sort
}

out_empty() {
  [[ ! -d $1 || -z $(ls -A "$1") ]]
}

lacks_signing_key() {
  [[ -f $1 ]] && ! grep -q '^TOOLS_SIGNING_KEY' "$1"
}

readonly STAGED="$SCRATCH/out-staged"
expect "stages an empty tool set signed with a test- key outside a release" "$EXIT_OK" "staged 0 tool(s)" \
  release_tools "$STAGED" --status "$STATUS" --packages "$NO_TOOLS"
check "the output holds exactly the index, the status and their signatures" \
  test "$(staged_names "$STAGED")" == "$EXPECTED"
check "the staged status is the source file byte for byte" cmp -s "$STATUS" "$STAGED/$(rule status)"
check "the staged status signature is the source signature byte for byte" \
  cmp -s "$STATUS.sig" "$STAGED/$(rule statusSig)"

readonly ASSETS="$SCRATCH/assets"
mkdir -p "$ASSETS"
expect "embeds the staged index and its signature" "$EXIT_OK" "embedded" \
  "$SCRIPT" --embed --assets "$ASSETS" "$STAGED"
check "the assets hold exactly the index and its signature" \
  test "$(staged_names "$ASSETS")" == "$(printf '%s\n' "$(rule index)" "$(rule indexSig)" | sort)"
check "the embedded index is the staged one byte for byte" cmp -s "$STAGED/$(rule index)" "$ASSETS/$(rule index)"
readonly BRIDGED_ASSET=tool-tuner-1.0.0.kbt
readonly OTHER_ASSET=tool-chords-1.0.0.kbt
readonly BRIDGE_STAGED="$SCRATCH/bridge-staged"
mkdir -p "$BRIDGE_STAGED"
cp "$STAGED/$(rule indexSig)" "$BRIDGE_STAGED/"
printf '{"tools":[{"id":"tuner","asset":"%s"},{"id":"chords","asset":"%s"}]}' "$BRIDGED_ASSET" "$OTHER_ASSET" \
  >"$BRIDGE_STAGED/$(rule index)"
printf 'tuner bundle' >"$BRIDGE_STAGED/$BRIDGED_ASSET"
printf 'chords bundle' >"$BRIDGE_STAGED/$OTHER_ASSET"
readonly NO_BUNDLE_STAGED="$SCRATCH/no-bundle-staged"
mkdir -p "$NO_BUNDLE_STAGED"
cp "$BRIDGE_STAGED/$(rule index)" "$BRIDGE_STAGED/$(rule indexSig)" "$NO_BUNDLE_STAGED/"

readonly SHIPPED_ON=2027-01-10
readonly IN_WINDOW=2027-02-01
readonly AFTER_IN_WINDOW=2027-06-01
readonly AFTER_WINDOW=2028-01-01

bridge_file() {
  printf '%s' "$2" >"$SCRATCH/bridge-$1.json"
  echo "$SCRATCH/bridge-$1.json"
}

BRIDGE_TUNER=$(bridge_file tuner \
  "{\"windowDays\":180,\"conversions\":[{\"toolId\":\"tuner\",\"shippedOn\":\"$SHIPPED_ON\"},{\"toolId\":\"library\"}]}")
readonly BRIDGE_TUNER
BRIDGE_ALL_SHIPPED=$(bridge_file all-shipped \
  "{\"windowDays\":180,\"conversions\":[{\"toolId\":\"tuner\",\"shippedOn\":\"$SHIPPED_ON\"}]}")
readonly BRIDGE_ALL_SHIPPED
BRIDGE_UNBUILT=$(bridge_file unbuilt \
  "{\"windowDays\":180,\"conversions\":[{\"toolId\":\"sync\",\"shippedOn\":\"$SHIPPED_ON\"},{\"toolId\":\"library\"}]}")
readonly BRIDGE_UNBUILT
BRIDGE_BROKEN=$(bridge_file broken '{"windowDays":180}')
readonly BRIDGE_BROKEN
BRIDGE_UNRECORDED=$(bridge_file unrecorded \
  "{\"windowDays\":180,\"conversions\":[{\"toolId\":\"tuner\",\"shippedOn\":\"$SHIPPED_ON\"},{\"toolId\":\"chords\"}]}")
readonly BRIDGE_UNRECORDED
BRIDGE_FUTURE=$(bridge_file future \
  "{\"windowDays\":180,\"conversions\":[{\"toolId\":\"tuner\",\"shippedOn\":\"$SHIPPED_ON\"},{\"toolId\":\"chords\",\"shippedOn\":\"$AFTER_IN_WINDOW\"}]}")
readonly BRIDGE_FUTURE

readonly BRIDGE_ASSETS="$SCRATCH/bridge-assets"
mkdir -p "$BRIDGE_ASSETS" && printf 'stale' >"$BRIDGE_ASSETS/tool-stale-0.1.0.kbt"
expect "embeds each bridged tool's bundle with the index" "$EXIT_OK" "1 bridged tool(s)" \
  "$SCRIPT" --embed --assets "$BRIDGE_ASSETS" --bridge "$BRIDGE_TUNER" --today "$IN_WINDOW" "$BRIDGE_STAGED"
check "the assets hold the index, its signature and only the bridged bundle, stale bundles gone" \
  test "$(staged_names "$BRIDGE_ASSETS")" == "$(printf '%s\n' "$(rule index)" "$(rule indexSig)" "$BRIDGED_ASSET" | sort)"
check "the embedded bundle is the staged one byte for byte" \
  cmp -s "$BRIDGE_STAGED/$BRIDGED_ASSET" "$BRIDGE_ASSETS/$BRIDGED_ASSET"
expect "embeds no bundle once the window has passed since the last conversion" "$EXIT_OK" "0 bridged tool(s)" \
  "$SCRIPT" --embed --assets "$BRIDGE_ASSETS" --bridge "$BRIDGE_ALL_SHIPPED" --today "$AFTER_WINDOW" "$BRIDGE_STAGED"
check "a closed window leaves only the index and its signature" \
  test "$(staged_names "$BRIDGE_ASSETS")" == "$(printf '%s\n' "$(rule index)" "$(rule indexSig)" | sort)"
expect "fails when a bridged tool is not in the staged index" "$EXIT_BRIDGE" "sync" \
  "$SCRIPT" --embed --assets "$SCRATCH/bridge-assets" --bridge "$BRIDGE_UNBUILT" --today "$IN_WINDOW" "$BRIDGE_STAGED"
expect "fails when the staged index lists a conversion with no ship day" "$EXIT_BRIDGE" "lists chords" \
  "$SCRIPT" --embed --assets "$SCRATCH/bridge-assets" --bridge "$BRIDGE_UNRECORDED" --today "$IN_WINDOW" "$BRIDGE_STAGED"
expect "fails when the staged index lists a conversion shipping after today" "$EXIT_BRIDGE" "lists chords" \
  "$SCRIPT" --embed --assets "$SCRATCH/bridge-assets" --bridge "$BRIDGE_FUTURE" --today "$IN_WINDOW" "$BRIDGE_STAGED"
expect "fails when tool-bridge.json is malformed" "$EXIT_BRIDGE" "conversions" \
  "$SCRIPT" --embed --assets "$SCRATCH/bridge-assets" --bridge "$BRIDGE_BROKEN" "$BRIDGE_STAGED"
expect "fails when the staged set lacks a bridged bundle" "$EXIT_USAGE" "no $BRIDGED_ASSET" \
  "$SCRIPT" --embed --assets "$SCRATCH/bridge-assets" --bridge "$BRIDGE_TUNER" --today "$IN_WINDOW" "$NO_BUNDLE_STAGED"

expect "refuses to embed from a directory with no index" "$EXIT_USAGE" "no $(rule index)" \
  "$SCRIPT" --embed --assets "$ASSETS" "$NO_TOOLS"
expect "refuses to embed into a directory that does not exist" "$EXIT_USAGE" "no such directory" \
  "$SCRIPT" --embed --assets "$SCRATCH/no-assets" "$STAGED"
readonly READ_ONLY_ASSETS="$SCRATCH/read-only-assets"
mkdir -p "$READ_ONLY_ASSETS" && chmod a-w "$READ_ONLY_ASSETS"
expect "a copy that fails while embedding cannot run" "$EXIT_CANNOT_RUN" "cannot copy" \
  "$SCRIPT" --embed --assets "$READ_ONLY_ASSETS" "$STAGED"

readonly OUT_TEST_PINS="$SCRATCH/out-test-pins"
expect "refuses a release whose pin file holds a test- key" "$EXIT_REJECTED" "a release pins no test- key" \
  release_tools "$OUT_TEST_PINS" --release --status "$STATUS" --packages "$NO_TOOLS"
check "a refused release stages nothing" out_empty "$OUT_TEST_PINS"
expect "refuses a release signed by a test- key" "$EXIT_REJECTED" "a release is signed by no test- key" \
  release_tools "$SCRATCH/out-test-signer" --release --status "$STATUS" --packages "$NO_TOOLS"

expect "fails with no TOOLS_SIGNING_KEY" "$EXIT_NO_KEY" "must both be set" \
  env -u TOOLS_SIGNING_KEY TOOLS_SIGNING_KEY_ID="$TOOL_KEY" "$SCRIPT" --keys "$PINS" --out "$SCRATCH/no-key" \
  --status "$STATUS" --packages "$NO_TOOLS"
expect "fails with no TOOLS_SIGNING_KEY_ID" "$EXIT_NO_KEY" "must both be set" \
  env -u TOOLS_SIGNING_KEY_ID TOOLS_SIGNING_KEY="$SIGNING_KEY" "$SCRIPT" --keys "$PINS" --out "$SCRATCH/no-key-id" \
  --status "$STATUS" --packages "$NO_TOOLS"
expect "fails with a TOOLS_SIGNING_KEY that is not a key" "$EXIT_NO_KEY" "not an ECDSA P-256 private key" \
  env TOOLS_SIGNING_KEY="$(base64 -w0 <<<'not a key')" TOOLS_SIGNING_KEY_ID="$TOOL_KEY" "$SCRIPT" --keys "$PINS" \
  --out "$SCRATCH/bad-key" --status "$STATUS" --packages "$NO_TOOLS"
expect "fails with a key that is not P-256 before building anything" "$EXIT_NO_KEY" "not an ECDSA P-256 private key" \
  env TOOLS_SIGNING_KEY="$(openssl genpkey -algorithm ED25519 2>/dev/null | base64 -w0)" \
  TOOLS_SIGNING_KEY_ID="$TOOL_KEY" "$SCRIPT" --keys "$PINS" --out "$SCRATCH/ed-key" --status "$STATUS" \
  --packages "$ONE_TOOL"

expect "fails when the status file has no signature" "$EXIT_UNSIGNED_STATUS" "no $STATUS_UNSIGNED.sig" \
  release_tools "$SCRATCH/out-unsigned" --status "$STATUS_UNSIGNED" --packages "$NO_TOOLS"
readonly OUT_BAD_SIG="$SCRATCH/out-bad-sig"
expect "fails when the status signature does not verify" "$EXIT_REJECTED" "does not verify with $REVOCATION_KEY" \
  release_tools "$OUT_BAD_SIG" --status "$STATUS_BAD_SIG" --packages "$NO_TOOLS"
check "a bad status signature stages nothing" out_empty "$OUT_BAD_SIG"
expect "fails when a tool key signs the status file" "$EXIT_REJECTED" "not a pinned revocation key" \
  release_tools "$SCRATCH/out-by-tool-key" --status "$STATUS_BY_TOOL_KEY" --packages "$NO_TOOLS"
expect "fails when the status is signed by a revocation key it revokes" "$EXIT_REJECTED" \
  "is signed by $REVOCATION_KEY, which $STATUS_SELF_REVOKED revokes" \
  release_tools "$SCRATCH/out-self-revoked" --status "$STATUS_SELF_REVOKED" --packages "$NO_TOOLS"
expect "fails when the status is issued more than a day ahead of now" "$EXIT_REJECTED" "ahead of now" \
  release_tools "$SCRATCH/out-future" --status "$STATUS_FROM_FUTURE" --packages "$NO_TOOLS"
expect "fails when the status signature is longer than an ES256 signature can be" "$EXIT_REJECTED" \
  "is larger than $(sig_max_bytes) bytes" \
  release_tools "$SCRATCH/out-long-sig" --status "$STATUS_LONG_SIG" --packages "$NO_TOOLS"

readonly OUT_BROKEN="$SCRATCH/out-broken"
expect "fails the release when a tool does not build" "$EXIT_BUILD_FAILED" "could not build" \
  release_tools "$OUT_BROKEN" --status "$STATUS" --packages "$ONE_TOOL"
check "a failed build stages nothing" out_empty "$OUT_BROKEN"

expect "runs the build for each downloadable tool" "$EXIT_OK" "staged 0 tool(s)" \
  release_tools_in "$RECORDING_BUILD" "$SCRATCH/out-recorded" --status "$STATUS" --packages "$ONE_TOOL"
check "the tool build never sees the signing key" lacks_signing_key "$BUILD_ENV"

expect "a version.sh that fails cannot run" "$EXIT_CANNOT_RUN" "version.sh current failed" \
  release_tools_in "$NO_VERSION" "$SCRATCH/out-no-version" --status "$STATUS" --packages "$NO_TOOLS"

mkdir -p "$SCRATCH/full" && touch "$SCRATCH/full/stale"
expect "refuses an output directory that is not empty" "$EXIT_USAGE" "not empty" \
  "$SCRIPT" --out "$SCRATCH/full" --status "$STATUS" --packages "$NO_TOOLS"

echo
echo "release-tools.test: $PASS passed, $FAIL failed"
((FAIL == 0))
