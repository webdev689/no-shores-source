#!/bin/bash
# The explicit numbers main holds and each pull request's head adds over it, registry by registry: asks (`pub const`
# in crates/protocol/src/*wire*.rs), refusals (crates/gear/src/refusal.rs), foe types (crates/foes/src/roster.rs), dice
# purposes (crates/gear/src/dice.rs), fleet events (crates/protocol/src/fleet.rs), event kinds and the marks the page
# draws of them (crates/room/src/public). Run it before taking a new number: two branches that take one at once merge
# with no conflict, and a registry's distinct-values test fires only once both share a tree. Git alone: it fetches
# refs/pull/*/head, which GitHub serves. Git cannot tell an open pull request from a closed one, so a closed head never
# merged shows too; a head already in main does not. Name pull requests to read only those.
# usage: bash numbers-in-flight.sh [number...]
set -euo pipefail
cd "${REPO_DIR:-$(git rev-parse --show-toplevel)}"
git fetch -q --no-tags origin '+refs/heads/main:refs/remotes/origin/main' ||
  { echo "numbers-in-flight: origin's main cannot be fetched" >&2; exit 1; }
git fetch -q --no-tags origin '+refs/pull/*/head:refs/remotes/origin/pull/*' 2>/dev/null || true
const='^pub const [A-Z_]+: u8 = ([0-9]+);.*'
variant='^[[:space:]]+[A-Z][A-Za-z]* = ([0-9_]+),.*'
# Each registry: its name, its files, the line its block follows and the line that ends it (none: the whole file), and
# the pattern whose one group is a number.
registries=(
  "asks|crates/protocol/src/*wire*.rs|||$const"
  "refusals|crates/gear/src/refusal.rs|||$variant"
  "foe types|crates/foes/src/roster.rs|||$const"
  "dice purposes|crates/gear/src/dice.rs|^pub enum Purpose|^}|$variant"
  "fleet events|crates/protocol/src/fleet.rs|kinds of a fleet's events|^$|$const"
  "event kinds|crates/room/src/public/mod.rs|^pub enum Kind|^}|$variant"
  "marks|crates/room/src/public/seen.rs|What a mark is of|^///|$const"
)
# values <commit> <registry>: the registry's numbers at the commit, one a line, sorted.
values() {
  local name files from to pattern
  IFS='|' read -r name files from to pattern <<<"$2"
  { git grep -h -E '' "$1" -- "$files" || true; } |
    awk -v from="$from" -v to="$to" 'BEGIN { on = from == "" } on && to != "" && $0 ~ to { on = 0 } on { print }
      !on && from != "" && $0 ~ from { on = 1 }' | sed -nE "s/$pattern/\1/p" | tr -d _ | sort -n -u
}
# Runs of numbers folded: 1 2 3 7 -> 1-3 7.
runs() { awk 'NR > 1 && $1 == last + 1 { last = $1; next } { if (NR > 1) printf "%s ", (first == last ? first : first "-" last)
  first = last = $1 } END { if (NR) print (first == last ? first : first "-" last) }'; }
for registry in "${registries[@]}"; do
  echo "main ${registry%%|*}: $(values origin/main "$registry" | runs)"
done
pulls=$(git for-each-ref --format='%(refname:strip=4)' refs/remotes/origin/pull | sort -n)
if [ -z "$pulls" ]; then
  echo "numbers-in-flight: origin serves no refs/pull/*/head, so the pull requests' numbers cannot be listed" >&2
  exit 1
fi
read=0
for pull in $pulls; do
  [ $# -eq 0 ] || [[ " $* " == *" $pull "* ]] || continue
  head=refs/remotes/origin/pull/$pull
  # Already in main, or a history of its own with nothing in common: nothing it adds is in flight.
  git merge-base --is-ancestor "$head" origin/main && continue
  base=$(git merge-base origin/main "$head") || continue
  read=$((read + 1)); line=
  for registry in "${registries[@]}"; do
    added=$(comm -13 <(values "$base" "$registry" | sort) <(values "$head" "$registry" | sort) | sort -n | tr '\n' ' ')
    [ -z "$added" ] || line="$line; ${registry%%|*}: ${added% }"
  done
  [ -z "$line" ] || echo "#$pull ${line#; }"
done
echo "numbers-in-flight: $read pull request head(s) not in main read; each above adds numbers"
