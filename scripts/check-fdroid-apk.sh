#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_DOWNLOAD_CODE=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3
readonly EXIT_NO_MAPPING=4

readonly JNI_LIBRARY=libkitbag_jsi.so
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
name, whatever R8 renamed it to) or in any classes*.dex, or a tool-eval or
tool JNI symbol in ${JNI_LIBRARY}. Each file must also hold a class or symbol
every build has, so an obfuscated dex, a hidden-visibility library or a
mapping from another build cannot pass unseen.

--mapping  the R8 mapping of the same build
           (app/build/outputs/mapping/fdroidRelease/mapping.txt)

exit ${EXIT_OK}  no download code
exit ${EXIT_DOWNLOAD_CODE}  download code found (named above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no dex, no ${JNI_LIBRARY}, a control missing, or no unzip)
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

WORK=$(mktemp -d) || fail "cannot create a work directory" "$EXIT_CANNOT_CHECK"
readonly WORK
trap 'rm -rf "$WORK"' EXIT

unzip -qq -o "$APK" 'classes*.dex' "lib/*/$JNI_LIBRARY" -d "$WORK" 2>/dev/null
shopt -s nullglob
dexes=("$WORK"/classes*.dex)
libraries=("$WORK"/lib/*/"$JNI_LIBRARY")
shopt -u nullglob
((${#dexes[@]})) || fail "no classes*.dex in $APK" "$EXIT_CANNOT_CHECK"
((${#libraries[@]})) || fail "no lib/*/$JNI_LIBRARY in $APK" "$EXIT_CANNOT_CHECK"

found=()

holds() {
  grep -aqF -- "$1" "$2"
}

matches() {
  grep -aoE -- "$1" "$2" | sort -u
}

check_file() {
  local file=$1 name=$2 kind=$3 control pattern match
  shift 3
  while (($#)) && [[ $1 != -- ]]; do
    control=$1
    holds "$control" "$file" ||
      fail "$name lacks $control, which every build has; cannot tell what it holds" "$EXIT_CANNOT_CHECK"
    shift
  done
  shift
  for pattern in "$@"; do
    while IFS= read -r match; do
      [[ -n $match ]] && found+=("$kind in $name: $match")
    done < <(matches "$pattern" "$file")
  done
}

check_file "$MAPPING" "$MAPPING" class "$MAPPING_CONTROL" -- "${MAPPING_FORBIDDEN[@]}"
for dex in "${dexes[@]}"; do
  check_file "$dex" "${dex#"$WORK"/}" class "$DEX_CONTROL" -- "${DEX_FORBIDDEN[@]}"
done
for library in "${libraries[@]}"; do
  check_file "$library" "${library#"$WORK"/}" symbol "${SO_CONTROLS[@]}" -- "${SO_FORBIDDEN[@]}"
done

if ((${#found[@]})); then
  printf '  %s\n' "${found[@]}" >&2
  fail "$APK carries tool download code" "$EXIT_DOWNLOAD_CODE"
fi

echo "check-fdroid-apk: ok — the mapping, ${#dexes[@]} dex and ${#libraries[@]} ${JNI_LIBRARY} hold no download code"
exit "$EXIT_OK"
