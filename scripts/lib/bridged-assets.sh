BRIDGE_CLI="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/packages/app-shell/src/toolBuild/cli.ts"
readonly BRIDGE_CLI

read_bridged_assets() {
  local index=$1 bridge=$2 today=$3 listed
  listed=$(env -u TOOLS_SIGNING_KEY -u TOOLS_SIGNING_KEY_ID node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON \
    "$BRIDGE_CLI" bridged --index "$index" ${today:+--today "$today"} "$bridge") || return 1
  mapfile -t BRIDGED_ASSETS < <(printf '%s' "$listed" | sed '/^$/d')
}
