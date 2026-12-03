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
readonly EXIT_NO_MAPPING=4

readonly CLEAN_DEX='dex
035 Lcom/kitbag/corenative/KitbagCorePackage; Lcom/kitbag/corenative/KitbagCommandsModule; Lcom/kitbag/corenative/NativeKitbagToolsSpec;'
readonly JNI_CONTROL=Java_com_kitbag_corenative_KitbagCommandsModule_nativeInstall
readonly CLEAN_SO="ELF $JNI_CONTROL _ZN6kitbag13kitbagInstallERN8facebook3jsi7RuntimeE"
readonly CLEAN_MAPPING='# compiler: R8
com.kitbag.corenative.KitbagCorePackage -> com.kitbag.corenative.KitbagCorePackage:
    1:1:void <init>():9:9 -> <init>
com.kitbag.corenative.KitbagCommandsModule -> a.b:
com.kitbag.corenative.NativeKitbagToolsSpec -> a.c:'
readonly INSTALLER_CLASS='Lcom/kitbag/corenative/tools/ToolInstaller;'
readonly TOOLS_MODULE_CLASS='Lcom/kitbag/corenative/KitbagToolsModule;'
readonly BUNDLE=assets/index.android.bundle
readonly STUB_MARKER='this build has no tool downloads'
readonly CLEAN_BUNDLE="HBC KitbagCommands getEnforcing KitbagLibrary $STUB_MARKER"
readonly TOOLS_MODULE=KitbagTools
readonly INSTALL_EVENT=onToolInstall
readonly DOWNLOAD_PATH=releases/download
readonly STATUS_ASSET=tools-status.json
readonly KBT_ASSET=tool-chords-1.0.0.kbt
readonly HANDOFF_SYMBOL=Java_com_kitbag_corenative_tools_VerifiedToolHandoff_nativeHandOff
readonly EVAL_SYMBOL=_ZN6kitbag15InstallToolEvalERN8facebook3jsi7RuntimeE

PASS=0
FAIL=0

mapping() {
  printf '%s\n' "$2" >"$SCRATCH/$1.txt"
  echo "$SCRATCH/$1.txt"
}

MAPPING=$(mapping clean "$CLEAN_MAPPING")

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
  if [[ ! -e $tree/$BUNDLE ]]; then
    mkdir -p "$(dirname "$tree/$BUNDLE")"
    printf '%s' "$CLEAN_BUNDLE" >"$tree/$BUNDLE"
  fi
  (cd "$tree" && zip -qr "$SCRATCH/$name.apk" .) || exit 1
  echo "$SCRATCH/$name.apk"
}

