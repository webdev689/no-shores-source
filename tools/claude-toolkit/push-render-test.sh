#!/usr/bin/env bash
# Self-check for the push guard's render requests: in a scratch clone holding this checkout's figures workflow and its
# job planner, a branch's push that changes tools/forge/figures-request.txt is refused, the refusal naming the runner,
# the jobs and the minutes; ALLOW_RENDER=1 lets it through; a request that is main's own, as a merge of main brings
# it, passes. The quick checks are stood in for by a cargo that does nothing.
set -eu
top="$(cd "$(dirname "$0")/../.." && pwd)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/bin" && printf '#!/bin/sh\nexit 0\n' >"$tmp/bin/cargo" && chmod +x "$tmp/bin/cargo"
export PATH="$tmp/bin:$PATH" CLAUDECODE=
git init -q --bare -b main "$tmp/origin.git"
git clone -q "$tmp/origin.git" "$tmp/w" 2>/dev/null
cd "$tmp/w"
git config user.email test@example.invalid
git config user.name test
git config push.negotiate false
cp "$top/tools/claude-toolkit/git-hooks/pre-push" .git/hooks/pre-push && chmod +x .git/hooks/pre-push
mkdir -p .github/workflows tools/forge
cp "$top/.github/workflows/figures.yml" .github/workflows/
cp "$top/tools/forge_publish.py" "$top/tools/r2.py" tools/
printf 'idle\n\nclassic\n' >tools/forge/figures-request.txt
git add -A && git commit -qm base && git push -q origin main
fail=0
git switch -qc side
printf 'idle,walk\n\nclassic\n' >tools/forge/figures-request.txt
git commit -qam ask
if out=$(git push -q origin side 2>&1); then
  echo "FAIL: a changed figures request was pushed"; fail=1
fi
# classic in idle and walk for both bodies: 4 jobs of up to 360 minutes, the plan's 5 and the publish job's 30
for word in 'ubuntu-latest' '4 render jobs' '1475 minutes' 'ALLOW_RENDER=1'; do
  case "$out" in *"$word"*) ;; *) echo "FAIL: the refusal does not name '$word': $out"; fail=1 ;; esac
done
ALLOW_RENDER=1 git push -q origin side 2>/dev/null || { echo "FAIL: ALLOW_RENDER=1 did not let it through"; fail=1; }
git switch -q main && git merge -q side && git push -q origin main 2>/dev/null
git switch -qc later main~1 && echo x >x && git add x && git commit -qm x && git merge -q --no-edit main
git push -q origin later 2>/dev/null || { echo "FAIL: main's own request, merged in, was refused"; fail=1; }
[ "$fail" = 0 ] && echo "PASS push-render-test"
exit "$fail"
