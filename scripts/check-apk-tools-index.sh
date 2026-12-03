#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_MISMATCH=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
readonly RULES="$SCRIPTS/../packages/app-shell/tool-bundle-rules.json"
readonly APK_ASSETS=assets

usage() {
  cat <<USAGE
usage: check-apk-tools-index.sh <apk> <staged-dir>

Fails unless <apk> holds ${APK_ASSETS}/<index> and ${APK_ASSETS}/<index signature>, named
by tool-bundle-rules.json, byte for byte the same as the ones in <staged-dir>.

exit ${EXIT_OK}  the APK embeds the staged index and signature
exit ${EXIT_MISMATCH}  an entry is missing or differs (each listed above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no node or unzip)
exit ${EXIT_USAGE}  usage error
USAGE
}

fail() {
  echo "check-apk-tools-index: FAIL — $1" >&2
  exit "$2"
}

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$RULES" "$1"
}

case ${1-} in
  -h | --help)
    usage
    exit "$EXIT_USAGE"
    ;;
esac
if (($# != 2)); then
  usage >&2
  exit "$EXIT_USAGE"
fi
readonly APK=$1 STAGED=$2
[[ -f $APK ]] || fail "no such APK: $APK" "$EXIT_USAGE"
[[ -d $STAGED ]] || fail "no such directory: $STAGED" "$EXIT_USAGE"
command -v node >/dev/null || fail "node not found" "$EXIT_CANNOT_CHECK"
command -v unzip >/dev/null || fail "unzip not found" "$EXIT_CANNOT_CHECK"

mismatches=0
for name in "$(rule index)" "$(rule indexSig)"; do
  entry="$APK_ASSETS/$name"
  if ! unzip -p "$APK" "$entry" 2>/dev/null | cmp -s - "$STAGED/$name"; then
    echo "check-apk-tools-index: $APK has no $entry, or it differs from $STAGED/$name" >&2
    mismatches=$((mismatches + 1))
  fi
done
((mismatches == 0)) || fail "$APK does not embed the staged tool index" "$EXIT_MISMATCH"

echo "check-apk-tools-index: ok — $APK embeds the staged index and its signature"
exit "$EXIT_OK"
