#!/bin/bash
# numbers-in-flight.sh against a local origin: main's numbers are listed registry by registry, a block's own numbers
# only (a mark's state, a fleet's calls and another enum in the same file are not), a pull request's new ask, refusal,
# foe type, dice purpose, fleet event, event kind and mark are listed, one already merged into main is not, one adding
# no number is not, a named pull request limits the list, and an origin serving no pull heads says it cannot.
# Exits non-zero naming what failed; check_tools.py runs it.
set -euo pipefail
KIT=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "numbers-in-flight-test: $1" >&2; exit 1; }
git init -q --bare "$T/origin.git"; git init -q "$T/repo"; cd "$T/repo"
git config user.email test@example.invalid; git config user.name test; git remote add origin "$T/origin.git"
mkdir -p crates/protocol/src crates/gear/src crates/foes/src crates/room/src/public
dice() { printf 'pub enum Purpose {\n    Drops = 1,\n    Find = 2_100,\n%b}\npub enum Other {\n    Far = 900,\n}\n' "$1" \
  > crates/gear/src/dice.rs; }
fleet() { printf 'pub const CALL_CAPTAIN: u8 = 1;\n\n/// The kinds of a fleet'"'"'s events.\npub const MUZZLE: u8 = 1;\n%s\n\npub const AFTER: u8 = 99;\n' \
  "$1" > crates/protocol/src/fleet.rs; }
events() { printf 'pub enum Kind {\n    Fissure = 1,\n%b}\npub enum Phase {\n    Won = 2,\n}\n' "$1" > crates/room/src/public/mod.rs; }
marks() { printf '/// What a mark is of.\npub const FISSURE: u8 = 1;\npub const GROWTH: u8 = 2;\n%b/// A state.\npub const RISING: u8 = 7;\n%b' \
  "$1" "$2" > crates/room/src/public/seen.rs; }
dice ''; fleet ''; events ''; marks '' ''
printf 'pub const SPEAK: u8 = 64;\n' > crates/protocol/src/gear_wire.rs
printf 'pub enum Refusal {\n    NoDive = 173,\n}\n' > crates/gear/src/refusal.rs
printf 'pub const RUNNER: u8 = 1;\n' > crates/foes/src/roster.rs
git add -A; git commit -q -m main; git push -q origin HEAD:refs/heads/main
run() { REPO_DIR="$T/repo" bash "$KIT/numbers-in-flight.sh" "$@" 2>&1 || true; }
run | grep -q 'serves no refs/pull' || fail "an origin with no pull heads did not say it cannot list them"
for want in 'main asks: 64' 'main refusals: 173' 'main foe types: 1' 'main dice purposes: 1 2100' 'main fleet events: 1' \
  'main event kinds: 1' 'main marks: 1-2'; do
  run | grep -qx "$want" || fail "main's numbers: no line \"$want\" in: $(run | grep '^main')"
done
git checkout -q -b one
printf 'pub const SPEAK: u8 = 64;\npub const OPEN: u8 = 96;\n' > crates/protocol/src/gear_wire.rs
printf 'pub enum Refusal {\n    NoDive = 173,\n    FoesNear = 184,\n}\n' > crates/gear/src/refusal.rs
printf 'pub const RUNNER: u8 = 1;\npub const WARDEN: u8 = 49;\n' > crates/foes/src/roster.rs
dice '    Craft = 3_600,\n'; fleet 'pub const BLAST: u8 = 21;'; events '    Raid = 2,\n'
marks 'pub const BANNER: u8 = 7;\n' 'pub const SINKING: u8 = 8;\n'
git commit -q -am one; git push -q origin HEAD:refs/pull/1/head
git checkout -q main; git checkout -q -b two
printf 'pub const SPEAK: u8 = 64;\npub const KINDLE: u8 = 92;\n' > crates/protocol/src/gear_wire.rs
git commit -q -am two; git push -q origin HEAD:refs/pull/2/head HEAD:refs/heads/main
git checkout -q main; git checkout -q -b three; printf 'notes\n' > notes.md; git add notes.md
git commit -q -m three; git push -q origin HEAD:refs/pull/3/head
listed=$(run | grep '^#' || true)
[ "$(grep -c . <<<"$listed")" = 1 ] || fail "expected one pull request listed, got: $listed"
grep -qx '#1 asks: 96; refusals: 184; foe types: 49; dice purposes: 3600; fleet events: 21; event kinds: 2; marks: 7' \
  <<<"$listed" || fail "pull request 1's numbers: $listed"
named=$(run 3)
grep -q '^numbers-in-flight: 1 pull' <<<"$named" && ! grep -q '^#' <<<"$named" ||
  fail "naming a pull request did not read it alone: $named"
echo "numbers-in-flight-test: ok"
