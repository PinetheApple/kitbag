#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_DOWNLOAD_CODE=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3
readonly EXIT_NO_MAPPING=4

readonly JNI_LIBRARY=libkitbag_jsi.so
readonly JS_BUNDLE=assets/index.android.bundle
ROOT=${KITBAG_SOURCE_ROOT:-$(cd "$(dirname "$0")/.." && pwd)} || exit "$EXIT_CANNOT_CHECK"
readonly ROOT
readonly CORE_NATIVE_SRC=$ROOT/packages/core-native/src
readonly TOOLS_SPEC=$CORE_NATIVE_SRC/NativeKitbagTools.ts
readonly INSTALLER_STUB=$CORE_NATIVE_SRC/toolInstaller.fdroid.ts
readonly COMMANDS_SPEC=$CORE_NATIVE_SRC/NativeKitbagCommands.ts
readonly BUNDLE_RULES=$ROOT/packages/app-shell/tool-bundle-rules.json
readonly REGEX=E LITERAL=F
readonly DEX_CONTROL='Lcom/kitbag/corenative/KitbagCorePackage;'
readonly SO_CONTROLS=(
  Java_com_kitbag_corenative_KitbagCommandsModule_nativeInstall
  kitbagInstall
)
readonly MAPPING_CONTROL='com.kitbag.corenative.KitbagCorePackage -> '
readonly DEX_FORBIDDEN=(
  'Lcom/kitbag/corenative/tools/[A-Za-z0-9_$/]*;'
  'Lcom/kitbag/corenative/KitbagToolsModule;'
)
readonly SO_FORBIDDEN=(
  'Java_com_kitbag_corenative_tools_\w*'
  '\w*InstallToolEval\w*'
  '\w*PlanToolEval\w*'
  '\w*VerifiedToolStore\w*'
)
readonly MAPPING_FORBIDDEN=(
  '^com\.kitbag\.corenative\.tools\.[^ ]+ -> [^ ]+:'
  '^com\.kitbag\.corenative\.KitbagToolsModule(\$[^ ]*)? -> [^ ]+:'
)

usage() {
  cat <<USAGE
usage: check-fdroid-apk.sh --mapping <mapping.txt> <apk>

Fails if the fdroid APK carries tool download code: a class from the tools
installer package or KitbagToolsModule in the R8 mapping (by its original
name, whatever R8 renamed it to) or in any classes*.dex, a tool-eval or
tool JNI symbol in ${JNI_LIBRARY}, or in ${JS_BUNDLE} the tools TurboModule's
name or events (from NativeKitbagTools.ts) or the release download path or
status and .kbt asset names (from tool-bundle-rules.json). Each file must also
hold a class, symbol or string every build has, so an obfuscated dex, a
hidden-visibility library, a mapping from another build or a bundle that is
not the app's cannot pass unseen. The bundle must also hold the fdroid installer
stub's message (from toolInstaller.fdroid.ts), so a bundle built without the
fdroid Metro config cannot pass either.

--mapping  the R8 mapping of the same build
           (app/build/outputs/mapping/fdroidRelease/mapping.txt)

KITBAG_SOURCE_ROOT  the checkout to read the forbidden strings from
                    (default: this script's repository)

exit ${EXIT_OK}  no download code
exit ${EXIT_DOWNLOAD_CODE}  download code found (named above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no dex, ${JNI_LIBRARY} or bundle, a control missing, no
         forbidden strings read from the sources, or no unzip or node)
exit ${EXIT_USAGE}  usage error
exit ${EXIT_NO_MAPPING}  no mapping file (R8 off, or the wrong path)
USAGE
}

fail() {
  echo "check-fdroid-apk: FAIL — $1" >&2
  exit "$2"
}

mapping=""
args=()
while (($#)); do
  case $1 in
    --mapping)
      [[ -n ${2-} ]] || fail "--mapping needs a file" "$EXIT_USAGE"
      mapping=$2
      shift
      ;;
    -h | --help)
      usage
      exit "$EXIT_USAGE"
      ;;
    -*) fail "unknown option $1" "$EXIT_USAGE" ;;
    *) args+=("$1") ;;
  esac
  shift
