#!/usr/bin/env bash
# Self-check for the push guard's render requests: in a scratch clone holding this checkout's figures workflow and its
# job planner, a branch's push that changes tools/forge/figures-request.txt is refused, the refusal naming the runner,
# the jobs and the minutes; ALLOW_RENDER=1 lets it through; a request that is main's own, as a merge of main brings
# it, passes; a tag is never refused; a push that changes no request reads none; a workflow whose timeout is an
# expression counts GitHub's 360 minutes, and one that does not parse is still refused, never a traceback. The quick
# checks are stood in for by a cargo that does nothing; GIT_TRACE logs the hook's reads of the requests.
set -eu
# git's local variables (GIT_DIR and the rest) from a hook or a worktree would point the scratch clone's commands at
# the outer repository.
unset $(git rev-parse --local-env-vars)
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
cp "$top/tools/forge_publish.py" "$top/tools/forge_dark.py" "$top/tools/r2.py" tools/
printf 'idle\n\nclassic\n' >tools/forge/figures-request.txt
git add -A && git commit -qm base && git push -q origin main
fail=0
expect() {   # expect <what> <output> <word>...: each word in the output
  local what=$1 out=$2 word
  shift 2
  for word in "$@"; do
    case "$out" in *"$word"*) ;; *) echo "FAIL: $what does not name '$word': $out"; fail=1 ;; esac
  done
  case "$out" in *Traceback*) echo "FAIL: $what crashed the hook: $out"; fail=1 ;; esac
}
git switch -qc plain && echo p >p && git add p && git commit -qm plain
GIT_TRACE="$tmp/trace" git push -q origin plain 2>/dev/null || { echo "FAIL: a push changing no request was refused"; fail=1; }
! grep -q 'request.txt' "$tmp/trace" || { echo "FAIL: a push changing no request read them"; fail=1; }
git switch -qc side main
printf 'idle,walk\n\nclassic\n' >tools/forge/figures-request.txt
git commit -qam ask
if out=$(git push -q origin side 2>&1); then
  echo "FAIL: a changed figures request was pushed"; fail=1
fi
# classic in idle and walk for both bodies: 4 jobs of up to 360 minutes, the plan's 5 and the publish job's 30
expect 'the refusal' "$out" 'ubuntu-latest' '4 render jobs' '1475 minutes' 'ALLOW_RENDER=1'
git tag asked && git push -q origin asked 2>/dev/null || { echo "FAIL: a tag on a changed request was refused"; fail=1; }
ALLOW_RENDER=1 git push -q origin side 2>/dev/null || { echo "FAIL: ALLOW_RENDER=1 did not let it through"; fail=1; }
git switch -q main && git merge -q side && git push -q origin main 2>/dev/null
git switch -qc later main~1 && echo x >x && git add x && git commit -qm x && git merge -q --no-edit main
git push -q origin later 2>/dev/null || { echo "FAIL: main's own request, merged in, was refused"; fail=1; }
# A render job's timeout given as an expression: GitHub's 360 minutes are counted for it, as for none.
git switch -qc timed main
sed -i 's/timeout-minutes: 360/timeout-minutes: ${{ fromJSON(inputs.minutes) }}/' .github/workflows/figures.yml
printf 'walk\n\nclassic\n' >tools/forge/figures-request.txt
git commit -qam timed
out=$(git push -q origin timed 2>&1) && { echo "FAIL: a request beside an expression's timeout was pushed"; fail=1; }
expect 'the refusal beside an expression' "$out" '2 render jobs' '755 minutes'
git switch -qc broken main
printf 'on: [push\n' >.github/workflows/figures.yml
printf 'walk\n\nclassic\n' >tools/forge/figures-request.txt
git commit -qam broken
out=$(git push -q origin broken 2>&1) && { echo "FAIL: a request beside a workflow that does not parse was pushed"; fail=1; }
expect 'the refusal beside a broken workflow' "$out" 'figures.yml' 'ALLOW_RENDER=1'
[ "$fail" = 0 ] && echo "PASS push-render-test"
exit "$fail"
