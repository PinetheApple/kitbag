#!/usr/bin/env bash
set -uo pipefail

readonly EXIT_OK=0
readonly EXIT_REJECTED=1
readonly EXIT_CANNOT_CHECK=2
readonly EXIT_USAGE=3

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
usage: check-tool-status.sh [--keys FILE] [--status FILE]

Checks, with no secret, that the status file and <status>${SIG_SUFFIX} verify with a
revocation key pinned in --keys that the status does not revoke, and that its
issuedAt is not ahead of now. While <status>${SIG_SUFFIX} does not exist it skips and
says so: the owner signs the status offline (docs/research/plugin-delivery-design.md 4.5).

--keys    the pin file (default: the github source set's)
--status  the status file (default: tools/status.json)

exit ${EXIT_OK}  verified, or skipped for want of a signature
exit ${EXIT_REJECTED}  the status or its signature failed a check (each listed above)
exit ${EXIT_CANNOT_CHECK}  cannot check (no node)
exit ${EXIT_USAGE}  usage error
USAGE
}

fail() {
  echo "check-tool-status: FAIL — $1" >&2
  exit "$2"
}

rule() {
  node -e 'process.stdout.write(require(process.argv[1]).files[process.argv[2]])' "$RULES" "$1"
}

command -v node >/dev/null || fail "node not found" "$EXIT_CANNOT_CHECK"
keys="$APP_SHELL/android/app/src/github/assets/$(rule keyPins)"
status="$ROOT/tools/status.json"
while (($#)); do
  case $1 in
    --keys | --status)
      [[ -n ${2-} ]] || fail "$1 needs a value" "$EXIT_USAGE"
      case $1 in
        --keys) keys=$2 ;;
        --status) status=$2 ;;
      esac
      shift
      ;;
    -h | --help)
      usage
      exit "$EXIT_USAGE"
      ;;
    *) fail "unknown argument $1" "$EXIT_USAGE" ;;
  esac
  shift
done

[[ -r $keys ]] || fail "cannot read the pin file $keys" "$EXIT_USAGE"
[[ -r $status ]] || fail "cannot read the status file $status" "$EXIT_USAGE"
readonly STATUS_SIG="$status$SIG_SUFFIX"
if [[ ! -f $STATUS_SIG ]]; then
  echo "check-tool-status: skipped — no $STATUS_SIG yet; the release job fails until the owner commits one"
  exit "$EXIT_OK"
fi

node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$CLI" status --keys "$keys" --status-sig "$STATUS_SIG" "$status" ||
  fail "$status is not signed fit to ship (each problem above)" "$EXIT_REJECTED"

echo "check-tool-status: ok — $status verified against $keys"
exit "$EXIT_OK"