expect() {
  local name=$1 want_exit=$2 want_text=$3
  shift 3
  local output status problem=""
  output=$(bash "$CHECK" --mapping "$MAPPING" "$@" 2>&1)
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

stripped_cpp=$(apk strippedcpp classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "ELF $JNI_CONTROL")
expect "a library whose C++ symbols are hidden cannot be checked" "$EXIT_CANNOT_CHECK" "kitbagInstall" "$stripped_cpp"

bundle_apk() {
  apk "$1" classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO" "$BUNDLE" "$2"
}

for forbidden in "$TOOLS_MODULE" "$INSTALL_EVENT" "$DOWNLOAD_PATH" "$STATUS_ASSET" "$KBT_ASSET"; do
  named=$(bundle_apk "bundle-${forbidden//\//-}" "$CLEAN_BUNDLE $forbidden")
  expect "a bundle naming $forbidden fails" "$EXIT_DOWNLOAD_CODE" "string in $BUNDLE:" "$named"
done

foreign_bundle=$(bundle_apk foreign-bundle 'HBC KitbagLibrary')
expect "a bundle without KitbagCommands cannot be checked" "$EXIT_CANNOT_CHECK" "KitbagCommands" "$foreign_bundle"

sources() {
  local root="$SCRATCH/sources-$1"
  mkdir -p "$root/packages/core-native/src" "$root/packages/app-shell"
  cp packages/core-native/src/NativeKitbagTools.ts packages/core-native/src/NativeKitbagCommands.ts packages/core-native/src/toolInstaller.fdroid.ts "$root/packages/core-native/src/"
  cp packages/app-shell/tool-bundle-rules.json "$root/packages/app-shell/"
  echo "$root"
}

clean_sources=$(sources clean)
KITBAG_SOURCE_ROOT=$clean_sources expect "a copy of the sources reads the same strings" "$EXIT_OK" "hold no download code" "$clean"

unnamed=$(sources unnamed)
sed -i 's/getEnforcing<Spec>/get<Spec>/' "$unnamed/packages/core-native/src/NativeKitbagTools.ts"
KITBAG_SOURCE_ROOT=$unnamed expect "a tools spec without a module name cannot be checked" "$EXIT_CANNOT_CHECK" "no TurboModule name in" "$clean"

uncontrolled=$(sources uncontrolled)
sed -i 's/getEnforcing<Spec>/get<Spec>/' "$uncontrolled/packages/core-native/src/NativeKitbagCommands.ts"
KITBAG_SOURCE_ROOT=$uncontrolled expect "a commands spec without a module name cannot be checked" "$EXIT_CANNOT_CHECK" "NativeKitbagCommands.ts" "$clean"

eventless=$(sources eventless)
sed -i '/CodegenTypes\.EventEmitter/d' "$eventless/packages/core-native/src/NativeKitbagTools.ts"
KITBAG_SOURCE_ROOT=$eventless expect "a tools spec without events cannot be checked" "$EXIT_CANNOT_CHECK" "no events in" "$clean"

unreadable=$(sources unreadable)
printf '{not json' >"$unreadable/packages/app-shell/tool-bundle-rules.json"
KITBAG_SOURCE_ROOT=$unreadable expect "unreadable bundle rules cannot be checked" "$EXIT_CANNOT_CHECK" "tool-bundle-rules.json" "$clean"

pathless=$(sources pathless)
sed -i '/"downloadPath"/d' "$pathless/packages/app-shell/tool-bundle-rules.json"
KITBAG_SOURCE_ROOT=$pathless expect "bundle rules without a download path cannot be checked" "$EXIT_CANNOT_CHECK" "tool-bundle-rules.json" "$clean"

github_bundle=$(bundle_apk github-bundle 'HBC KitbagCommands KitbagLibrary')
expect "a bundle without the fdroid stubs cannot be checked" "$EXIT_CANNOT_CHECK" "$STUB_MARKER" "$github_bundle"

stubless=$(sources stubless)
sed -i '/^const [A-Z_]* = /d' "$stubless/packages/core-native/src/toolInstaller.fdroid.ts"
KITBAG_SOURCE_ROOT=$stubless expect "an installer stub without its message cannot be checked" "$EXIT_CANNOT_CHECK" "no stub message in" "$clean"

no_bundle=$(apk nobundle classes.dex "$CLEAN_DEX" lib/arm64-v8a/libkitbag_jsi.so "$CLEAN_SO")
zip -qd "$no_bundle" "$BUNDLE" >/dev/null || exit 1
expect "an APK with no JS bundle cannot be checked" "$EXIT_CANNOT_CHECK" "no $BUNDLE" "$no_bundle"

MAPPING=$(mapping installer "$CLEAN_MAPPING
com.kitbag.corenative.tools.ToolInstaller -> a.d:
    void install() -> a")
expect "a renamed tool installer class in the mapping fails" "$EXIT_DOWNLOAD_CODE" "com.kitbag.corenative.tools.ToolInstaller -> a.d:" "$clean"
MAPPING=$(mapping module "$CLEAN_MAPPING
com.kitbag.corenative.KitbagToolsModule\$Installs -> a.e:")
expect "a renamed KitbagToolsModule inner class in the mapping fails" "$EXIT_DOWNLOAD_CODE" "KitbagToolsModule\$Installs" "$clean"
MAPPING=$(mapping member "$CLEAN_MAPPING
    com.kitbag.corenative.tools.ToolInstaller installer -> f")
expect "a member line naming a tool type is not a tool class" "$EXIT_OK" "" "$clean"
MAPPING=$(mapping foreign 'com.example.Other -> a.a:')
expect "a mapping without KitbagCorePackage cannot be checked" "$EXIT_CANNOT_CHECK" "KitbagCorePackage" "$clean"
MAPPING="$SCRATCH/no-mapping.txt"
expect "a missing mapping fails" "$EXIT_NO_MAPPING" "no R8 mapping" "$clean"
MAPPING=$(mapping clean "$CLEAN_MAPPING")

expect "a missing APK is a usage error" "$EXIT_USAGE" "no APK at" "$SCRATCH/missing.apk"
expect "no APK is a usage error" "$EXIT_USAGE" "usage:"
expect "two arguments are a usage error" "$EXIT_USAGE" "usage:" "$clean" "$clean"

no_flag=$(bash "$CHECK" "$clean" 2>&1)
if (($? == EXIT_USAGE)); then
  printf '  ok    %s\n' "no --mapping is a usage error"
  PASS=$((PASS + 1))
else
  printf '  FAIL  %s\n%s\n' "no --mapping is a usage error" "$no_flag"
  FAIL=$((FAIL + 1))
fi

echo
if ((FAIL)); then
  printf 'check-fdroid-apk tests: %d passed, %d FAILED\n' "$PASS" "$FAIL"
  exit 1
fi
printf 'check-fdroid-apk tests: %d passed\n' "$PASS"
