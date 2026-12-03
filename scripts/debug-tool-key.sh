#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_FAILED=1
readonly EXIT_USAGE=3

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
readonly ROOT="$SCRIPTS/.."
readonly PINS="$ROOT/packages/app-shell/android/app/src/debug/assets/tool-keys.json"
readonly TOOL_KEY=test-tools-1
readonly REVOCATION_KEY=test-revocation-1

usage() {
  cat <<USAGE
usage: debug-tool-key.sh [--key-dir DIR] [--sign DIR]

Makes the debug build's test signing keys and pins their public halves in
packages/app-shell/android/app/src/debug/assets/tool-keys.json, so a debug
build loads tools signed by them. A key already in the key directory is kept;
a new one changes the pin file, and the debug build must be rebuilt. The
private keys never leave the key directory and must never be committed.

--key-dir  where the private keys live (default dist/debug-tool-key, gitignored)
--sign     also sign every *.kbt in DIR and its index with ${TOOL_KEY} (sign-tools.sh)

exit ${EXIT_OK}  pinned (and signed)
exit ${EXIT_FAILED}  a key, the pin file or signing failed (reason above)
exit ${EXIT_USAGE}  usage error
USAGE
}

fail() {
  echo "debug-tool-key: FAIL — $1" >&2
  exit "$2"
}

key_dir="$ROOT/dist/debug-tool-key"
sign_dir=""
while (($#)); do
  case $1 in
    --key-dir | --sign)
      [[ -n ${2-} ]] || fail "$1 needs a directory" "$EXIT_USAGE"
      case $1 in
        --key-dir) key_dir=$2 ;;
        --sign) sign_dir=$2 ;;
      esac
      shift
      ;;
    -h | --help)
      usage
      exit "$EXIT_USAGE"
      ;;
    *) fail "unknown argument $1" "$EXIT_USAGE" ;;
  esac
  shift
done
command -v openssl >/dev/null || fail "openssl not found" "$EXIT_FAILED"

umask 077
mkdir -p "$key_dir" || fail "cannot create $key_dir" "$EXIT_FAILED"

spki() {
  local key="$key_dir/$1.key"
  if [[ ! -f $key ]]; then
    openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out "$key" 2>/dev/null ||
      fail "openssl could not generate $key" "$EXIT_FAILED"
  fi
  openssl pkey -in "$key" -pubout -outform DER 2>/dev/null | base64 -w0 ||
    fail "openssl could not read $key" "$EXIT_FAILED"
}

tool_spki=$(spki "$TOOL_KEY") || exit "$EXIT_FAILED"
revocation_spki=$(spki "$REVOCATION_KEY") || exit "$EXIT_FAILED"

umask 022
cat >"$PINS" <<PINS || fail "cannot write $PINS" "$EXIT_FAILED"
{
  "schema": 1,
  "keys": [
    {
      "keyId": "${REVOCATION_KEY}",
      "role": "revocation",
      "spkiBase64": "${revocation_spki}"
    },
    {
      "keyId": "${TOOL_KEY}",
      "role": "tools",
      "status": "current",
      "spkiBase64": "${tool_spki}"
    }
  ]
}
PINS
echo "debug-tool-key: pinned ${TOOL_KEY} and ${REVOCATION_KEY} from $key_dir"

if [[ -n $sign_dir ]]; then
  "$SCRIPTS/sign-tools.sh" --key "$key_dir/$TOOL_KEY.key" --key-id "$TOOL_KEY" "$sign_dir" ||
    fail "could not sign $sign_dir (reason above)" "$EXIT_FAILED"
fi
exit "$EXIT_OK"