done
if ((${#args[@]} != 1)) || [[ -z $mapping ]]; then
  usage >&2
  exit "$EXIT_USAGE"
fi
readonly APK=${args[0]} MAPPING=$mapping
[[ -f $APK ]] || fail "no APK at $APK" "$EXIT_USAGE"
[[ -f $MAPPING ]] || fail "no R8 mapping at $MAPPING" "$EXIT_NO_MAPPING"
command -v unzip >/dev/null || fail "unzip not found" "$EXIT_CANNOT_CHECK"
command -v node >/dev/null || fail "node not found" "$EXIT_CANNOT_CHECK"

stub_message() {
  sed -n "s/^const [A-Z_]* = '\([^']*\)';$/\1/p" "$1" | head -n 1
}

turbo_module_name() {
  sed -n "s/.*getEnforcing<Spec>('\([A-Za-z]*\)').*/\1/p" "$1"
}

event_names() {
  sed -n 's/^ *readonly \([A-Za-z]*\): CodegenTypes\.EventEmitter<.*/\1/p' "$1"
}

rule_strings() {
  node -e '
    const { release, files } = require(process.argv[1]);
    const strings = [release.downloadPath, release.latestDownloadPath, files.status, files.kbtExtension];
    if (strings.some((s) => typeof s !== "string" || s === "")) process.exit(1);
    console.log(strings.join("\n"));
  ' "$1"
}

BUNDLE_CONTROL=$(turbo_module_name "$COMMANDS_SPEC")
readonly BUNDLE_CONTROL
STUB_MARKER=$(stub_message "$INSTALLER_STUB")
readonly STUB_MARKER
[[ -n $STUB_MARKER ]] || fail "no stub message in $INSTALLER_STUB" "$EXIT_CANNOT_CHECK"
[[ -n $BUNDLE_CONTROL ]] || fail "no TurboModule name in $COMMANDS_SPEC" "$EXIT_CANNOT_CHECK"
tools_module=$(turbo_module_name "$TOOLS_SPEC")
[[ -n $tools_module ]] || fail "no TurboModule name in $TOOLS_SPEC" "$EXIT_CANNOT_CHECK"
mapfile -t tools_events < <(event_names "$TOOLS_SPEC")
((${#tools_events[@]})) || fail "no events in $TOOLS_SPEC" "$EXIT_CANNOT_CHECK"
rules=$(rule_strings "$BUNDLE_RULES") || fail "cannot read the release and file names from $BUNDLE_RULES" "$EXIT_CANNOT_CHECK"
mapfile -t rule_names <<<"$rules"
readonly BUNDLE_FORBIDDEN=("$tools_module" "${tools_events[@]}" "${rule_names[@]}")

WORK=$(mktemp -d) || fail "cannot create a work directory" "$EXIT_CANNOT_CHECK"
readonly WORK
trap 'rm -rf "$WORK"' EXIT

unzip -qq -o "$APK" 'classes*.dex' "lib/*/$JNI_LIBRARY" "$JS_BUNDLE" -d "$WORK" 2>/dev/null
shopt -s nullglob
dexes=("$WORK"/classes*.dex)
libraries=("$WORK"/lib/*/"$JNI_LIBRARY")
shopt -u nullglob
((${#dexes[@]})) || fail "no classes*.dex in $APK" "$EXIT_CANNOT_CHECK"
((${#libraries[@]})) || fail "no lib/*/$JNI_LIBRARY in $APK" "$EXIT_CANNOT_CHECK"
[[ -f $WORK/$JS_BUNDLE ]] || fail "no $JS_BUNDLE in $APK" "$EXIT_CANNOT_CHECK"

found=()

holds() {
  grep -aqF -- "$1" "$2"
}

matches() {
  grep -ao"$3" -- "$1" "$2" | sort -u
}

check_file() {
  local file=$1 name=$2 kind=$3 syntax=$4 control pattern match
  shift 4
  while (($#)) && [[ $1 != -- ]]; do
    control=$1
    holds "$control" "$file" ||
      fail "$name lacks $control, which every fdroid build has; cannot tell what it holds" "$EXIT_CANNOT_CHECK"
    shift
  done
  shift
  for pattern in "$@"; do
    while IFS= read -r match; do
      [[ -n $match ]] && found+=("$kind in $name: $match")
    done < <(matches "$pattern" "$file" "$syntax")
  done
}

check_file "$MAPPING" "$MAPPING" class "$REGEX" "$MAPPING_CONTROL" -- "${MAPPING_FORBIDDEN[@]}"
for dex in "${dexes[@]}"; do
  check_file "$dex" "${dex#"$WORK"/}" class "$REGEX" "$DEX_CONTROL" -- "${DEX_FORBIDDEN[@]}"
done
for library in "${libraries[@]}"; do
  check_file "$library" "${library#"$WORK"/}" symbol "$REGEX" "${SO_CONTROLS[@]}" -- "${SO_FORBIDDEN[@]}"
done
check_file "$WORK/$JS_BUNDLE" "$JS_BUNDLE" string "$LITERAL" "$BUNDLE_CONTROL" "$STUB_MARKER" -- "${BUNDLE_FORBIDDEN[@]}"

if ((${#found[@]})); then
  printf '  %s\n' "${found[@]}" >&2
  fail "$APK carries tool download code" "$EXIT_DOWNLOAD_CODE"
fi

echo "check-fdroid-apk: ok — the mapping, ${#dexes[@]} dex, ${#libraries[@]} ${JNI_LIBRARY} and the JS bundle hold no download code"
exit "$EXIT_OK"
