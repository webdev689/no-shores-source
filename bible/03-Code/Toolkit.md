---
type: reference
code:
  - tools/claude-toolkit/install-all.sh
  - tools/claude-toolkit/check-tools.sh
  - tools/claude-toolkit/hooks/kit-check.sh
  - tools/claude-toolkit/workers/run-worker.sh
  - tools/claude-toolkit/workers/brief-common-template.md
  - tools/claude-toolkit/toolkit-data.sh
---
# Toolkit

How Claude uses the co-dev's toolkit in `tools/claude-toolkit/` ([[The Co-Dev's Toolkit, Whole]]). `CLAUDE.md` says
when to install it and what each session does at its start and end; this note says how to use each tool
([[CLAUDE.md Points Into the Bible]]).

## Running the kit

- Call its scripts as `bash x.sh` or `python3 x.py`. Start a long background job (a bake, a render, a capture) with
  `timeout: 7200000`: the default limit kills it.
- The kit runs only in cloud sessions, where `CLAUDE_CODE_REMOTE` is `true`: it is built for their Linux containers
  ([[The Kit Runs Only in Cloud Sessions]]). A cloud session that starts, resumes or comes back from a compaction
  without the kit is told so before any work: the repository's `.claude/settings.json` runs `hooks/kit-check.sh` at
  each start of one, where nothing the install adds exists yet. A session on the owner's own computer is told nothing.
- After any change to the kit, run `bash tools/claude-toolkit/check-tools.sh --worker` and expect no FAIL line. It
  checks the repository it sits in (its main checkout), unless `REPO_DIR` names another.
- When `cargo xtask repo` refuses a note's or a comment's line past 120 characters, `cargo xtask repo | python3 -I
  tools/rewrap/rewrap.py` rewraps each one it names, changing no word: only where the lines break. What it pushes on
  flows through the paragraph's full lines, so in a note an open pull request also edits, wrap the line by hand. A
  plain `textwrap` breaks wiki links and code spans.
