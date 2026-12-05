#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_REJECTED=1
readonly EXIT_NO_KEY=2
readonly EXIT_USAGE=3
readonly EXIT_BUILD_FAILED=4
readonly EXIT_SIGN_FAILED=5
readonly EXIT_UNSIGNED_STATUS=6
readonly EXIT_CANNOT_RUN=7
readonly EXIT_BRIDGE=8

SCRIPTS=$(cd "$(dirname "$0")" && pwd)
readonly SCRIPTS
ROOT=$(cd "$SCRIPTS/.." && pwd)
readonly ROOT
readonly APP_SHELL="$ROOT/packages/app-shell"
readonly CLI="$APP_SHELL/src/toolBuild/cli.ts"
readonly RULES="$APP_SHELL/tool-bundle-rules.json"
readonly GITHUB_ASSETS="$APP_SHELL/android/app/src/github/assets"
readonly BRIDGE="$APP_SHELL/tool-bridge.json"
readonly SIG_SUFFIX=.sig
source "$SCRIPTS/lib/tool-signing-key.sh"

usage() {
  cat <<USAGE
usage: release-tools.sh --out DIR [--release] [--host-version X.Y.Z] [--keys FILE]
                        [--status FILE] [--packages DIR]
       release-tools.sh --embed [--assets DIR] [--bridge FILE] [--today YYYY-MM-DD] STAGED

Builds every downloadable tool package in --packages (none is an empty set),
signs the bundles and the index with TOOLS_SIGNING_KEY (base64 of the PEM) as
TOOLS_SIGNING_KEY_ID, gates the set with tools-gate.sh, then stages the release
assets in DIR, which must be new or empty: the index and its signature, every
.kbt, and the status file and its signature, named by tool-bundle-rules.json.
The status file's signature is <status>${SIG_SUFFIX}, made offline with the
revocation key (docs/research/plugin-delivery-design.md 4.5). Only signing
sees the key: the builds and the gate run without it in their environment.

--embed copies the index and its signature from STAGED into --assets (default:
the github source set's assets, ${GITHUB_ASSETS#"$ROOT/"}), with the .kbt of
every tool --bridge (default: ${BRIDGE#"$ROOT/"}) bridges on --today (default:
today, UTC), replacing any .kbt already there.

--release       gate as a release: no test- key pinned or signing
--host-version  the host release (default: version.sh current)
--keys          the pin file (default: the github source set's)
--status        the status file (default: tools/status.json)
--packages      where the tool packages are (default: packages)

exit ${EXIT_OK}  staged (or embedded)
exit ${EXIT_REJECTED}  the gate rejected the set (each problem above)
exit ${EXIT_NO_KEY}  TOOLS_SIGNING_KEY or its id is unset, or the key is not ECDSA P-256
exit ${EXIT_USAGE}  usage error: a bad option, a missing directory or staged file, or a non-empty DIR
exit ${EXIT_BUILD_FAILED}  a tool did not build, or the tool packages could not be listed
exit ${EXIT_SIGN_FAILED}  signing failed
exit ${EXIT_UNSIGNED_STATUS}  the status file has no signature
exit ${EXIT_CANNOT_RUN}  cannot run: version.sh failed, or creating or copying into a directory failed
exit ${EXIT_BRIDGE}  --embed: the bridge file is malformed, or bridges a tool the staged index does not list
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

keyless() {
  env -u TOOLS_SIGNING_KEY -u TOOLS_SIGNING_KEY_ID "$@"
}

bridged_assets() {
  keyless node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$CLI" bridged --index "$1" \
    ${today:+--today "$today"} "$bridge"
}

embed() {
  local assets=$1 staged=$2 name listed
  local -a bundles stale
  [[ -d $assets ]] || fail "no such directory: $assets" "$EXIT_USAGE"
  for name in "$(rule index)" "$(rule indexSig)"; do
    [[ -f $staged/$name ]] || fail "no $name in $staged" "$EXIT_USAGE"
  done
  listed=$(bridged_assets "$staged/$(rule index)") || fail "cannot tell which tools $bridge bridges" "$EXIT_BRIDGE"
  mapfile -t bundles < <(printf '%s' "$listed" | sed '/^$/d')
  for name in ${bundles[@]+"${bundles[@]}"}; do
    [[ -f $staged/$name ]] || fail "no $name in $staged" "$EXIT_USAGE"
  done
  shopt -s nullglob
  stale=("$assets"/*"$(rule kbtExtension)")
  ((${#stale[@]} == 0)) || rm -f "${stale[@]}" || fail "cannot clear the old bundles in $assets" "$EXIT_CANNOT_RUN"
  for name in "$(rule index)" "$(rule indexSig)" ${bundles[@]+"${bundles[@]}"}; do
    cp "$staged/$name" "$assets/$name" || fail "cannot copy $name into $assets" "$EXIT_CANNOT_RUN"
  done
  echo "release-tools: ok — embedded the signed index and ${#bundles[@]} bridged tool(s) in $assets"
  exit "$EXIT_OK"
}

out=""
embed=false
assets=$GITHUB_ASSETS
bridge=$BRIDGE
today=""
release=()
host_version=""
keys="$GITHUB_ASSETS/$(rule keyPins)"
status="$ROOT/tools/status.json"
packages="$ROOT/packages"
args=()
while (($#)); do
  case $1 in
    --out | --assets | --bridge | --today | --host-version | --keys | --status | --packages)
      need_value "$@"
      case $1 in
        --out) out=$2 ;;
        --assets) assets=$2 ;;
        --bridge) bridge=$2 ;;
        --today) today=$2 ;;
        --host-version) host_version=$2 ;;
        --keys) keys=$2 ;;
        --status) status=$2 ;;
        --packages) packages=$2 ;;
      esac
      shift
      ;;
    --embed) embed=true ;;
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

if [[ $embed == true ]]; then
  ((${#args[@]} == 1)) || fail "--embed needs the staged directory" "$EXIT_USAGE"
  embed "$assets" "${args[0]}"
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
is_p256_private_key <(env_signing_key_pem) ||
  fail "TOOLS_SIGNING_KEY is not an ECDSA P-256 private key" "$EXIT_NO_KEY"

if [[ -z $host_version ]]; then
  host_version=$(keyless "$SCRIPTS/version.sh" current) || fail "version.sh current failed" "$EXIT_CANNOT_RUN"
fi

umask 077
WORK=$(mktemp -d) || fail "cannot create a work directory" "$EXIT_CANNOT_RUN"
readonly WORK
trap 'rm -rf "$WORK"' EXIT
readonly SET="$WORK/tools"
mkdir "$SET" || fail "cannot create $SET" "$EXIT_CANNOT_RUN"

tools=$(keyless node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$CLI" downloadable "$packages") ||
  fail "cannot list the downloadable tools in $packages" "$EXIT_BUILD_FAILED"
while IFS= read -r tool; do
  [[ -n $tool ]] || continue
  keyless "$SCRIPTS/build-tool.sh" --out "$SET" --host-version "$host_version" "$tool" ||
    fail "could not build $tool" "$EXIT_BUILD_FAILED"
done <<<"$tools"

"$SCRIPTS/sign-tools.sh" --host-version "$host_version" "$SET" ||
  fail "could not sign the tool set" "$EXIT_SIGN_FAILED"

keyless "$SCRIPTS/tools-gate.sh" --keys "$keys" --status "$status" --status-sig "$STATUS_SIG" \
  --host-version "$host_version" ${release[@]+"${release[@]}"} "$SET" ||
  fail "the tool set is not fit to ship" "$EXIT_REJECTED"

mkdir -p "$out" || fail "cannot create $out" "$EXIT_CANNOT_RUN"
cp "$SET/$(rule index)" "$SET/$(rule indexSig)" "$out/" &&
  cp "$status" "$out/$(rule status)" &&
  cp "$STATUS_SIG" "$out/$(rule statusSig)" ||
  fail "cannot stage the release assets in $out" "$EXIT_CANNOT_RUN"
shopt -s nullglob
kbts=("$SET"/*"$(rule kbtExtension)")
((${#kbts[@]} == 0)) || cp "${kbts[@]}" "$out/" || fail "cannot stage the bundles in $out" "$EXIT_CANNOT_RUN"

echo "release-tools: ok — staged ${#kbts[@]} tool(s), the signed index and the signed status in $out (host $host_version)"
exit "$EXIT_OK"
