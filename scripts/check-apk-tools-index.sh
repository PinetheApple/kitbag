#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_MISMATCH=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
readonly APP_SHELL="$SCRIPTS/../packages/app-shell"
readonly RULES="$APP_SHELL/tool-bundle-rules.json"
readonly CLI="$APP_SHELL/src/toolBuild/cli.ts"
readonly APK_ASSETS=assets

usage() {
  cat <<USAGE
usage: check-apk-tools-index.sh [--bridge FILE] [--today YYYY-MM-DD] <apk> <staged-dir>

Fails unless <apk> holds ${APK_ASSETS}/<index> and ${APK_ASSETS}/<index signature>, named
by tool-bundle-rules.json, byte for byte the same as the ones in <staged-dir>, and
holds as ${APK_ASSETS}/<asset> exactly the .kbt bundles of the tools --bridge
(default: packages/app-shell/tool-bridge.json) bridges on --today (default: today,
UTC), byte for byte the staged ones.

exit ${EXIT_OK}  the APK embeds the staged index, signature and bridged bundles
exit ${EXIT_MISMATCH}  an entry is missing, differs or is not bridged (each listed above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no node or unzip, or the bridged bundles cannot be listed)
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

bridge="$APP_SHELL/tool-bridge.json"
today=""
args=()
while (($#)); do
  case $1 in
    -h | --help)
      usage
      exit "$EXIT_USAGE"
      ;;
    --bridge | --today)
      [[ -n ${2-} ]] || fail "$1 needs a value" "$EXIT_USAGE"
      if [[ $1 == --bridge ]]; then bridge=$2; else today=$2; fi
      shift
      ;;
    -*) fail "unknown option $1" "$EXIT_USAGE" ;;
    *) args+=("$1") ;;
  esac
  shift
done
if ((${#args[@]} != 2)); then
  usage >&2
  exit "$EXIT_USAGE"
fi
readonly APK=${args[0]} STAGED=${args[1]}
[[ -f $APK ]] || fail "no such APK: $APK" "$EXIT_USAGE"
[[ -d $STAGED ]] || fail "no such directory: $STAGED" "$EXIT_USAGE"
command -v node >/dev/null || fail "node not found" "$EXIT_CANNOT_CHECK"
command -v unzip >/dev/null || fail "unzip not found" "$EXIT_CANNOT_CHECK"

listed=$(node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$CLI" bridged --index "$STAGED/$(rule index)" \
  ${today:+--today "$today"} "$bridge") || fail "cannot list the bundles $bridge bridges" "$EXIT_CANNOT_CHECK"
mapfile -t bundles < <(printf '%s' "$listed" | sed '/^$/d')

mismatches=0
for name in "$(rule index)" "$(rule indexSig)" ${bundles[@]+"${bundles[@]}"}; do
  entry="$APK_ASSETS/$name"
  if ! unzip -p "$APK" "$entry" 2>/dev/null | cmp -s - "$STAGED/$name"; then
    echo "check-apk-tools-index: $APK has no $entry, or it differs from $STAGED/$name" >&2
    mismatches=$((mismatches + 1))
  fi
done
while IFS= read -r entry; do
  [[ $entry == "$APK_ASSETS/"*"$(rule kbtExtension)" ]] || continue
  if [[ " ${bundles[*]-} " != *" ${entry#"$APK_ASSETS/"} "* ]]; then
    echo "check-apk-tools-index: $APK carries $entry, which this release does not bridge" >&2
    mismatches=$((mismatches + 1))
  fi
done < <(unzip -Z1 "$APK" 2>/dev/null)
((mismatches == 0)) || fail "$APK does not embed the staged tool index and bridged bundles" "$EXIT_MISMATCH"

echo "check-apk-tools-index: ok — $APK embeds the staged index, its signature and ${#bundles[@]} bridged tool(s)"
exit "$EXIT_OK"
