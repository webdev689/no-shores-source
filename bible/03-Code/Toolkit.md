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

- Call its scripts as `bash x.sh` or `python3 x.py`. Start a long background job (a bake, a render, a full check, a
  capture) with `timeout: 7200000`: the default limit kills it.
- The kit runs only in cloud sessions, where `CLAUDE_CODE_REMOTE` is `true`: it is built for their Linux containers
  ([[The Kit Runs Only in Cloud Sessions]]). A cloud session that starts, resumes or comes back from a compaction
  without the kit is told so before any work: the repository's `.claude/settings.json` runs `hooks/kit-check.sh` at
  each start of one, where nothing the install adds exists yet. A session on the owner's own computer is told nothing.
- After any change to the kit, run `bash tools/claude-toolkit/check-tools.sh --worker` and expect no FAIL line. It
  checks the repository it sits in (its main checkout), unless `REPO_DIR` names another.
- When `cargo xtask repo` refuses a note's or a comment's line past 120 characters, `cargo xtask repo | python3 -I
  tools/rewrap/rewrap.py` rewraps each one it names, changing no word: only where the lines break.
- After editing a file, run its own lint, types or clippy (`npx eslint <file>`, `npm run -s types`,
  `cargo clippy -p <crate> --all-targets`).
- A session or worker tests what it changed and runs `cargo xtask repo`, never the whole `cargo xtask check`: the tests
  of each crate changed (`cargo test -p <crate>`), the page's of each file changed (`node --test <files>`). CI runs the
  whole check on the pull request, and that is what says a change is done
  ([[Pull Requests Sample the World's Sweeps, the Full Sweep Runs Nightly, and Builds Link Faster]]).
- The install sets `NODE_USE_ENV_PROXY=1` in the settings' `env`, and `cargo xtask check` sets it for its steps:
  Node's fetch ignores `HTTPS_PROXY` without it, and the page's tests fetch ship meshes from R2. check-tools fetches
  one; its FAIL means the environment's network rule refuses R2, so start the session in `no-shores-source`.
- After each push, and before rewriting the hand-off, run `bash tools/claude-toolkit/pr-state.sh`. For each local
  branch with commits not on `origin/main` it prints them, whether the branch merges cleanly (a pull request that
  conflicts starts no CI run, and the script fails) and whether origin holds its head. Then read that head's CI
  state with the GitHub tools.
- Everything the install fetches is pinned: a commit's full hash, a version, or rtk's archive by its SHA-256. A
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
  A log never restored, or a save with origin out of reach, saves nothing. `toolkit-data-test.sh`, run by check-tools,
  holds all of that. The claude-mem store, an archive the repository keeps out of git, carries over only where
  `SHARED_DIR` points at storage that survives.
- The SkillsMP and Context7 keys are network secrets the proxy adds to requests; their variables hold only the
  placeholder `proxy-injected`, which check-tools' key check passes without scanning. A real key is still looked for
  on disk.

## Tools

| Tool | How to use it |
|---|---|
| graphify | The code map. `graphify explain <symbol or file>` or `graphify path <A> <B>` for known names; `graphify query` only with a pointed question naming a function or file. Ask it before grepping or opening big files; update it after every merge or commit. Its `graphify-out/` is ignored by git. |
| Serena | MCP, tools interface: `find_symbol`, `find_referencing_symbols`, `get_symbols_overview`, `replace_symbol_body`. graphify finds the file or system, Serena the exact symbol. Plain Edit only for small in-line changes and files Serena cannot parse. A symbol's range takes in its doc comment and attributes: a new body carries them, and after `replace_symbol_body` re-read the lines above the symbol. The kit's Serena guard undoes a `replace_symbol_body` or `insert_before_symbol` that lowers the file's count of `///`, `/**` or `#[` lines. If only `serena_repl` shows, the install is broken: fix it first. Its project lists both `typescript` and `rust`. |
| claude-mem | Search it before re-investigating anything. Its `smart_search` and `smart_outline` are not for code: use Serena. |
| Headroom | Compress big outputs with `headroom_compress` and `headroom_retrieve`. MCP only, never in the API path. `headroom learn` runs without `--apply`: it only suggests, and a lesson goes into `CLAUDE.local.md` by hand once checked against CLAUDE.md and the tools' own instructions; one drawn from a refusal is dropped. |
| Context7 | MCP: a library's current docs before guessing its API. |
| superpowers | brainstorming, writing-plans, using-git-worktrees, subagent-driven-development, test-driven-development, verification-before-completion, systematic-debugging; requesting-code-review for the final review. |
| ponytail | The smallest complete change; a ponytail review before each merge and on the final diff. |
| Caveman | Through the kit's SubagentStart hook only: sub-agents and workers are terse; replies to the owner stay in full sentences. |
| rtk | Compacts `git status`, `git log` and `ls` only; reads, greps, diffs, test runs and `git push` stay exact. If an output looks cut, run it again as `rtk bypass <command>`; write `git --no-pager log ...` for an exact log. |
| MarkItDown | Convert uploaded files (PDF, Word, Excel, PowerPoint) with `markitdown <file>` before reading them. |
| impeccable | The web and UI layer only. `install-all.sh` turns its design hook on in each session, so UI edits are reviewed as they land; `impeccable doctor` says what has drifted. |
| SkillsMP | Find a skill for a new kind of job. |
| Web research | WebSearch, then WebFetch on the pages that hold the answer. A page that answers 200 with almost no text was built by JavaScript, not refused: read it with the preinstalled Chromium (`page.goto(url, { waitUntil: 'networkidle' })`, then `document.body.innerText`). reddit is closed to WebSearch; GameSpot, GameFAQs, Tom's Hardware and dotesports refuse WebFetch, and fandom answers 402, so spend no calls on them. A research worker tags each fact as read on the page or taken from a search summary, and says up front which fetches failed. A DNS failure is the environment's allowlist, which the owner can widen, not a refusal. A PDF comes back as binary: run `pdftotext -layout` on the file WebFetch saved. |
| claude-code-setup | Run "recommend Claude Code automations for this project" when the setup is reviewed or a new stack arrives; adopt only what the other tools do not already cover. |
| task-observer | Log each correction, tool clash or slow rule with its `new-observation.sh` into `$SHARED_DIR/task-observer`, never the repo. Workers never log; they end with an "OBSERVATIONS:" line and the controller logs it. The owner approves every rule change at a review. |
| Numbers in flight | `bash tools/claude-toolkit/numbers-in-flight.sh [pull request...]` lists the asks, refusals and foe types each pull request's head adds over `main` (git only: it fetches `refs/pull/*/head`; a closed head never merged shows too). Run it before taking a new wire number ([[Branches and Merging]]). |
| Syntax hook | "syntax check failed" after an Edit or Write means fix it now. |
| Commit guard | The clone's pre-commit hook refuses archives, C2PA-stamped PNGs, line-ending flips, symbolic links and staged files Prettier would rewrite; its commit-msg hook refuses a first line over 100 characters or holding a trailer, and in a cloud session a commit without its `Claude-Session:` trailer. Write a body with `git commit -F - <<'EOF'`. Never bypass a hook with `--no-verify`. |
| Push guard | The clone's pre-push hook runs the quick checks on the worktree pushed (`cargo xtask repo`; `npm run -s schema` when `generated/` is older than the schema; `npm run -s types` and eslint on the changed files when TypeScript changed; `cargo check --workspace --all-targets` when Rust changed) and refuses the push at the first that fails, naming it; run the push with a Bash timeout of 600000 ms. It also refuses a push from a branch other than `main` that would start a publishing workflow (one with push paths and no branch filter), naming it; `ALLOW_PUBLISH=1 git push ...` only with the owner's yes. A branch that merged `main` where `main` changed such a path is refused too: the push would start that workflow. |
| Hook refresh | The install copies the kit's hooks once; the clone's post-merge and post-checkout hooks lay them again from `origin/main` wherever they differ (the Claude hooks the install laid in `~/.claude/hooks`, and the git hooks), so merging `main` brings its newer guards into the session. They read `origin/main`, never the working tree, so an old branch checked out brings back no older guard ([[Kit Hooks Follow Main]]). |
| Bash guard | `hooks/rtk-guard.py` refuses three commands and says what to do instead. `pkill -f`: stop a process by its pid (TaskStop, or `stop-worker.sh <name>` for a worker), since the pattern also matches the shell that typed it. Polling CI with `gh` in a cloud session (a loop, a sleep or a watch around a read of checks or runs): to wait on CI, subscribe to the pull request's activity and end the turn; one `gh api` read of a pull request's check runs or a run's state passes ([[One Read of CI Passes the Toolkit's Guard]]). `git stash` while a merge is in progress: commit the merge first. |
| Browser QA | Tests in a browser and pictures of the game headless: the picture driver (`tools/claude-toolkit/webgpu-shot.cjs`), the QA hooks, the way into each place, staging and reading a picture. All in [[Browser QA]]. |
| Interface pictures | `node tools/uiShot.mjs <shots.json> [--port 5173]` starts Vite on the port (the next free one where it is taken) and draws each shot's interface headless through the real renderer to a PNG; its header says the fields. R2 answers CORS for port 5173 alone, so uiShot fetches R2's reads for the page as from 5173. A shot's `build` is called every frame, so it keeps its state across them, as `menuShot` (`journalShots.ts`) keeps its layer. An event is heard on the shot's frame `at`, or its own `at`; with `on`, at the middle of the node of that id. To picture a one-off menu state, write a scratch module under `target/` that imports `menuShot` from `/src/game/journalShots.ts`, and name it in the shot as `"module": "/@fs/<absolute path>"`. A copy of uiShot itself under `target/` cannot find its modules, since Vite's root is `client/`. |
| Desktop app QA | Playwright's keys and mouse reach the page but never Electron's `before-input-event`, so the shell's own keys (F11, Alt+Enter, F12) need real X input: `xdotool windowfocus --sync <window>` (not `windowactivate`: xvfb has no window manager), then `xdotool key F11`. A packed app with the inspect fuse off cannot be attached by Playwright's `_electron`: run the binary and read its `app.log`. The app loads at once, so a driver reloads the page after `context.route(...)`. |
| Sound search | The freesound workflow's `only` input searches only the cues named and reads only their picks; `publish.py` keeps every other cue's sound as published while its picks in the list stand unchanged. A search asked again starts from the owner's own words (the cue's first query, or the words they gave), with several phrasings run side by side. |
| Encounter pictures | Every moment of an Elite Dungeon's seals and Court a player meets, headless: `QA_NOFOES=1 bash tools/claude-toolkit/dungeon-qa-build.sh <dir>` (a scratch room module, never shipped: its garrison but the Boss left out, no waves, and the QA hooks `room_qa_move`, `room_qa_freeze` to hold the room's clock for a moment, and `room_qa_encounter` to set one, from healing and lifting the body onto a pad to raising a ward, filling anchors, showing the slam or a Reckoning, starting Fury's clock, holding the body's health whole from the Court on so no death hides a moment, and standing the Boss on the camera's line; `roomModuleShipped.test.ts` holds the shipped module to none), a development page in a worktree of its own (`npx vite --port <free port>`, so edits elsewhere do not reload it), then `node tools/claude-toolkit/encounter-plan.ts <dir>/room-qa.wasm <elite place> <out> <plan.json> [port]` and `node tools/claude-toolkit/webgpu-shot.cjs <plan.json>`; a port other than 5173 makes the plan ask for `anyPort`. Each seal is pictured from the corridor outside the doorway its room is entered by and from inside while it waits (the clock held, so standing there does not start it), running, and in its own moments (a Litany's show and a wrong rune's flash, a Weighing's plates held, an Ascent's foul water and a body on a pad and its stone, a Holdfast's ring held, draining and drained); then the Court before and after the Boss wakes, a ward, anchors filling, the slam, Fury's warning and weight, and the Reckoning's light. A moment that runs in time is held with the clock frozen before its picture. The address goes into the run with the development `&run=` and opens the QA hooks with `&spawn=`; each stand is asked again until the page's own body (`__qaWhere`) stands there (the run fails if it never does), and `__qaLook` turns the camera. The run loads in about 150 s and a frame takes some 20 s, so a dungeon's two dozen pictures take about an hour. Its encounter hook's moment 12 breaks every breakable of a dungeon (its hidden vault's walls, its props and pots), for a picture of them broken. |
| Freeze probe | For a freeze or a hang (the picture stops, a thread's heap climbs), build unminified (`npx vite build --minify false --outDir <dist>`) and run `node tools/claude-toolkit/webgpu-stall.cjs <dist> [seconds] [beat] [--gpu]`. It serves the build on port 5173, opened offline (`?offline`), with the picture driver's patches in the game's worker and, without `--gpu`, its GPU submissions dropped: SwiftShader draws a frame of the story every few seconds, too slow to reach a hang minutes in, while with nothing submitted the worker's JavaScript runs every frame. A beat (`sighted`, `wreck`, ...) starts the story there. Every 10 s it prints the worker's heap after a collection and its frames; a worker that does not answer for 8 s is paused and its stack printed, and it exits 2. Run each beat in turn. |
| Performance probe | Where a frame's time and garbage go, in the game's worker, on an idle machine, never beside cargo builds: build unminified (`npx vite build --minify false --outDir <dist>`, `NODE_ENV=development` for `&spawn=` and the QA hooks), write a plan and run `node tools/claude-toolkit/webgpu-perf.cjs <dist> <plan.json> <out>` (its header says the steps). It serves the build on port 5173 with the picture driver's patches and, without `"gpu": true`, its submissions dropped, so the worker's JavaScript runs every frame. Each `measure` step writes `<name>.json` (frame times and their mean, p50, p95, p99 and worst; the GPU calls and objects a frame; the heap; the heaviest functions by self and total time and, with `"alloc"`, by bytes allocated) and a `.cpuprofile` and `.heapprofile` for DevTools. A 20 s window varies some 15% from run to run in its frame times: compare two builds by their allocation profiles, exact per site, or by several runs each. For V8's own count of collections and their pauses, run it with `TRACE_GC=1 DEBUG=pw:browser`. |
| Heavy renders | Run on the owner's PC, never on GitHub's runners unasked ([[Heavy Renders Run on the Owner's PC, Not on Actions]]): ask before starting a render workflow by hand or by a request file; figures go through `tools/forge_figures_local.py`. A heavy forge render may run on the public mirror `webdev689/no-shores-forge`'s runners when the owner says so ([[Heavy Forge Renders May Run on the Public Forge Mirror]]). |
| Dungeon pieces | Blender is a Python module: a Python 3.13 venv with `pip install bpy==5.3.0 pillow`. `python -I tools/dungeon/build.py --out <a folder outside the repo> [--style crypt] --preview` builds the packs and a contact sheet a style in the game's pictures by torchlight (`--preview flat`: a colour a part); `python3 -I tools/dungeon/test_envelope.py` checks the envelopes without Blender. Look at each sheet, and at a piece from more than one side: the sheet shows a door from its corridor. The `dungeon-modules` workflow publishes on push; take the manifest line from its log into `content/dungeon/modules.json` ([[Dungeon Modules]]). |

## Audits

- After a feature of more than a few days, and before a pull request from several workers leaves draft, read-only
  reviewers go over the integrated diff (`origin/main...HEAD`), beside the reviewer each worker ends with: one, or for
  a change over about 20 files one for each area it touches, with that area's files, notes and spec sections. Each
  brief gives what is already fixed and a findings format (file and line, the failing case, confidence), and none of
  the controller's conclusions; they run no builds, so the CPU stays free.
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
- The fixes are done when reverting each one's own lines alone (never the whole file or a stash) fails its new
  assertion with that assertion's message, a side-effect review of the merged diff finds nothing beyond each fix's
  stated change, and each finding is checked off against the pull request's text.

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
  own `target/`, and `npm run -s fixtures` run with the fixtures Rust tests write for the page (the schedule, the arts'
  first levels, the native elite layouts), again whenever the branch or head moved, one worktree at a time.
  `$WORKER_BASE` is the worktree's fork commit, which the worker's reviewer diffs from.
  A read-only reviewer sub-agent in a worktree of its own links `node_modules`, `generated/`, `target/` and
  `client/public/` from the main checkout instead. Only a read-only reviewer links `target/`: a worktree that builds
  gets its own `CARGO_TARGET_DIR`, since builds keep the path of the checkout that made them.
- run-worker.sh refuses a start while 2 workers run (the owner's cap; `WORKERS_MAX`), with under 15 GB free, or with a
  brief naming vitest or a single `tsc -p`. As a worker exits it is audited, resumed once if its reply lacks the INBOX
  or OBSERVATIONS line, and what it left running in its worktree is stopped.
- After a merge, `bash tools/claude-toolkit/workers/clear-target.sh <name>` deletes that worktree's `target/` once its
  head is on origin/main; the worktree and its scratch stay. Delete an Agent sub-agent's own `CARGO_TARGET_DIR` too.
- An Agent-tool isolation worktree starts from main: its brief gives the base, makes its first command
  `git switch -c <name> <base>`, and says "run the code-review skill on your diff", since a sub-agent has no Agent tool.
- Every brief starts from `tools/claude-toolkit/workers/brief-common-template.md`.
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
  fails) and a ponytail review of its diff.
- Before a sweep goes into a brief, count its reach repo-wide. Past a handful, a rule's breaches are swept whole by one
  hand, or put to the owner first if the rule's reach is unclear. A content line to reword is grepped by its opening
  across code, tests and notes, its scene's consumers are read for order coupling, and the brief names which content
  files feed the protocol hash or a deploy.
- After each push to a pull request, check that a `ci.yml` run exists for the new head; with none, read its
  `mergeable_state` and merge main. Read every failed run you caused. Before pushing a fix to a long workflow, dry-run
  its later steps locally on the run's own artifact, under the runner's conditions.