- A session or worker runs before a push what [[Making a Change]] (step 5) says, never the whole `cargo xtask check`:
  CI runs that on the pull request, and that is what says a change is done
  ([[Pull Requests Sample the World's Sweeps, the Full Sweep Runs Nightly, and Builds Link Faster]]).
- The install sets `NODE_USE_ENV_PROXY=1` in the settings' `env`, and `cargo xtask check` sets it for its steps:
  Node's fetch ignores `HTTPS_PROXY` without it, and the page's tests fetch ship meshes from R2. check-tools fetches
  one; its FAIL means the session's network refuses R2, whose public bucket must answer: move the session's network
  to an environment whose rule allows the R2 host.
- At a session's start, after each push, and before rewriting the hand-off, run `bash tools/claude-toolkit/pr-state.sh`.
  For each local branch with commits not on `origin/main` it prints them, whether the branch merges cleanly (a pull
  request that conflicts starts no CI run, and the script fails) and whether origin holds its head. It warns
  `ANOTHER SESSION` when the branch's newest commit, here or on origin, carries another session's `Claude-Session:`
  trailer from the last 6 hours (ask before working on it), and `TOO BIG` past 100 files against `origin/main` (the
  owner's limit). From one `gh api` read of the open pull requests it prints `BASE NOT MAIN` for one that merges into
  another branch, and for the hand-off its line count, `HAND-OFF STALE` for an "Open pull requests" entry whose pull
  request merged, and `HAND-OFF MISSING` for an open one not listed. Then read each head's CI state with the GitHub
  tools.
- Send an edit as its own call, never after `&&` on a probe or beside a step a guard may refuse, and see it landed
  (`git diff --stat <file>`) before any check: an edit chained after a grep that finds nothing never runs, and the
  checks after it pass on the old file.
- A scripted write builds the whole new text before it opens the file, or writes a temporary file and `os.replace`s
  it over the old: `open(p, 'w')` empties the file before an error in building the text can stop it.
- A scripted or replayed replacement takes only whole quoted strings of 20 characters or more, with a replacement that
  is not empty, never an empty needle (Python's `str.replace` then writes between every character); read the diff of
  every file it touched before committing.
- Everything the install fetches is pinned: a commit's full hash, a version, or an archive by its SHA-256 (rtk's,
  gitleaks', shellcheck's). A
  session holds the owner's keys, so what it runs is what was read when it was pinned. Bump a pin on purpose, after
  reading what changed. Git trusts only `REPO_DIR` when another user owns it, never every repository.
- Plugins and MCP servers the install adds load in the next session. In the session that ran the install, use a
  skill by reading its `SKILL.md` (`find ~/.claude/plugins/cache -path '*skills/<name>/SKILL.md'`), and hand Serena
  and claude-mem work to a worker.
- `SHARED_DIR` defaults to `~/toolkit-data`, which a cloud container loses at its end. The task-observer log carries
  over on the repository's orphan branch `toolkit-data`. The install restores it once a container
  (`toolkit-data.sh restore`); with origin out of reach it restores nothing and says so, and the next restore tries
  again. `toolkit-data.sh save`, last at a session's end, commits it over the commit it was restored from and rebases
  that onto the branch's tip: a parallel session's save is kept, lines both appended to a log (`*.log`) are both kept,
  where both changed one line this container's wins, and an observation number both took moves past the highest there.
  A log never restored, or a save with origin out of reach, saves nothing. A paragraph appended to a note's old path
  after another save renumbered it is folded into the note at its new number. A save refuses a log holding one number
  twice or a numbered note with no front matter, naming each. A review saves the log as it starts, with its
  `review-started.txt`; each restore and save then says "a review started ... and has not completed" until it reads
  `completed`. `toolkit-data-test.sh`, run by check-tools, holds all of that. The claude-mem store, an archive the
  repository keeps out of git, carries over only where `SHARED_DIR` points at storage that survives.
- The SkillsMP and Context7 keys are network secrets the proxy adds to requests; their variables hold only the
  placeholder `proxy-injected`, which check-tools' key check passes without scanning. A real key is still looked for
  on disk.

## Tools

| Tool | How to use it |
|---|---|
| graphify | The code map. `graphify explain <symbol or file>` or `graphify path <A> <B>` for known names; `graphify query` only with a pointed question naming a function or file. Ask it before grepping or opening big files; update it after every merge or commit. Its `graphify-out/` is ignored by git. |
| Serena | MCP, tools interface: `find_symbol`, `find_referencing_symbols`, `get_symbols_overview`, `replace_symbol_body`. graphify finds the file or system, Serena the exact symbol. Plain Edit only for small in-line changes and files Serena cannot parse. A symbol's range takes in its doc comment and attributes: a new body carries them, and after `replace_symbol_body` re-read the lines above the symbol. After `cargo fmt`, re-read a passage before `replace_content`, or edit by symbol; in its regex mode escape `(`, `)` and `{`, or copy code in its literal mode. The kit's Serena guard undoes a `replace_symbol_body` or `insert_before_symbol` that lowers the file's count of `///`, `/**` or `#[` lines. If only `serena_repl` shows, the install is broken: fix it first. Its project lists both `typescript` and `rust`. |
| claude-mem | Search it before re-investigating anything. Its `smart_search` and `smart_outline` are not for code: use Serena. |
| Headroom | Compress big outputs with `headroom_compress` and `headroom_retrieve`. MCP only, never in the API path. `headroom learn` runs without `--apply`: it only suggests, and a lesson goes into `CLAUDE.local.md` by hand once checked against CLAUDE.md and the tools' own instructions; one drawn from a refusal is dropped. |
| Context7 | MCP: a library's current docs before guessing its API. |
| superpowers | brainstorming, writing-plans, using-git-worktrees, subagent-driven-development, test-driven-development, verification-before-completion, systematic-debugging; requesting-code-review for the final review. |
| ponytail | The smallest complete change; a ponytail review before each merge and on the final diff. |
| Caveman | Through the kit's SubagentStart hook only: sub-agents and workers are terse; replies to the owner stay in full sentences. |
| rtk | Compacts `git status`, `git log` and `ls` only; reads, greps, diffs, test runs and `git push` stay exact. If an output looks cut, run it again as `rtk bypass <command>`; write `git --no-pager log ...` for an exact log. A search whose empty answer is the finding (`git log -S`, the `ls` of a folder) runs exact from the start: `git --no-pager ...` or `rtk bypass`. |
| Secret scan | `gitleaks git <checkout>` (pinned by the install) reads every commit for keys. Before the repository's visibility changes, fetch every branch and scan the whole history. |
| Shell lint | `shellcheck <script>` (pinned by the install) lints the kit's shell scripts in an audit. |
| MarkItDown | Convert uploaded files (PDF, Word, Excel, PowerPoint) with `markitdown <file>` before reading them. |
| impeccable | The web and UI layer only. `install-all.sh` turns its design hook on in each session, so UI edits are reviewed as they land; `impeccable doctor` says what has drifted. |
| SkillsMP | Find a skill for a new kind of job. |
| Web research | WebSearch, then WebFetch on the pages that hold the answer. A page that answers 200 with almost no text was built by JavaScript, not refused: read it with the preinstalled Chromium (`page.goto(url, { waitUntil: 'networkidle' })`, then `document.body.innerText`). reddit is closed to WebSearch; GameSpot, GameFAQs, Tom's Hardware and dotesports refuse WebFetch, and fandom answers 402, so spend no calls on them. A research worker tags each fact as read on the page or taken from a search summary, and says up front which fetches failed. A DNS failure is the environment's allowlist, which the owner can widen, not a refusal. A PDF comes back as binary: run `pdftotext -layout` on the file WebFetch saved. |
| claude-code-setup | Run "recommend Claude Code automations for this project" when the setup is reviewed or a new stack arrives; adopt only what the other tools do not already cover. |
| task-observer | Log each correction, tool clash or slow rule with its `new-observation.sh` into `$SHARED_DIR/task-observer`, never the repo. Workers never log; they end with an "OBSERVATIONS:" line and the controller logs it. The owner approves every rule change at a review. |
| Numbers in flight | `bash tools/claude-toolkit/numbers-in-flight.sh [pull request...]` prints, registry by registry, the numbers `main` holds and those each pull request's head adds over it: asks, refusals, foe types, dice purposes, fleet events, event kinds and marks (git only: it fetches `refs/pull/*/head`; a closed head never merged shows too). Run it before taking a new number, and take one none of them holds ([[Branches and Merging]]). The compiler holds an enum's values apart, and each other registry has a test that its values are distinct; the numbers a dice roll adds to its purpose's (a list's place, a question) are held by none. |
| Syntax hook | "syntax check failed" after an Edit or Write means fix it now. |
| Commit guard | The clone's pre-commit hook refuses `.zip` archives, C2PA-stamped PNGs, line-ending flips, symbolic links and staged files Prettier would rewrite, then runs `cargo xtask repo` (about 5 s once xtask is built) and refuses on its problems; a line past the width is rewrapped by `cargo xtask repo \| python3 -I tools/rewrap/rewrap.py`. Its commit-msg hook refuses a first line over 100 characters or holding a trailer, and in a cloud session a commit without its `Claude-Session:` trailer. Write a body with `git commit -F - <<'EOF'`. A refused commit leaves its files staged: `git reset -q` before another commit, and chain a batch's commits with `\|\| { git reset -q; exit 1; }`. Never bypass a hook with `--no-verify`. |
| Push guard | The clone's pre-push hook runs the quick checks on the worktree pushed, over the files the push changes, and refuses the push at the first that fails, naming it and the command that fixes it: `cargo xtask repo`; `npm run -s schema` when `generated/` is older than any `.fbs`; `cargo fmt --all -- --check` when Rust changed (fix: `cargo fmt --all`); `npm run -s types` when a script, a `tsconfig.json`, a `package.json` or a `.fbs` changed; ESLint on the changed TypeScript and JavaScript; CI's clippy (`--workspace --all-targets -- -D warnings`) when Rust changed; the four deploy-path tests (`roomsDeploy`, `accountsDeploy`, `keepingDeploys`, `botDeploy`) when TypeScript under `client/src` or `server`, or a workflow, changed; `cargo xtask shaders` when a `.ts` holding WGSL (or a `/* wgsl */` string) changed; room-wasm's agreement tests (the pins in `content/fingerprints.txt`) when a crate other than xtask or the bake, or `content/`, changed. Run the push with a Bash timeout of 600000 ms. It refuses to push a commit that is not the worktree's `HEAD`, since the checks read the worktree. It also refuses a push from a branch other than `main` that would start a publishing workflow (one with push paths and no branch filter), naming it; `ALLOW_PUBLISH=1 git push ...` only with the owner's yes. A branch that merged `main` where `main` changed such a path is refused too: the push would start that workflow. To push part of a branch, use a worktree of its own, never `git reset --hard` over work. |
| Hook refresh | The install copies the kit's hooks once; the clone's post-merge and post-checkout hooks lay them again from `origin/main` wherever they differ (the Claude hooks the install laid in `~/.claude/hooks`, and the git hooks), so merging `main` brings its newer guards into the session. They read `origin/main`, never the working tree, so an old branch checked out brings back no older guard ([[Kit Hooks Follow Main]]). |
| Bash guard | `hooks/rtk-guard.py` refuses commands that did harm, says nothing in the command ran (send an edit sent beside it again) and what to do instead. `pkill -f`: stop a process by its pid (TaskStop, or `stop-worker.sh <name>` for a worker), since the pattern also matches the shell that typed it. Polling CI with `gh` in a cloud session (a loop, a sleep or a watch around a read of checks, runs or jobs, a run id in a variable too): to wait on CI, subscribe to the pull request's activity and end the turn; one `gh api` read of a pull request's check runs or a run's state passes ([[One Read of CI Passes the Toolkit's Guard]]). `git stash` while a merge is in progress: commit the merge first. `--no-verify` or `git commit -n`: fix what the hook named. A `git commit` after a check joined by `;` or a new line without `set -e`: join with `&&`. A test run (`cargo test`, `node --test`, `npm test`, `cargo xtask check`) piped into `head`, `tail` or `sort \| uniq`: write it to a file and grep it. `git reset --hard` with tracked files modified, and `git checkout [<rev>] [--] <path>` or `git restore <path>` on a path that holds changes: copy it to the scratchpad and back, or commit it. `npm ci` or `npm install` where `node_modules` is a symbolic link: install in the main checkout while no worker runs. A cargo build or test whose `CARGO_TARGET_DIR` lies inside another checkout: leave it unset. The whole room suite (`cargo test -p room`, or the whole workspace's, with no test filter, `--test`, `--no-run` or `--list`) in the foreground: start it with run_in_background. `git checkout --ours`/`--theirs` mid-merge passes. A `cd <dir>` before a command moves the folder it is judged in; a quoted single word keeps its text and `#` comments are not read. |
| Browser QA | Tests in a browser and pictures of the game headless: the picture driver (`tools/claude-toolkit/webgpu-shot.cjs`), the QA hooks (the world's hour held, the page's clock held, the player's health, a sea fight offline), the way into each place, staging and reading a picture. The driver waits its turn for the machine's one picture run, and says why it stops: a refused R2, a build outside this checkout's `dist`, a development-only address on a production page, a wait that failed. A run that may outlast 2 h starts detached and is watched. All in [[Browser QA]]. |
| Interface pictures | `tools/uiShot.mjs`: the interface the game draws, headless; it stops, saying so, where the session's network refuses R2 ([[Browser QA]]). |
| Desktop app QA | The shell's own keys and a packed app, headless ([[Browser QA]]). |
| Sound search | Searching Freesound again for a cue the owner picks from ([[Ambience]]). |
| Encounter pictures | Every moment of an Elite Dungeon's encounters, headless ([[Browser QA]]). |
| Freeze probe | `webgpu-stall.cjs`, for a freeze or a hang; it refuses to start while another server holds port 5173, and stops where R2 is refused ([[Browser QA]]). |
| Performance probe | `webgpu-perf.cjs`, where a frame's time and garbage go; it refuses to start while another server holds port 5173, and stops where R2 is refused ([[Browser QA]]). |
| Heavy renders | Run on the owner's PC, never on GitHub's runners unasked ([[Heavy Renders Run on the Owner's PC, Not on Actions]]): ask before starting a render workflow by hand or by a request file, the question naming where it runs (the owner's PC, the public mirror, or GitHub's runners with the jobs and minutes); figures go through `tools/forge_figures_local.py`. The push guard refuses a branch's change to `tools/forge/figures-request.txt`, `tools/lattice/render-request.txt` or `tools/forge/stage-request.txt` that is not `main`'s own, naming the runner, the jobs and their most minutes; with the owner's yes, `ALLOW_RENDER=1 git push ...`. A heavy forge render may run on the public mirror `webdev689/no-shores-forge`'s runners when the owner says so ([[Heavy Forge Renders May Run on the Public Forge Mirror]]); its outputs come back as release assets made by its own workflows, as GitHub's hosts for a run's artifacts are refused from a session and a session cannot make a release. |
| Dungeon pieces | Building and looking at the dungeon styles' pieces in Blender ([[Dungeon Modules]], "Contact sheets"). |
| Question guard | `hooks/ask-guard.py` refuses an AskUserQuestion until a read-only check has passed it, and keeps it pending under its hash. Hand the pending file to a read-only sub-agent that checks every fact the question and its options state against the code and the notes, lists every case of the same kind, and looks in the owner's own words for an answer already given; fix the question or call a fact unchecked in it, then `python3 ~/.claude/hooks/ask-guard.py --pass <hash>` and ask it again unchanged. A question typed in chat goes round it. |

## Audits

- After a feature of more than a few days, and before a pull request from several workers leaves draft, read-only
  reviewers go over the integrated diff (`origin/main...HEAD`), beside the reviewer each worker ends with: one, or for
  a change over about 20 files one for each area it touches, with that area's files, notes and spec sections. Each
  brief gives what is already fixed and a findings format (file and line, the failing case, confidence, and how it was
  shown: "reproduced: <test or command>" or "unchecked"), and none of the controller's conclusions; they run no builds,
  so the CPU stays free.
- A brief is built from records, not memory: the owner quoted from the transcript, with the text they saw just before;
  the "known, left" list from a grep of `bible/Hand-off.md` and the open pull requests' text; for a catch-up, main's
  new decisions and checks since the base (`git diff <base> origin/main -- bible/05-Decisions crates/xtask`).
- Before the brief, `git fetch origin main`, commit the work and pin the auditor to a commit (a worktree at it, or
  `git show <sha>:<path>`). Name the range by commits, `<merge-base>..<sha>`, or `HEAD^2..HEAD` when the head merged
  main; `git merge-tree --write-tree --name-only HEAD origin/main` makes a conflict with main a finding. Make
  no edit in the pinned tree until the auditor reports.
- Dead code: `knip` (pinned by the install) lists unused files, exports and dependencies of the TypeScript.
- Time a slow test alone, after a build: `time cargo test -q -p <crate> <test> -- --exact`, or
  `node --test --test-concurrency=1 <file>` (each test's milliseconds). A new test stays under about 1 s on one core.
- Each finding is measured before it is fixed: write the test that would catch it, with fixture values where the buggy
  output differs from the expected, run it, and size the fix to what fails, not to the finding's wording.
- The fixes are done when reverting each one's own lines alone fails its new assertion with that assertion's message
  (`bash tools/claude-toolkit/mutate.sh <file> <old text> <new text> -- <test command>` swaps the passage, runs the
  test and writes the file back with a fresh time; never the whole file from git or a stash), a side-effect review of
  the merged diff finds nothing beyond each fix's stated change, and each finding is checked off against the pull
  request's text.

## Workers

Work that fans out goes to headless workers, each in its own git worktree. Workers run only targeted checks; CI runs
the one full check on the pull request.

- Start one detached, `setsid nohup bash tools/claude-toolkit/workers/run-worker.sh <worktree> <brief> >/dev/null 2>&1
  </dev/null &`, and wait on it with `tools/claude-toolkit/workers/wait-worker.sh <name>` (Bash, in the background,
  timeout 7200000, started again at that limit): a worker run as the background task itself dies with it at 2 h. The
  waiter answers `DONE` at the log's last line, `WORKER <name> DONE`, written after any resume, and `GONE` for a worker
  whose process died without it. Each
  gets Serena pinned to its worktree, Context7, Headroom, claude-mem and SkillsMP, and a
  worktree ready to test: the main checkout's `node_modules` linked, `CARGO_TARGET_DIR` unset so it builds into its
  own `target/`, and `npm run -s fixtures` run with the other files Rust tests write for the page ([[Testing]]), again
  whenever the branch or head moved, under the machine's cargo lock.
  `$WORKER_BASE` is the worktree's fork commit, which the worker's reviewer diffs from. The waiter finds the reports
  folder beside the worktree of that name (`git worktree list`), as run-worker.sh makes it.
- One cargo build runs at a time on the machine, across checkouts, workers and Agent-tool sub-agents: the install lays
  the kit's `cargo-lock.sh` as `cargo` in `~/.local/bin`, ahead of `~/.cargo/bin`. A build, test, check, clippy, bench,
  doc or xtask takes the lock `/tmp/cargo-build.lock` and holds it until it ends; another waits, saying so. A cargo
  under the lock already, rust-analyzer's checks, `run` and the other subcommands go at once. A build killed midway
  (a link failing on undefined hidden symbols) is cured by
  `cargo clean -p <crate>` on the crates that fail, in the profile that failed.
- A cargo-free worker or read-only reviewer gets every built output the tests read from a built checkout with
  `bash tools/claude-toolkit/workers/page-worker-setup.sh <worktree> [<built checkout>]`: the packages, `generated/`
  and `client/public/` linked, the protocol's fixtures and the WebAssembly copied into a `target/` of its own. It
  fails naming each `target/` file a test reads that is still missing. Never link a whole `target/`: builds keep the
  path of the checkout that made them.
- run-worker.sh refuses a start while 2 workers run (the owner's cap; `WORKERS_MAX`), with under 15 GB free, under the
  name of a live worker, or with a brief naming vitest or a single `tsc -p`. A fresh start is refused on a HEAD no
  origin branch holds (a pushed head passed the push checks), and, when the brief has a line `Base: <commit>`, on any
  other commit. As a worker exits it is audited, resumed once if its reply lacks the INBOX or OBSERVATIONS line or the
  audit says PINS NOT RUN, and what it left running in its worktree is stopped.
- After a merge, `bash tools/claude-toolkit/workers/clear-target.sh <name>` deletes that worktree's `target/` once its
  head is on origin/main; the worktree and its scratch stay. Delete an Agent sub-agent's own `CARGO_TARGET_DIR` too.
- An Agent-tool isolation worktree starts from main: its brief gives the base, makes its first command
  `git switch -c <name> <base>`, and says "run the code-review skill on your diff", since a sub-agent has no Agent tool.
  Its shell refuses compound commands, a git command after another, `git -C`, `$(...)` and heredocs; the kit's
  SubagentStart hook tells every sub-agent so, beside its caveman voice.
- Every brief starts from `tools/claude-toolkit/workers/brief-common-template.md`.
- When the owner approves several separate pieces of work at once, the controller proposes one pull request for each,
  unless a decision sets one pull request for the whole.
- The controller commits the owner's decision notes a brief links before launching the workers, or the brief names
  that link's vault failure as expected.
- Before a brief names which model dresses which piece, compare their sizes (`content/dungeon/kits.json` against the
  piece's box) and make the call only where the model fits whole; elsewhere the worker judges.
- Parallel parts of one system name their private helpers and constants with the part's own word. At their merge,
  each pair that lays into the same rooms or type gets one law of how the two keep clear, seen failing first.
- A worker branch the push guard refuses for files the controller held back is replayed: its own commits
  cherry-picked onto the pushed controller branch, the trees compared (`git diff --quiet`), and pushed under the
  worker's name.
- A run that ends with tracked work left uncommitted, or with its report (`~/wt/reports/<name>.md`) older than its last
  commit, is resumed once with the finish steps; its log says `WORKER <name> UNCOMMITTED` or `REPORT STALE`. A worker
  waits on its own sub-agents (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0`), so a reviewer it ends its turn on wakes it.
- A late change goes in the worker's inbox (`~/wt/reports/inbox-<name>.md`, under a `## <short heading>` line), not a
  stop and `--resume`. A fresh run of a worker's name starts an empty inbox, keeping an earlier worker's aside.
- A worker's first three actions: one claude-mem search; `graphify update .` and one `graphify explain` or `path`;
  Serena `get_symbols_overview` on each source file it will change.
- Every worker ends with superpowers:verification-before-completion, one reviewer sub-agent, then
  ponytail:ponytail-review on its diff, even for a one-line change.
- Before merging a worker's branch: `python3 tools/claude-toolkit/workers/audit.py <worktree>` (its MISSING line must
  say none; it says UNCOMMITTED for edits left out of the worker's commits and TYPES FAIL when `npm run -s types`
  fails) and a ponytail review of its diff. It reads the worker's own change, from its fork commit (`BASE`), or main's
  newest merge into the branch, and prints `PINS NOT RUN` for each test the change reaches that the transcript never
  ran (each changed crate's whole tests, not `--lib` alone; room-wasm's fingerprints and the server's tests of the
  room's WebAssembly for a crate it builds on; the room's planned-layout tests for a layout change); `DRAWN, NO PICTURE`
  for a change to what the game draws with no picture under `target/` or in the report newer than it; `NOTE QUOTES`
  for a line of a note on the changed code that quotes a number the diff removed; and `NEVER FAILS` for a new test that
  passes with the change's code taken back to the base (run in the worktree, which comes back as it was), each to clear
  or answer with "not needed, because". It names a worker's edit under `bible/05-Decisions/` or to a note of Claude's
  calls (`DECISION EDIT`), and marks a P0 or P1 finding in the report that says neither "reproduced:" nor "unchecked"
  (`FINDING UNSHOWN`).
- Before a sweep goes into a brief, count its reach repo-wide. Past a handful, a rule's breaches are swept whole by one
  hand, or put to the owner first if the rule's reach is unclear. A content line to reword is grepped by its opening
  across code, tests and notes, its scene's consumers are read for order coupling, and the brief names which content
  files feed the protocol hash or a deploy.
- After each push to a pull request, check that a `ci.yml` run exists for the new head; with none, read its
  `mergeable_state` and merge main. Read every failed run you caused: a job's whole log, however long, with one
  `gh api repos/<owner>/<repo>/actions/jobs/<id>/logs > <file>`, then grep the file for `^not ok|FAILED|panicked` (the
  summary at a test run's end may name no test); a run's artifacts by name and size with
  `gh api repos/<owner>/<repo>/actions/runs/<id>/artifacts`. Their download is not reachable: GitHub keeps them on
  per-run storage hosts (`productionresultssa<N>.blob.core.windows.net`) that the session's network refuses, so an
  output a session must read comes back as a release asset. Before pushing a fix to a long workflow, dry-run its later
  steps locally on the run's own artifact, under the runner's conditions.
- A merge's deploy may come from a later run on `main`: a deploy job still waiting is replaced by a newer merge's.
  The deploy that carried a merge is the newest `main` run whose commit holds it (`git merge-base --is-ancestor
  <merge> <run's commit>`).
