#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git init -q "$tmp/upstream"
git -C "$tmp/upstream" fetch --quiet --depth=1 https://github.com/beilunyang/openhongguo.git cac5dbc0e1150c0f93e309d8de68bb483f50f499
git -C "$tmp/upstream" checkout --quiet --detach FETCH_HEAD
test "$(git -C "$tmp/upstream" rev-parse HEAD)" = cac5dbc0e1150c0f93e309d8de68bb483f50f499
export GOTOOLCHAIN=go1.23.12
mkdir -p "$root/wasm"
cd "$tmp/upstream"
GOOS=js GOARCH=wasm go build -trimpath -ldflags="-s -w" -o "$root/wasm/openhongguo.wasm" ./bindings/node/wasm
shim="$root/vendor/go1.23.12/wasm_exec.js"
test "$(git hash-object "$shim")" = bc6f210242824c25b5ee619afa507767b6e587be
cp "$shim" "$root/wasm/wasm_exec.js"
echo "GO_WASM_SHIM_OK version=go1.23.12"
test "$(wc -c < "$root/wasm/openhongguo.wasm")" -lt 67108864
echo "WASM_BUILD_OK bytes=$(wc -c < "$root/wasm/openhongguo.wasm")"
