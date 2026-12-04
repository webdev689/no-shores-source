#!/bin/bash
# Hands a cargo-free worker or read-only reviewer every built output the page's and server's tests read, from a
# checkout that built them (the main checkout by default), so it can run a test without building: the packages, the
# generated messages and client/public linked; target/protocol, target/room-wasm and the WebAssembly copied into a
# target/ of the worktree's own (never a link: a build in the worktree would write into the other checkout's).
# Then every target/ file a test names must be there: it fails naming each one missing (build it in the source
# checkout with `npm run -s fixtures`, then run this again).
# usage: bash page-worker-setup.sh <worktree> [<built checkout>]
set -u
WT=$(cd "${1:?usage: page-worker-setup.sh <worktree> [<built checkout>]}" && pwd) || exit 2
FROM=${2:-$(dirname "$(git -C "$WT" rev-parse --path-format=absolute --git-common-dir)")}
FROM=$(cd "$FROM" && pwd) || exit 2
[ "$FROM" != "$WT" ] || { echo "page-worker-setup: $WT is the built checkout itself" >&2; exit 2; }
[ ! -L "$WT/target" ] || { echo "page-worker-setup: $WT/target is a link; remove it first (rm $WT/target)" >&2; exit 2; }
for d in node_modules generated client/public; do
  [ -e "$WT/$d" ] || [ ! -e "$FROM/$d" ] || ln -s "$FROM/$d" "$WT/$d"
done
mkdir -p "$WT/target/wasm32-unknown-unknown/release"
for d in protocol room-wasm; do
  [ ! -d "$FROM/target/$d" ] || { rm -rf "$WT/target/$d" && cp -a "$FROM/target/$d" "$WT/target/$d"; }
done
for f in "$FROM"/target/wasm32-unknown-unknown/release/*.wasm; do
  [ ! -f "$f" ] || cp -p "$f" "$WT/target/wasm32-unknown-unknown/release/"
done
# The target/ files the tests name: each literal path ending in a file name.
missing=$(cd "$WT" && git grep -h -o -E "target/(protocol|room-wasm|wasm32-unknown-unknown/release)/[A-Za-z0-9_.-]+\.(json|bin|wasm)" \
  -- 'client/*.test.ts' 'server/*.test.ts' 'client/*.ts' 'server/*.ts' | sort -u | while read -r f; do [ -e "$f" ] || echo "$f"; done)
[ -z "$missing" ] || { echo "page-worker-setup: still missing in $WT (built in $FROM?): $(echo $missing)" >&2; exit 1; }
echo "page-worker-setup: $WT holds $FROM's built outputs"
