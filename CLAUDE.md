# CLAUDE.md

No Shores, the owner's own game. The client is strict TypeScript drawing with WebGPU only; the server and the game's
rules are Rust, with the server the sole authority. Everything else is in the Obsidian vault `bible/`: start at
`bible/Home.md`, and `bible/Hand-off.md` says where the work stands.

## Musts

- **The owner sets the vision.** Never invent game design. Record a decision only once the owner makes it, in the
  owner's words (`bible/04-Procedures/Recording a Decision.md`). When a choice is the owner's, ask.
  A question names only what the player sees or does, one effect a question, no code names or multipliers; for a new
  effect the owner names, first ask what it should look like, or which game's version they picture (a word for
  something the game has means that thing). Before asking, look for the answer in the owner's own words: their scope
  words ("for now", "only") settle scope, and an ask with one case today is built for the cases to come.
- **More organisation, less bloat.** Whatever comes from DFO Online comes over better organised and smaller.
- **Done means `cargo xtask check` passes in CI on the pull request's head.** Before a push, run `cargo xtask repo`
  and the tests of what changed (after `npm ci` once); the kit's pre-push hook refuses a push whose quick checks fail.
  CI runs the whole check, and a merge waits for it to be green.
- **Ask before merging or deploying.** A pull request for each change; merge into `main`, deploy or release only
  after the owner says yes, every time. A merge deploys the page, the site, the rooms and the bot, updates the Reddit
  app, and releases the desktop app when its code changed, so its yes covers them.
- **Follow the rules** in `bible/00-Rules/Rules.md`. A new rule or check needs the owner's agreement.
- **Verify before claiming.** Before saying something is not in the source, check the file it would be in; until
  then call the claim "unchecked". Say "tested offline" or "tested live"; never call something fixed without the
  check that shows it. A run that is not of the head names the commit it covered; `cargo xtask check` prints it last.
  A cause, and every fact a question or a status claim puts to the owner, is first reproduced (a failing test, a
  scratch run) or traced through the code that delivers it, and checked against standing rules; else it is called
  unchecked. The kit's question guard holds each question until a read-only check has passed it. Report an edit only
  once its result is back. When the owner reports a problem wider than what an audit found, ask where it happened
  before fixing; a player's report the owner passes on is measured and fixed from the code, saying which places the
  fix covers.

## Every session

The kit runs only in a cloud session, where `CLAUDE_CODE_REMOTE` is `true`. On the owner's own computer, skip steps 1
and 3 and the kit's scripts in step 4; read and rewrite the hand-off all the same.

1. From the repo root: `KIT_DIR=$PWD/tools/claude-toolkit REPO_DIR=$PWD bash tools/claude-toolkit/install-all.sh`.
   Read any FAIL line it prints.
2. Read `bible/03-Code/Toolkit.md` (how to use each tool and worker) and `bible/Hand-off.md`. Before resuming work
   from the hand-off or starting a new change, list the account's running sessions; if one names the same branch,
   plan or work, stop and ask.
3. Run `graphify update .`, then task-observer's scan:
   `bash ~/.claude/skills/task-observer/scripts/session-start-scan.sh ${SHARED_DIR:-$HOME/toolkit-data}/task-observer`.
4. At the end: `bash tools/claude-toolkit/claude-mem-save.sh`, then `headroom learn --project .` (it only suggests:
   keep a lesson only once checked against this file; say so if Gemini is unreachable, or if it finds no data because
   the session started in another folder), then `bash tools/claude-toolkit/held-branches.sh` (push each branch it
   lists, or say it will be lost) and `bash tools/claude-toolkit/pr-state.sh`, rewrite `bible/Hand-off.md`, and last
   `bash tools/claude-toolkit/toolkit-data.sh save` (the observation log, to the branch `toolkit-data`), so nothing
   logged after it is lost. In the hand-off, each open pull request is one line under "Open pull requests" (its
   number and title), appended to that list; its detail stays in the pull request.

When a tool is skipped, clashes or misfires: fix the setup, log it with task-observer, and propose the rule change.
Rules for keys, security and deploys need the owner's named approval.

## Commands

- `cargo xtask check`: everything CI runs, both languages. `cargo xtask repo`: only the repo checks.
- `npm run dev`: the client in a browser with WebGPU.

## Porting and pull requests

- Take only picks the owner approved in `bible/06-Port/Pick List.md`; follow `bible/04-Procedures/Porting from DFO.md`.
- A pull request says what changed, why, and how it was tested. History goes there, never in the code or the bible.
