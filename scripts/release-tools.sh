#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_REJECTED=1
readonly EXIT_NO_KEY=2
readonly EXIT_USAGE=3
readonly EXIT_BUILD_FAILED=4
readonly EXIT_SIGN_FAILED=5
readonly EXIT_UNSIGNED_STATUS=6
readonly SIGN_TOOLS_NO_KEY=2

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
ROOT=$(cd "$SCRIPTS/.." && pwd)
readonly ROOT
readonly APP_SHELL="$ROOT/packages/app-shell"
readonly CLI="$APP_SHELL/src/toolBuild/cli.ts"
readonly RULES="$APP_SHELL/tool-bundle-rules.json"
readonly SIG_SUFFIX=.sig

usage() {
  cat <<USAGE
usage: release-tools.sh --out DIR [--release] [--host-version X.Y.Z] [--keys FILE]
                        [--status FILE] [--packages DIR]
       release-tools.sh --embed ASSETS_DIR DIR

Builds every downloadable tool package in --packages (none is an empty set),
signs the bundles and the index with TOOLS_SIGNING_KEY (base64 of the PEM) as
TOOLS_SIGNING_KEY_ID, gates the set with tools-gate.sh, then stages the release
assets in DIR, which must be new or empty: the index and its signature, every
.kbt, and the status file and its signature, named by tool-bundle-rules.json.
The status file's signature is <status>${SIG_SUFFIX}, made offline with the
revocation key (docs/research/plugin-delivery-design.md 4.5).

--embed copies the staged index and its signature from DIR into ASSETS_DIR.

--release       gate as a release: no test- key pinned or signing
--host-version  the host release (default: version.sh current)
--keys          the pin file (default: the github source set's)
--status        the status file (default: tools/status.json)
--packages      where the tool packages are (default: packages)

exit ${EXIT_OK}  staged (or embedded)
exit ${EXIT_REJECTED}  the gate rejected the set (each problem above)
exit ${EXIT_NO_KEY}  no usable signing key
exit ${EXIT_USAGE}  usage error
exit ${EXIT_BUILD_FAILED}  a tool did not build
exit ${EXIT_SIGN_FAILED}  signing failed
exit ${EXIT_UNSIGNED_STATUS}  the status file has no signature
USAGE
}

fail() {
  echo "release-tools: FAIL — $1" >&2
  exit "$2"
}

need_value() {
  [[ -n ${2-} ]] || fail "$1 needs a value" "$EXIT_USAGE"
}

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$RULES" "$1"
}

embed() {
  local assets=$1 staged=$2 name
  [[ -d $assets ]] || fail "no such directory: $assets" "$EXIT_USAGE"
  for name in "$(rule index)" "$(rule indexSig)"; do
    [[ -f $staged/$name ]] || fail "no $name in $staged" "$EXIT_USAGE"
    cp "$staged/$name" "$assets/$name" || fail "cannot copy $name into $assets" "$EXIT_USAGE"
  done
  echo "release-tools: ok — embedded the signed index in $assets"
  exit "$EXIT_OK"
}

out=""
embed_dir=""
release=()
host_version=""
keys="$APP_SHELL/android/app/src/github/assets/$(rule keyPins)"
status="$ROOT/tools/status.json"
packages="$ROOT/packages"
args=()
while (($#)); do
  case $1 in
    --out | --embed | --host-version | --keys | --status | --packages)
      need_value "$@"
      case $1 in
        --out) out=$2 ;;
        --embed) embed_dir=$2 ;;
        --host-version) host_version=$2 ;;
        --keys) keys=$2 ;;
        --status) status=$2 ;;
        --packages) packages=$2 ;;
      esac
      shift
      ;;
    --release) release=(--release) ;;
    -h | --help)
      usage
      exit "$EXIT_USAGE"
      ;;
    -*) fail "unknown option $1" "$EXIT_USAGE" ;;
    *) args+=("$1") ;;
  esac
  shift
done

if [[ -n $embed_dir ]]; then
  ((${#args[@]} == 1)) || fail "--embed needs the staged directory" "$EXIT_USAGE"
  embed "$embed_dir" "${args[0]}"
fi
if ((${#args[@]} != 0)) || [[ -z $out ]]; then
  usage >&2
  exit "$EXIT_USAGE"
fi
[[ ! -e $out || -d $out ]] || fail "$out is not a directory" "$EXIT_USAGE"
[[ ! -d $out || -z $(ls -A "$out") ]] || fail "$out is not empty" "$EXIT_USAGE"
[[ -d $packages ]] || fail "no such directory: $packages" "$EXIT_USAGE"
[[ -n ${TOOLS_SIGNING_KEY-} && -n ${TOOLS_SIGNING_KEY_ID-} ]] ||
  fail "TOOLS_SIGNING_KEY and TOOLS_SIGNING_KEY_ID must both be set" "$EXIT_NO_KEY"
readonly STATUS_SIG="$status$SIG_SUFFIX"
[[ -f $STATUS_SIG ]] ||
  fail "no $STATUS_SIG: the owner signs $status offline with the revocation key" "$EXIT_UNSIGNED_STATUS"

if [[ -z $host_version ]]; then
  host_version=$("$SCRIPTS/version.sh" current) || fail "version.sh current failed" "$EXIT_USAGE"
fi

umask 077
WORK=$(mktemp -d) || fail "cannot create a work directory" "$EXIT_BUILD_FAILED"
readonly WORK
trap 'rm -rf "$WORK"' EXIT
readonly SET="$WORK/tools"
mkdir "$SET" || fail "cannot create $SET" "$EXIT_BUILD_FAILED"

tools=$(node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$CLI" downloadable "$packages") ||
  fail "cannot list the downloadable tools in $packages" "$EXIT_BUILD_FAILED"
while IFS= read -r tool; do
  [[ -n $tool ]] || continue
  "$SCRIPTS/build-tool.sh" --out "$SET" --host-version "$host_version" "$tool" ||
    fail "could not build $tool" "$EXIT_BUILD_FAILED"
done <<<"$tools"

"$SCRIPTS/sign-tools.sh" --host-version "$host_version" "$SET"
signed=$?
((signed == SIGN_TOOLS_NO_KEY)) && fail "TOOLS_SIGNING_KEY is not a usable key" "$EXIT_NO_KEY"
((signed == EXIT_OK)) || fail "could not sign the tool set" "$EXIT_SIGN_FAILED"

"$SCRIPTS/tools-gate.sh" --keys "$keys" --status "$status" --status-sig "$STATUS_SIG" \
  --host-version "$host_version" ${release[@]+"${release[@]}"} "$SET" ||
  fail "the tool set is not fit to ship" "$EXIT_REJECTED"

mkdir -p "$out" || fail "cannot create $out" "$EXIT_USAGE"
cp "$SET/$(rule index)" "$SET/$(rule indexSig)" "$out/" &&
  cp "$status" "$out/$(rule status)" &&
  cp "$STATUS_SIG" "$out/$(rule statusSig)" ||
  fail "cannot stage the release assets in $out" "$EXIT_BUILD_FAILED"
shopt -s nullglob
kbts=("$SET"/*"$(rule kbtExtension)")
((${#kbts[@]} == 0)) || cp "${kbts[@]}" "$out/" || fail "cannot stage the bundles in $out" "$EXIT_BUILD_FAILED"

echo "release-tools: ok — staged ${#kbts[@]} tool(s), the signed index and the signed status in $out (host $host_version)"
exit "$EXIT_OK"
