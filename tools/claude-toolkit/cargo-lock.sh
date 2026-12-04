#!/bin/bash
# One cargo build at a time on the machine. install-all.sh lays this as `cargo` in ~/.local/bin, ahead of
# ~/.cargo/bin on PATH, so every checkout, worker and Agent-tool sub-agent goes through it: a build, test, check,
# clippy, bench, doc or xtask first takes the lock CARGO_LOCK (/tmp/cargo-build.lock) and holds it until cargo ends; a
# second one waits, saying so. Parallel builds across worktrees filled the disk and starved the CPU until checks died
# mid-run. A cargo started under the lock (`cargo xtask check`'s own steps, run-worker.sh's set-up) runs at once, and
# so does every other subcommand (fmt, metadata, tree; run, which would hold the lock as long as what it starts) and
# rust-analyzer's checks (`--message-format=json...`), which it repeats at each edit and drops when a newer one starts.
real=${CARGO_REAL:-$HOME/.cargo/bin/cargo}
sub=; for a in "$@"; do case $a in +* | -*) ;; *) sub=$a; break ;; esac; done
case $sub in
  b | build | t | test | c | check | clippy | bench | doc | xtask | nextest) ;;
  *) exec "$real" "$@" ;;
esac
case " $* " in *" --message-format=json"*) exec "$real" "$@" ;; esac
[ -z "${CARGO_LOCK_HELD:-}" ] || exec "$real" "$@"
lock=${CARGO_LOCK:-/tmp/cargo-build.lock}
flock -n -o "$lock" true ||
  echo "cargo: another build holds $lock; waiting for it (one build at a time on the machine)" >&2
# -o: what cargo starts never inherits the lock, so a process outliving it cannot hold every later build.
CARGO_LOCK_HELD=1 exec flock -o "$lock" "$real" "$@"
