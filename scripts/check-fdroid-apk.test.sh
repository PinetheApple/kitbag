#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

readonly CHECK=scripts/check-fdroid-apk.sh
SCRATCH=$(mktemp -d) || exit 1
readonly SCRATCH
trap 'rm -rf "$SCRATCH"' EXIT

readonly EXIT_OK=0
readonly EXIT_DOWNLOAD_CODE=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3

readonly CLEAN_DEX='dex
035 Lcom/kitbag/corenative/KitbagCorePackage; Lcom/kitbag/corenative/KitbagCommandsModule; Lcom/kitbag/corenative/NativeKitbagToolsSpec;'
readonly CLEAN_SO='ELF Java_com_kitbag_corenative_KitbagCommandsModule_nativeInstall kitbagInstall'
readonly INSTALLER_CLASS='Lcom/kitbag/corenative/tools/ToolInstaller;'
readonly TOOLS_MODULE_CLASS='Lcom/kitbag/corenative/KitbagToolsModule;'
readonly HANDOFF_SYMBOL=Java_com_kitbag_corenative_tools_VerifiedToolHandoff_nativeHandOff
readonly EVAL_SYMBOL=_ZN6kitbag15InstallToolEvalERN8facebook3jsi7RuntimeE

PASS=0
FAIL=0

apk() {
  local name=$1
  shift
  local tree="$SCRATCH/tree-$name" entry
  mkdir -p "$tree"
  while (($#)); do
    entry=$1
    mkdir -p "$(dirname "$tree/$entry")"
    printf '%s' "$2" >"$tree/$entry"
    shift 2
  done
  (cd "$tree" && zip -qr "$SCRATCH/$name.apk" .) || exit 1
  echo "$SCRATCH/$name.apk"
}

expect() {
  local name=$1 want_exit=$2 want_text=$3
  shift 3
  local output status problem=""
  output=$(bash "$CHECK" "$@" 2>&1)
  status=$?
  ((status == want_exit)) || problem="exit $status, wanted $want_exit"
  [[ -z $want_text || $output == *"$want_text"* ]] || problem+=" output missing '$want_text'"
  if [[ -n $problem ]]; then
    printf '  FAIL  %s:%s\n%s\n' "$name" "$problem" "${output//$'\n'/$'\n'    }"
    FAIL=$((FAIL + 1))
  else
    printf '  ok    %s\n' "$name"
    PASS=$((PASS + 1))
  fi
}

clean=$(apk clean classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO" lib/x86_64/libkitbag_jsi.so "$CLEAN_SO")
expect "a clean fdroid APK passes" "$EXIT_OK" "hold no download code" "$clean"

installer=$(apk installer classes.dex "$CLEAN_DEX $INSTALLER_CLASS" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
expect "the tool installer class fails" "$EXIT_DOWNLOAD_CODE" "$INSTALLER_CLASS" "$installer"

module=$(apk module classes.dex "$CLEAN_DEX $TOOLS_MODULE_CLASS" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
expect "KitbagToolsModule fails" "$EXIT_DOWNLOAD_CODE" "$TOOLS_MODULE_CLASS" "$module"

multidex=$(apk multidex classes.dex "$CLEAN_DEX" classes2.dex "$CLEAN_DEX $INSTALLER_CLASS" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
expect "an installer class in classes2.dex fails" "$EXIT_DOWNLOAD_CODE" "classes2.dex" "$multidex"

handoff=$(apk handoff classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO" lib/x86_64/libkitbag_jsi.so "$CLEAN_SO $HANDOFF_SYMBOL")
expect "a tool JNI export in one ABI's library fails" "$EXIT_DOWNLOAD_CODE" "lib/x86_64/libkitbag_jsi.so: $HANDOFF_SYMBOL" "$handoff"

eval_symbol=$(apk eval classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO $EVAL_SYMBOL")
expect "the tool-eval installer symbol fails" "$EXIT_DOWNLOAD_CODE" "InstallToolEval" "$eval_symbol"

obfuscated=$(apk obfuscated classes.dex 'dex
035 La/b; Lc/d;' lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
expect "a dex without KitbagCorePackage cannot be checked" "$EXIT_CANNOT_CHECK" "KitbagCorePackage" "$obfuscated"

stripped=$(apk stripped classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so 'ELF')
expect "a library without the install export cannot be checked" "$EXIT_CANNOT_CHECK" "nativeInstall" "$stripped"

no_dex=$(apk nodex lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
expect "an APK with no dex cannot be checked" "$EXIT_CANNOT_CHECK" "no classes*.dex" "$no_dex"

no_so=$(apk noso classes.dex "$CLEAN_DEX")
expect "an APK with no libkitbag_jsi.so cannot be checked" "$EXIT_CANNOT_CHECK" "libkitbag_jsi.so" "$no_so"

expect "a missing APK is a usage error" "$EXIT_USAGE" "no APK at" "$SCRATCH/missing.apk"
expect "no argument is a usage error" "$EXIT_USAGE" "usage:"
expect "two arguments are a usage error" "$EXIT_USAGE" "usage:" "$clean" "$clean"

echo
if ((FAIL)); then
  printf 'check-fdroid-apk tests: %d passed, %d FAILED\n' "$PASS" "$FAIL"
  exit 1
fi
printf 'check-fdroid-apk tests: %d passed\n' "$PASS"
