#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_DOWNLOAD_CODE=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3

readonly JNI_LIBRARY=libkitbag_jsi.so
readonly DEX_PRESENT='Lcom/kitbag/corenative/KitbagCorePackage;'
readonly SO_PRESENT=Java_com_kitbag_corenative_KitbagCommandsModule_nativeInstall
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

usage() {
  cat <<USAGE
usage: check-fdroid-apk.sh <apk>

Fails if the fdroid APK carries tool download code: a class from the tools
installer package or KitbagToolsModule in any classes*.dex, or a tool-eval or
tool JNI symbol in ${JNI_LIBRARY}. Each file must also hold a class or symbol
every build has, so an obfuscated dex or a renamed library cannot pass unseen.

exit ${EXIT_OK}  no download code
exit ${EXIT_DOWNLOAD_CODE}  download code found (named above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no dex, no ${JNI_LIBRARY}, a control missing, or no unzip)
exit ${EXIT_USAGE}  usage error
USAGE
}

fail() {
  echo "check-fdroid-apk: FAIL — $1" >&2
  exit "$2"
}

case ${1-} in
  -h | --help)
    usage
    exit "$EXIT_USAGE"
    ;;
esac
if (($# != 1)); then
  usage >&2
  exit "$EXIT_USAGE"
fi
readonly APK=$1
[[ -f $APK ]] || fail "no APK at $APK" "$EXIT_USAGE"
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
  local file=$1 present=$2 kind=$3 name=${1#"$WORK"/}
  shift 3
  holds "$present" "$file" ||
    fail "$name lacks $present, which every build has; cannot tell what it holds" "$EXIT_CANNOT_CHECK"
  local pattern match
  for pattern in "$@"; do
    while IFS= read -r match; do
      [[ -n $match ]] && found+=("$kind in $name: $match")
    done < <(matches "$pattern" "$file")
  done
}

for dex in "${dexes[@]}"; do
  check_file "$dex" "$DEX_PRESENT" class "${DEX_FORBIDDEN[@]}"
done
for library in "${libraries[@]}"; do
  check_file "$library" "$SO_PRESENT" symbol "${SO_FORBIDDEN[@]}"
done

if ((${#found[@]})); then
  printf '  %s\n' "${found[@]}" >&2
  fail "$APK carries tool download code" "$EXIT_DOWNLOAD_CODE"
fi

echo "check-fdroid-apk: ok — ${#dexes[@]} dex and ${#libraries[@]} ${JNI_LIBRARY} hold no download code"
exit "$EXIT_OK"
