#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_MISMATCH=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3
readonly EXIT_BRIDGE=4

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
readonly APP_SHELL="$SCRIPTS/../packages/app-shell"
readonly RULES="$APP_SHELL/tool-bundle-rules.json"
readonly APK_ASSETS=assets
source "$SCRIPTS/lib/bridged-assets.sh"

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
exit ${EXIT_CANNOT_CHECK}  cannot check (no node or unzip)
exit ${EXIT_USAGE}  usage error
exit ${EXIT_BRIDGE}  the bridge file is malformed, bridges a tool the staged index does not list,
        or does not record as shipped a conversion the staged index lists
USAGE
}

fail() {
  echo "check-apk-tools-index: FAIL — $1" >&2
  exit "$2"
}

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$RULES" "$1"
}

need_value() {
  [[ -n ${2-} ]] || fail "$1 needs a value" "$EXIT_USAGE"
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
      need_value "$@"
      case $1 in
        --bridge) bridge=$2 ;;
        --today) today=$2 ;;
      esac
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

read_bridged_assets "$STAGED/$(rule index)" "$bridge" "$today" ||
  fail "cannot list the bundles $bridge bridges" "$EXIT_BRIDGE"
declare -A bridged=()
for name in ${BRIDGED_ASSETS[@]+"${BRIDGED_ASSETS[@]}"}; do
  bridged[$name]=1
done

mismatches=0
for name in "$(rule index)" "$(rule indexSig)" ${BRIDGED_ASSETS[@]+"${BRIDGED_ASSETS[@]}"}; do
  entry="$APK_ASSETS/$name"
  if ! unzip -p "$APK" "$entry" 2>/dev/null | cmp -s - "$STAGED/$name"; then
    echo "check-apk-tools-index: $APK has no $entry, or it differs from $STAGED/$name" >&2
    mismatches=$((mismatches + 1))
  fi
done
while IFS= read -r entry; do
  [[ $entry == "$APK_ASSETS/"*"$(rule kbtExtension)" ]] || continue
  if [[ -z ${bridged[${entry#"$APK_ASSETS/"}]-} ]]; then
    echo "check-apk-tools-index: $APK carries $entry, which this release does not bridge" >&2
    mismatches=$((mismatches + 1))
  fi
done < <(unzip -Z1 "$APK" 2>/dev/null)
((mismatches == 0)) || fail "$APK does not embed the staged tool index and bridged bundles" "$EXIT_MISMATCH"

echo "check-apk-tools-index: ok — $APK embeds the staged index, its signature and ${#BRIDGED_ASSETS[@]} bridged tool(s)"
exit "$EXIT_OK"
