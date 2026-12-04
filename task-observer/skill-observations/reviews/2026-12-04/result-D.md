Slice D, read 59 of 59 (every file in full, body included), checked against the repo at d801ed20 (= origin/main).
Primary verdicts: ACT 48, DROP 4, DONE 2, BROKEN 5. Content verdicts, BROKEN included: ACT 52, DROP 5, DONE 2.

Ids repeat across the log, so each line names its file too. "Cluster" names the cluster under "Clusters to act on".

## Verdicts

- #311 (0311-open-questions-go-stale) ACT - no note tells a walk-through of Open Questions to check each entry
  against the code first; `grep -rn -i 'open questions' CLAUDE.md bible/04-Procedures bible/03-Code/Toolkit.md` is
  empty, and Open Questions.md:6 says only "Decisions waiting on the owner. None is in force until the owner decides
  it". Cluster: Facts put to the owner.
- #321 (0321-dfo-source-repo-unnamed) DONE - the procedure now names DFO's repository; `Porting from DFO.md:15`
  "DFO's source is the repository `Lattymoy/dfo-online-source`: a cloud session attaches it and clones it shallow,".
  Whether it is the right one is #389.
- #349 (0349-r2-refused-fixed-by-switching-network) ACT - the advice still names an environment this account does
  not list. `check_tools.py:883-884` "start the session in ' 'the `no-shores-source` environment, whose network rule
  allows the R2 host"; `Toolkit.md:34` "so start the session in `no-shores-source`"; `Hand-off.md:573-574` "The
  `no-shores-source` environment that the kit's R2 advice and the Toolkit note name is not listed for this account
  (observation 349)". Cluster: R2 advice.
- #354 (0354-handoff-branch-push-starts-publishing-after-main-merge) ACT - 10 workflows still have push paths and
  no branch filter (modules, freesound, wreck, ships, flora, figures, dungeon-modules, island-modules, lattice,
  forge-stage: read with python yaml over `.github/workflows/*.yml`), so `pre-push:126-130` refuses every catch-up
  that carries their paths. `grep -n publish tools/claude-toolkit/pr-state.sh` is empty. `Hand-off.md:314-318`
  still waits on the owner for "`branches: [main]`". Cluster: Publishing from a branch.
- #356 (0356-merge-main-would-start-publish) ACT - the push-guard row names no way out. `Toolkit.md:80` ends "A
  branch that merged `main` where `main` changed such a path is refused too: the push would start that workflow." In
  Toolkit.md, `merge-tree` appears only at :105, the auditor's conflict check. Cluster: Publishing from a branch.
- #357 (0357-owner-asks-for-the-mechanism-not-todays-case) ACT - CLAUDE.md has nothing on an ask built for cases to
  come. `grep -n -i 'future' CLAUDE.md` is empty; the only question rule, `CLAUDE.md:11-12`, is "for an effect the
  owner names, first ask what it should look like". Cluster: Asking what the owner already said.
- #363 (0363-decisions-index-files-owner-decision-under-claude-calls) DROP - obsolete: the index no longer has
  hand-kept sections. `grep -n '^## ' bible/05-Decisions/Decisions.md` is empty; `Decisions.md:14` is
  `![[Decisions.base]]`, whose views filter on properties (`Decisions.base:9-10` `type == "decision"`, `status ==
  "in force"`; `:21` `type == "claude-calls"`). A note's type now decides where it lists.
- #366 (0366-page-tests-read-no-bake) DROP - duplicate of #369: the same incident (#265, `localRoom.test.ts`
  reading `generated/nodes/saltgrass-downs.json`) and the same proposal, near word for word. #369 has the complete
  header; this one has no type, target_file or siblings_checked.
- #367 (0367-player-report-no-where-to-ask) ACT - the rule that drew four questions stands unchanged.
  `CLAUDE.md:26` "When the owner reports a problem wider than what an audit found, ask where it happened before
  fixing." It has no exception for a player's report passed on (`grep -n -i "player.s report" CLAUDE.md` is
  empty). Cluster: Asking what the owner already said.
- #369 (0369-page-tests-read-no-bake) ACT - no check stops a page test reading the bake. `client_tests.rs:1-7`
  refuses only Rust source ("a client test reads the rules' Rust source"); `grep -n generated/
  crates/xtask/src/checks/client_tests.rs` is empty. Today no test reads `generated/nodes`: the grep over
  `client server --include='*.test.ts'` finds only `server/roomsDeploy.test.ts:76`, a filter. The "lucky seed" half
  is covered by `Testing.md:66`. Cluster: Page tests read only what CI builds.
- #379 (0379-json-conflict-side-pick-resurrects-deletions) ACT - no procedure covers deletions in a content JSON
  conflict. `grep -n -i 'delet\|json' "bible/04-Procedures/Branches and Merging.md"` finds only :26, "delete the
  branch". Cluster: Deletions across a merge.
- #380 (0380-main-adds-use-of-removed-cue) ACT - same gap: `Branches and Merging.md:18-21` diffs number registries
  only. Nothing says to grep main's new code for ids the branch deleted. Cluster: Deletions across a merge.
- #389 (0389-dfo-repo-path) ACT - the procedure names a repository this account cannot reach.
  `Porting from DFO.md:15` names `Lattymoy/dfo-online-source`. `Hand-off.md:304-306` says it is one "which this
  account cannot reach; the window motion was read from `webdev689/dfo-online-reference` (`f0a0d06d`). Which one the
  procedure should name is the owner's." Cluster: Which DFO repository.
- #391 (0391-vale-loudness-window-shared-boss-level) ACT - the render's noise still starts at random offsets.
  `client/src/game/audio/music/synth.ts:277` `start(begins, Math.random() * 0.9)` and `drumVoice.ts:67` `start(when,
  Math.random() * 0.9)`. `tools/music/render.mjs:21-24` seeds only the arranger's die. Cluster: Repeatable music
  measures.
- #395 (0395-handoff-branch-restart-vs-push-guard) ACT - Toolkit.md does not mention the fast-forward hand-off
  commit on the old merged head, and `pre-push:10` says "branch deletes are not checked". Cluster: Publishing from a
  branch.
- #396 (0396-merging-main-trips-publish-guard-on-handoff-conflict) ACT - the same missing way out as #356, for a
  hand-off line (`Toolkit.md:80` as above). Hand-off-only pull requests still pile up: #292, #355, #367 and #373 are
  open (gh api pulls?state=open). Cluster: Publishing from a branch.
- #401 (0401-publish-yes-blocked-by-auto-mode) ACT - neither the note nor the hook covers the auto-mode refusal.
  `Toolkit.md:80` says only "`ALLOW_PUBLISH=1 git push ...` only with the owner's yes". `pre-push` has no dry run
  that lists every workflow before the question: `publishing()` (`pre-push:61-87`) runs only inside a real push.
  Cluster: Publishing from a branch.
- #405 (0405-cue-test-vs-publish-path) ACT - editing `content/audio/freesound.json` on a branch still starts
  `freesound.yml`: no branch filter (the yaml read above). No note says to ask early when a removal orphans a cue.
  Cluster: Publishing from a branch.
- #411 (0411-ci-job-log-tail-hides-failure) ACT - Toolkit's CI line does not say how to read a long job whole.
  `Toolkit.md:158-159` "Read every failed run you caused." `grep -n 'jobs/' bible/03-Code/Toolkit.md` is empty.
  Cluster: Test output read whole.
- #424 (0424-patch-notes-title-on-its-own-line-is-ignored) ACT - the template is still ambiguous.
  `.github/pull_request_template.md:7` is a bare `## Patch notes`, and :9 says "a title after "Patch notes:"". The
  parser takes a title only on the heading line: `site/patchNotes.ts:25`
  `/^##[ \t]+Patch notes(?:[ \t]*:[ \t]*(.*?))?[ \t]*$/im`. Cluster: Patch notes title.
- #441 (0441-navmesh-drops-cut-off-parts-silently) ACT - the drop is documented, but no testing advice goes with it.
  `Navmesh.md:74-75` "Only the largest part a walk or a link joins is kept". `grep -n -i 'walkable\|navmesh'
  bible/03-Code/Testing.md` finds only :98, about bake digests. Cluster: Probe test for a new walkable piece.
- #443 (0443-merge-main-hides-number-and-signature-clashes) ACT - the rule exists, and the tool covers only three
  spaces. `Branches and Merging.md:18` "On a merge, diff every number registry both sides touched" (since 11-30,
  before this 12-01 slip). `numbers-in-flight.sh:79-81` reads only asks, refusals and foe types; dice purposes
  (`crates/gear/src/dice.rs:68` `Furniture = 3_400`) and fleet event kinds go unread. Cluster: Number spaces.
- #444 (0444-summary-filter-hid-test-results) ACT - the rule exists and was broken by the controller.
  `Toolkit.md:70` "reads, greps, diffs, test runs and `git push` stay exact"; brief template :38-39 "read failures
  from the raw log ..., never from a summary". No guard refuses a test run piped into `head`: `grep -n -i
  'head\|tail' tools/claude-toolkit/hooks/rtk-guard.py` matches only `MERGE_HEAD` (:14, :62, :64, the stash refusal). Cluster: Test output read
  whole.
- #455 (0455-test-merge-of-main-in-a-scratch-worktree) ACT - no note says where to build and test a merge of main.
  `grep -n -i 'worktree add\|merge --no-commit' bible/03-Code/Toolkit.md "bible/04-Procedures/Branches and
  Merging.md"` is empty. Cluster: Publishing from a branch.
- #456 (0456-question-facts-checked-before-asking) ACT - CLAUDE.md covers only causes. `CLAUDE.md:24-25` "A cause
  put to the owner is first reproduced ... or traced ...; else the question calls it unchecked". Nothing covers the
  facts a question's text or options state. Cluster: Facts put to the owner.
- #457 (0457-handoff-keeps-merged-write-ups) ACT - the hand-off is still 762 lines (`wc -l`, against 777 then), and
  Next runs from :323 to the end. No check measures it: `grep -rn -i 'hand-off' crates/xtask/src/` finds only a
  test string in `comments_tests.rs:92`. The open list is stale again: #373 is open (gh api) and
  `grep -c '#373' bible/Hand-off.md` gives 0. Merged write-ups no longer fill Next: no `- **` entry there says
  "merged". Cluster: Hand-off size.
- #457 (0457-mega-pr-collides-with-main) ACT - the rule exists and is broken again and again. `Branches and
  Merging.md:9` "A branch that cannot merge within a few days is too big: split it"; `:32` "No integration
  branches." Open pull requests (gh api): #352 512 files, #369 379, #368 253, #365 251 and #358 140, all opened
  12-01 to 12-03. Cluster: Pull requests too big.
- #457 (0458-rewrap-reflows-whole-paragraphs) ACT - half done. `rewrap.py:5-7` already stops the push "until a line
  has room for it" (tested: `test_rewrap.py:32` `test_the_push_stops_at_a_line_with_room_and_leaves_the_rest`), so
  the first suggestion stood before this 12-01 entry. Not covered: `Toolkit.md:27-28` says nothing of how far a
  reflow reaches, or of wrapping by hand where an open pull request edits the note. Cluster: Rewrap.
- #460 (0460-session-check-blind-to-unlisted-session) ACT - the resume check reads only list_sessions.
  `CLAUDE.md:35-36` "list the account's running sessions; if one names the same branch or plan, stop and ask".
  Nothing reads the branch's own commits: `grep -rn 'Claude-Session' tools/claude-toolkit/*.sh
  tools/claude-toolkit/git-hooks/pre-push` is empty. Cluster: Another session on the same work.
- #465 (0465-allow-publish-blocked-after-yes) ACT - a further instance of #401. It settles #401's "unchecked":
  an AskUserQuestion yes was refused, and a yes written in chat passed. No note says so (`Toolkit.md:80` as above).
  Cluster: Publishing from a branch.
- #465 (0465-owner-question-missed-a-same-shape-case) ACT - nothing asks a question about an exception's scope to
  list every case from the code's full list of kinds. `grep -n -i 'enumerat\|same shape\|every case' CLAUDE.md
  "bible/04-Procedures/Recording a Decision.md"` is empty. Cluster: Facts put to the owner.
- #475 (0475-duplicate-mac-skip-pr) ACT - the sessions check covers only a resume. `CLAUDE.md:35-36` "Before
  resuming work from the hand-off, list the account's running sessions". Nothing covers a change started from a
  one-line directive, nor a look at open pull requests on the same files. Cluster: Another session on the same work.
- #477 (0477-plan-wire-codes-unchecked) ACT - the codes were fixed in code (`crates/protocol/src/fleet.rs:167-168`
  `STRUCK_AT: u8 = 12`, `SAIL_LOST: u8 = 13`; `:177-178` `BARREL: u8 = 20`, `BLAST: u8 = 21`). The tool still
  cannot see this space: `numbers-in-flight.sh:79` reads only `crates/protocol/src/*wire*.rs`, and fleet.rs does not
  match that glob. Its "take one none of them holds" (`Branches and Merging.md:22-24`) never names main's own codes.
  Cluster: Number spaces.
- #479 (0479-tests-of-what-changed-miss-outside-importers) ACT - the push runs no tests. `pre-push:9` "the tests stay
  CI's"; `Making a Change.md:10-11` says "`node --test` on each TypeScript test of what changed" and nothing of
  importers elsewhere. Cluster: Pre-push leaves to CI what a quick step catches.
- #481 (0481-owner-answer-not-wired) ACT - `Recording a Decision.md:6-28` says how to quote and file a decision,
  with no step that traces it into the code it governs. `grep -n -i trace` over that note is empty. Cluster: A
  decision traced into code.
- #482 (0482-stacked-pr-base-moved-with-owner-decision) ACT - `pr-state.sh:10-31` compares each branch with
  `origin/main` only and never reads a base that is not main (`grep -n -i 'stack\|base_ref'` empty). The stack
  itself goes against `Branches and Merging.md:32` "Two changes that depend on each other go in order, the first
  merged before the second." Cluster: Another session on the same work.
- #484 (0484-claimed-dungeon-gap-without-reading-the-constant) ACT - `CLAUDE.md:21` "Verify before claiming" was in
  force and was broken in a status line. Its own text asks for a barrier on a second breach; #456 and #311 here, and
  group B's 0484-unchecked-fact-in-owner-question-from-worker-audit, are more. The instance was on #368's branch: on
  main, `crates/dungeon/src/dungeon.rs:18` `BLOCKS: (usize, usize) = (2, 5)` agrees with `Dungeons.md:163` "two to
  five blocks" (the branch state is unchecked). Cluster: Facts put to the owner.
- #487 (0487-notes-quote-test-bounds-that-drift) ACT - the rule exists, but nothing enforces it. `Testing.md:96-97`
  "A number the bible quotes names its command and is rerun when the code under it moves". `audit.py` reads no note
  (`grep -n -i 'bible\|number' tools/claude-toolkit/workers/audit.py` is empty). The drift named is on #368's branch
  (unchecked here). Cluster: Prose that states more than was shown.
- #488 (0488-owner-questions-past-plain-meaning) ACT - the rule that drove it is unchanged. `CLAUDE.md:11-12` "for
  an effect the owner names, first ask what it should look like, or which game's version they picture". Nothing
  limits it to new things, or says scope words settle scope. Cluster: Asking what the owner already said.
- #491 (0491-rewrap-only-takes-piped-output) ACT - Toolkit already gives the pipe (`Toolkit.md:27-28` "`cargo
  xtask repo | python3 -I tools/rewrap/rewrap.py` rewraps each one it names"). Uncovered: `rewrap.py:150` `for line
  in sys.stdin:` takes no file argument, and the workers' template never names rewrap (`grep -n -i rewrap
  tools/claude-toolkit/workers/brief-common-template.md` is empty). Cluster: Rewrap.
- #493 (0493-xargs-splits-vault-names-with-spaces) DROP - a one-off shell slip. It records no lasting harm, no
  command run (commands_verified is ""), and no target (target_file is []). Plain shell knowledge, not a repo
  finding.
- #501 (0501-pre-push-skips-clippy) ACT - the proposed rule already exists and was broken. `Making a Change.md:14`
  "`cargo clippy -q -p <crate> --all-targets -- -D warnings`, which the push guard does not run" (blame: e9a01fec8,
  12-01, before this 12-03 slip). `pre-push:104-105` runs only `cargo check`. Cluster: Pre-push leaves to CI what a
  quick step catches.
- #504 (0504-note-and-comment-stated-an-unplayed-mechanism) ACT - its own text calls it the second breach of
  "Verify before claiming" in prose. There is no barrier: `audit.py` and the brief template carry no check on
  behaviour sentences (`grep -n -i 'behaviour sentence\|doc comment' brief-common-template.md` finds only :24, about
  Serena). The instance is on #365's branch: `kept_from_low_tops` is not on main. Cluster: Prose that states more
  than was shown.
- #505 (0505-layers-check-found-after-building) ACT - `grep -n -i layers bible/03-Code/Toolkit.md` is empty. The
  layers rule is listed only in `Checks.md:83` ("client imports follow the declared layers") and `Code Map.md:5`
  (`crates/xtask/src/checks/layers.rs#LAYERS`). Neither says to read it before planning a cross-folder import.
  Cluster: Layers before planning.
- #506 (0506-pre-push-misses-rust-format) BROKEN - status `duplicate` is not one of task-observer's five
  (SKILL.md:440 "open | actioned | declined | superseded | parked"). Content: DROP, duplicate of #394
  (0394-pre-push-misses-rust-format, group A); the body says "Folded into 0394". Its finding feeds Cluster: Pre-push
  leaves to CI what a quick step catches.
- #323 (0323-mutant-revert-lost-edits) ACT - the rule exists, with no guard behind it. `Toolkit.md:112` "reverting
  each one's own lines alone (never the whole file or a stash)". No guard refuses `git checkout -- <file>` over
  uncommitted work: `rtk-guard.py:11-14` refuses three commands, `pkill -f`, gh polling and `git stash` during a
  merge. Cluster: Undoing a revert check.
- #370 (0370-test-built-the-room-in-another-order-than-the-node-door) ACT - `grep -n -i
  'opener\|production\|seen fail' bible/03-Code/Testing.md` is empty, so no line ties a hand-built fixture to the
  production opener's order. Cluster: Tests that cannot fail.
- #371 (0371-sweep-restores-only-foes) DONE - `crates/room/src/answer_tests.rs:185` `let (board, director, groups) =
  (room.board.clone(), room.director, room.groups.clone());` and `:190` `(room.board, room.director, room.groups) =
  (board.clone(), director, groups.clone());`. Its target was that one file.
- #438 (0438-page-reads-fight-numbers-at-hand-kept-offsets) BROKEN - the frontmatter opens with `---` and never
  closes (`grep -c '^---$'` = 1). Content: ACT, half done. The page imports the offsets
  (`client/src/combat/fighting.ts:24` `import { ACTION_AT, ARMS_AT, BLOWS_AT, MISSED_PARRY_AT } from
  '../rules/fighters.ts'`; defined at `client/src/rules/fighters.ts:95-98`). Two tests still count by hand:
  `client/src/combat/lowHealth.test.ts:137` `fighter[BODY_FLOATS + 3], fighter[BODY_FLOATS + 4]` and
  `client/src/rules/combatRules.test.ts:80,84` `fighter[BODY_FLOATS + 1]`. This breaks `Testing.md:74-75` "Wire
  inputs built from their layout ... never as a list of numbers". Cluster: Hand-kept layout offsets.
- #440 (0440-chaotic-seed-tests-move-with-any-rule-change) BROKEN - the frontmatter never closes (`grep -c '^---$'`
  = 1). Content: ACT. `Testing.md:66` "not through a lucky seed" and `:91` "sweeps ... over 10 or more seeds" stand;
  the test now takes six (`crates/foes/tests/groups.rs:138` `for seed in 1..=6`). Nothing makes an emergent-property
  test sample a dozen seeds or say over how long the property holds. Cluster: Lucky-seed tests.
- #446 (0446-revert-check-with-scratch-copy) BROKEN - the frontmatter never closes (`grep -c '^---$'` = 1).
  Content: ACT, a second instance of #323 after `Toolkit.md:112` was written (blame ^de819cd2, 11-30). There is
  still no guard (`rtk-guard.py:11-14`). Cluster: Undoing a revert check.
- #447 (0447-tiles-invisible-to-colours-drawn) BROKEN - the frontmatter never closes (`grep -c '^---$'` = 1).
  Content: ACT. Its own condition, "if a second test needs it", is met. `tilesDrawn` is now copied twice:
  `client/src/combat/hud.test.ts:133` and `client/src/combat/seaReadout.test.ts:68`. Neither is in `nodes.test.ts`,
  against `Testing.md:81-82` "the copies fold into the helper". Cluster: Tests that cannot fail.
- #461 (0461-layout-tests-move-with-any-geometry) ACT - `Testing.md:66` covers "never a seed". Nothing covers
  budgeting a round for knock-on layout failures in a brief: `grep -n -i layout
  tools/claude-toolkit/workers/brief-common-template.md` finds only picture rules (:53-57). Cluster: Lucky-seed
  tests.
- #466 (0466-stale-room-wasm-native) ACT - `package.json:18` `"fixtures": "npm run -s schema && npm run -s wasm &&
  cargo test -q --locked -p protocol"` still does not write the room-wasm native layouts. Only the worker start
  does: `run-worker.sh:61-62` `cargo test -q -p room written_for && cargo test -q -p room-wasm
  every_elite_dungeon_answers`. Cluster: Fixtures the page's tests read.
- #467 (0467-page-suite-needs-rust-fixtures) ACT - same evidence: `package.json:18`, against `run-worker.sh:61-62`.
  The room fixtures come from `crates/room/src/public/page_numbers_tests.rs:11`
  `the_rooms_numbers_are_written_for_the_page`, which `npm run fixtures` never runs. Cluster: Fixtures the page's
  tests read.
- #469 (0469-local-wire-fixtures) ACT - `Testing.md:51-55` already says which tests write what. Four sessions
  stumbled on it anyway (#466, #467, #469, #490, all after it was written, blame ^47000e71 11-30), so a note is not
  enough. Cluster: Fixtures the page's tests read.
- #483 (0483-scratch-probe-module-removal-orphans-attribute) DROP - a one-off. The build refused the orphaned
  attribute at once, with no lost work and no CI round, and its own siblings_checked says "instance-specific, no
  propagation".
- #490 (0490-client-tests-need-protocol-fixtures-and-wasm) ACT - as #466. Also, only `cues.test.ts` names its
  command in its failure (per its siblings_checked; not re-grepped). Cluster: Fixtures the page's tests read.
- #499 (0499-stays-test-must-start-where-move-shows) ACT - Testing.md has no line on where a no-change test starts
  (`grep -n -i 'nothing changes\|no-change\|cannot fail'` empty). `Toolkit.md:112-114`'s revert check applies only
  to audit fixes. Cluster: Tests that cannot fail.

## Clusters to act on

The previous review's decisions are named where they apply: "approved 11-27 decision N, not built" or "partly built".

1. **Publishing from a branch** - #354, #356, #395, #396, #401, #405, #455, #465 (0465-allow-publish) - 8.
   Target: `.github/workflows/{modules,freesound,wreck,ships,flora,figures,dungeon-modules,island-modules,lattice,
   forge-stage}.yml`; `tools/claude-toolkit/git-hooks/pre-push`; `bible/03-Code/Toolkit.md:80`.
   Change: give each publishing workflow's push trigger `branches: [main]` (each can still run by hand). A merge of
   main into a branch then starts nothing, and every member's friction goes. Until then, the kit and the note:
   - pre-push gains a dry run that prints every workflow a push would start, so one question names them all.
   - The push-guard row names the ways out: move the branch's own lines clear of main's hunks and check `git
     merge-tree`; build a hand-off commit on the old merged head as a fast-forward; test a main merge in a scratch
     worktree; ask for ALLOW_PUBLISH in chat, since an AskUserQuestion yes was refused (#465).
   - #401's other idea, leaving out files equal to main's, would push past what GitHub's paths filter runs on, as
     #395 notes; unchecked against GitHub's docs.
   Kind: workflow/deploy change (the root); kit fix plus note (the interim).
   Yes: the workflow change needs the owner's named approval (it is already waiting at `Hand-off.md:314-318`). The
   dry run goes in under the standing order. The note goes with the yes for the notes (as 11-27 decision 12).
   Not a rule failure: the guard (approved 11-27 decision 1, built) did its job each time. The workflow change is
   the structural fix.

2. **Pre-push leaves to CI what a quick step catches** - #479, #501 (and #506's finding, a duplicate of #394) - 2.
   Target: `tools/claude-toolkit/git-hooks/pre-push` `gate()`; `Toolkit.md:80`.
   Change: when Rust changed, add `cargo fmt --all --check` and `cargo clippy -q -p <changed crates> --all-targets --
   -D warnings`. When TypeScript changed, run `node --test` on the `*.test.ts` files that import a changed module.
   Kind: barrier. The rule broke twice or more: `Making a Change.md:14` asks for clippy and was skipped (#501), and
   format failed three times (#394, #489 and #506, folded).
   Yes: a new check, so the owner's agreement. The format half already waits at `Hand-off.md:312-313`. Approved 11-27
   decision 1 named "lint or format errors" among its causes and is partly built: the hook runs ESLint and `cargo
   check`, but not clippy or rustfmt.

3. **Fixtures the page's tests read** - #466, #467, #469, #490 - 4.
   Target: `package.json:18` `fixtures`; the page tests that read `target/`.
   Change: `npm run -s fixtures` also runs `cargo test -q -p room written_for && cargo test -q -p room-wasm
   every_elite_dungeon_answers`, as `run-worker.sh:61-62` already does. A test that reads `target/` names that
   command when the file is missing.
   Kind: barrier. `Testing.md:51-55` already says it, and four sessions still met it.
   Yes: approved 11-27 decision 7 ("one command rebuilds everything the tests read"), partly built: the worker start
   has it, `npm run fixtures` does not.

4. **Facts put to the owner** - #311, #456, #465 (0465-owner-question), #484 - 4. Related outside this slice: group
   B's 0484-unchecked-fact-in-owner-question-from-worker-audit.
   Target: a kit hook on AskUserQuestion; `CLAUDE.md:21-26`; `Recording a Decision.md`.
   Change: before a question or a status claim goes to the owner, a read-only checker reads it. It checks each fact
   the text and options state against the code and notes. It lists every case of the same shape from the code's full
   list of kinds. It drops Open Questions entries already settled in code. A PreToolUse hook refuses an
   AskUserQuestion whose text has no checker pass recorded. The question itself stays plain, with no code names, as
   `CLAUDE.md:11` asks. Limit: a question typed in chat goes round the hook. The CLAUDE.md line widens "a cause" to
   "every fact a question or claim states".
   Kind: barrier. "Verify before claiming" broke three times or more.
   Yes: a new check on how Claude talks to the owner, so the owner's agreement. It extends approved 11-27 decision 11
   ("check a cause before putting it to you"), which is built for causes only.

5. **Asking what the owner already said** - #357, #367, #488 - 3.
   Target: `CLAUDE.md:11-12` and `:26`.
   Change: before a question, read the owner's own words for the answer. A word for something the game already has
   means that thing; ask "what should it look like" only of a new thing. Scope words in the owner's message
   ("currently only", "for now") settle scope. An ask that has one case today is built for the cases to come. A
   player's report passed on is measured and fixed from the code, with no "where" asked of the owner.
   Kind: CLAUDE.md rule. No written rule was broken: the written rules produced the over-asking. If it recurs, the
   cluster 4 checker also reads the owner's message for the answer.
   Yes: the owner's agreement.

6. **Prose that states more than was shown** - #487, #504 - 2.
   Target: `tools/claude-toolkit/workers/audit.py`; the reviewer step in `brief-common-template.md`.
   Change: audit.py prints each bible line that quotes a number the diff removed from code or a test bound, as "NOTE
   QUOTES <n>: file:line". The worker's reviewer pairs each behaviour sentence the diff adds to a note or doc comment
   with the test or play that shows it, or flags it.
   Kind: barrier. `Testing.md:96-97` and "Verify before claiming" broke at least twice (#504 calls itself the second).
   Yes: kit, standing order.

7. **Another session on the same work** - #460, #475, #482 - 3.
   Target: `tools/claude-toolkit/pr-state.sh` or a new kit script; `CLAUDE.md:35-36`.
   Change: at the start, and before the first push, the script fetches the branch. When its newest commit carries
   another session's `Claude-Session:` trailer from the last few hours, it prints "ANOTHER SESSION". It lists open
   pull requests that touch the files of a change begun from a one-line directive (one gh api read). For a pull
   request whose base is not main, it prints the base's new commits that touch `bible/05-Decisions` or
   `bible/07-Open`. CLAUDE.md step 2 then covers any new change, not only a resume.
   Kind: barrier, plus a CLAUDE.md line. The step 2 rule failed twice: missed in #475, blind in #460.
   Yes: the script is kit, standing order; the CLAUDE.md line needs the owner's agreement. It extends approved 11-27
   decision 11 ("look for another session ... before resuming"), which is built (`CLAUDE.md:35-36`).

8. **Hand-off size** - #457 (0457-handoff) - 1.
   Target: `tools/claude-toolkit/pr-state.sh`; optionally a vault check.
   Change: pr-state.sh prints the hand-off's line count. It lists each hand-off entry whose `#N` appears in a "Merge
   pull request #N" on origin/main (git only), and the open pull requests missing from "Open pull requests". A vault
   check refusing the hand-off past a set size is the stronger form.
   Kind: barrier. The prose rule (`CLAUDE.md:44-45`, `Hand-off.md:6-7`) was broken by many sessions; the note is 762
   lines with #373 missing.
   Yes: the pr-state.sh part is kit, standing order; the vault check needs the owner's agreement. It builds on
   approved 11-27 decision 11 (one line per pull request), which is built in words only.

9. **Pull requests too big** - #457 (0457-mega-pr) - 1.
   Target: `pr-state.sh` or a CI check; `Toolkit.md` (controller).
   Change: flag a branch whose diff against origin/main passes a set size (number of files), or a base that is not
   main. When the owner approves several listings at once, the controller proposes one pull request for each.
   Kind: barrier. `Branches and Merging.md:9` and `:32` are broken by five open pull requests of 140 to 512 files.
   Yes: a new check, so the owner's agreement; the owner sets the size.

10. **Number spaces** - #443, #477 - 2.
    Target: `tools/claude-toolkit/numbers-in-flight.sh`; tests in the crates that hold each registry.
    Change: the script also reads every explicit-number registry: dice purposes (`crates/gear/src/dice.rs`), fleet
    event kinds (`crates/protocol/src/fleet.rs`), event kinds and marks. It prints main's own taken values beside
    the pull requests'. Each registry without one gains a test that its values (and the ranges added to them) are
    distinct.
    Kind: barrier. `Branches and Merging.md:18-24` broke twice.
    Yes: the script is kit, standing order; the tests are ordinary tests under the pull request's merge yes.

11. **Tests that cannot fail** - #370, #447, #499 - 3.
    Target: `tools/claude-toolkit/workers/audit.py`; `bible/03-Code/Testing.md`; `client/src/combat/nodes.test.ts`.
    Change: audit.py runs each test file the worker added or changed against the base's code, with the non-test
    changes reverted in a scratch worktree. It prints "NEVER FAILS" for a new test that passes there, cleared only by
    a "not needed, because" line, as its MISSING lines are (`audit.py:54`). Testing.md gains three lessons: build a
    fixture through the production opener or in its order, naming it; read the channel the behaviour changes (tile
    keys, not colours); start a no-change test where the change would put it. The two `tilesDrawn` copies fold into
    `nodes.test.ts`.
    Kind: barrier plus note. "Failing test first" (brief template :30) broke three times.
    Yes: audit.py is kit, standing order; the Testing lines go with the yes for the notes.

12. **Test output read whole** - #411, #444 - 2.
    Target: `tools/claude-toolkit/hooks/rtk-guard.py`; `Toolkit.md:158-159`.
    Change: the bash guard refuses a test run (`cargo test`, `node --test`, `npm test`, `cargo xtask check`) piped
    into `head`, `tail` or `sort | uniq`, and says to write it to a file and grep `^not ok|FAILED|panicked`. Toolkit's
    CI line: read a failed long job whole, with `gh api .../actions/jobs/<id>/logs > <file>`.
    Kind: barrier plus note. `Toolkit.md:70` "test runs stay exact" was broken, and a truncated view hid failures
    twice.
    Yes: kit, standing order (a guard against a known slip, as in 11-27 decision 6).

13. **Undoing a revert check** - #323, #446 - 2.
    Target: `tools/claude-toolkit/hooks/rtk-guard.py`.
    Change: refuse `git checkout [<rev>] [--] <path>` and `git restore <path>` when the path differs from HEAD, and
    say to copy the file to the scratchpad and back.
    Kind: barrier. `Toolkit.md:112` "never the whole file" broke twice.
    Yes: kit, standing order (as 11-27 decision 6).

14. **Hand-kept layout offsets** - #438 - 1.
    Target: an ESLint `no-restricted-syntax` rule or the xtask client-tests check;
    `client/src/combat/lowHealth.test.ts:137`; `client/src/rules/combatRules.test.ts:80,84`.
    Change: refuse `BODY_FLOATS + <number literal>` outside `client/src/rules/fighters.ts`; the two tests import the
    named offsets.
    Kind: barrier. `Testing.md:74-75` broke in the page and three fixtures, and two tests still break it.
    Yes: a new check, so the owner's agreement; the two test fixes need only their pull request's merge yes.

15. **Lucky-seed tests** - #440, #461 - 2. Related outside this slice: group A's 0446-layouts-chaotic-to-content.
    Target: `crates/xtask/src/checks/` or the nightly sweep; the brief template.
    Change: either a check that refuses a seed loop in a test shorter than the 10 seeds `Testing.md:91` names
    (unless the line carries a reason), or a nightly run that shifts every test's seeds and reports which fail. A
    brief that moves layout paths budgets a round for the knock-on failures.
    Kind: barrier. `Testing.md:66` "not through a lucky seed" broke twice or more. Feasibility unchecked: 97 `for
    seed in` loops take literal ranges and no shared helper exists (`grep -rn 'SEED_SHIFT\|fn seeds()' crates` is
    empty).
    Yes: a new check, so the owner's agreement.

16. **Deletions across a merge** - #379, #380 - 2.
    Target: `bible/04-Procedures/Branches and Merging.md`.
    Change: after resolving a content JSON conflict, diff the file by id against both parents and confirm each side's
    deletions held. After merging main into a branch that deletes ids, grep main's new code for them before the
    tests.
    Kind: note (one instance of each).
    Yes: a procedure note, the owner's yes (11-27 decision 11's kind).

17. **Rewrap** - #457 (0458-rewrap), #491 - 2.
    Target: `tools/rewrap/rewrap.py`; `Toolkit.md:27-28`; `brief-common-template.md`.
    Change: rewrap takes file paths as well as piped output. Toolkit says the push cascades through full lines, so
    wrap by hand in a note an open pull request edits. The template names rewrap, and never textwrap.
    Kind: tool fix plus note.
    Yes: no new rule; the tool and template parts go in under the standing order, the Toolkit line with the yes for
    the notes.

18. **R2 advice** - #349 - 1.
    Target: `tools/claude-toolkit/check_tools.py:883-884`; `Toolkit.md:32-34`.
    Change: name the need, not an environment: R2's public bucket must answer. Move this session's network
    (get_environment, then switch_environment network_only) to an environment that allows it.
    Kind: kit fix plus note.
    Yes: kit, standing order.

19. **Which DFO repository** - #389 - 1.
    Target: `bible/04-Procedures/Porting from DFO.md:15`.
    Change: name the repository the owner confirms.
    Kind: note, after an owner decision; not game design, and already asked at `Hand-off.md:304-306`.
    Yes: the owner.

20. **A decision traced into code** - #481 - 1.
    Target: `bible/04-Procedures/Recording a Decision.md`.
    Change: once a decision is recorded, list each code path it governs (grep the behaviour, not the note's words).
    Change each with a test, or list it in the hand-off as not yet built.
    Kind: note.
    Yes: a procedure, the owner's yes.

21. **Patch notes title** - #424 - 1.
    Target: `.github/pull_request_template.md:7-9`.
    Change: the heading line shows the exact form, `## Patch notes: <title, or leave off the colon to use the pull
    request's>`.
    Kind: note (template text).
    Yes: no new rule; the pull request's merge yes.

22. **Page tests read only what CI builds** - #369 - 1.
    Target: `crates/xtask/src/checks/client_tests.rs`.
    Change: refuse a client or server test that reads `generated/` beyond `generated/messages`.
    Kind: barrier.
    Yes: a new check, so the owner's agreement.

23. **Probe test for a new walkable piece** - #441 - 1.
    Target: `bible/03-Code/Testing.md`, with a line in `Navmesh.md`'s limits.
    Change: a new stair, gallery or deck ships with a test that finds a path onto it and stands a body on its top.
    Kind: note.
    Yes: the yes for the notes.

24. **Layers before planning** - #505 - 1.
    Target: `bible/03-Code/Toolkit.md`.
    Change: before planning a cross-folder import in `client/src`, read its row in `layers.rs#LAYERS`. If the row
    forbids the import, ask the owner before writing code.
    Kind: note.
    Yes: the yes for the notes.

25. **Repeatable music measures** - #391 - 1.
    Target: `tools/music/render.mjs`; `client/src/game/audio/music/synth.ts:277`; `drumVoice.ts:67`.
    Change: the offline render hands the noise's start offset a seeded random, so a re-measure of unchanged music
    gives the same figures. The game keeps `Math.random`, so nothing the player hears changes.
    Kind: tool fix.
    Yes: no new rule; the pull request's merge yes.

None of these decides how the game looks or plays. #405's "which moment plays the cue" was the owner's, and the
owner has answered it.

## Log problems

- BROKEN: #438, #440, #446 and #447 open their frontmatter with `---` and never close it (`grep -c '^---$'` = 1).
  Everything after it, body included, reads as frontmatter. #506 has `status: duplicate`, which is not a
  task-observer status; it should be `superseded` (folded into #394).
- Ids held by more than one file. Inside this slice: 457 is held by 0457-handoff-keeps-merged-write-ups,
  0457-mega-pr-collides-with-main and 0458-rewrap-reflows-whole-paragraphs (its file is numbered 0458, its `id:` is
  457); 465 is held by 0465-allow-publish-blocked-after-yes and 0465-owner-question-missed-a-same-shape-case. Across
  the whole log (archive included), 20 of this slice's ids are shared: 311 (with archive/0311-check-tools-needs-
  repo-dir), 371, 438, 446, 455, 456 (4 files), 457 (5 files), 458, 460, 461, 465 (3), 466 (3), 482 (3), 483, 484,
  487, 488 (3), 490 (3), 491 (3), 493 (3). The log holds 41 duplicated ids in all (309 to 498). The renumbering
  `toolkit-data.sh save` promises (Toolkit.md:50) has not held.
- No title: #389, #475, #477.
- No `siblings_checked` (marked mandatory by SKILL.md): #366, #475, #477.
- Non-standard fields: #475 has `kind:` for `type:` and a string for `skill:`. #477 has `skill: porting
  (no-shores-source)`. #483, #484 and #487 have `skill: task-observer` and `target_file` as strings, with no
  type, date or area. #506 has no date or type, and free text in `target_file`. #366 has only id, title, date and
  status.
- `status: open` with `resolution:` filled: #438 ("The offsets now live in fighters.ts alone...") and #440 ("The
  test checks six seeds...").
- A wrong target: #461 names `bible/03-World/Layouts.md`, which does not exist; the note is
  `bible/02-Systems/Layouts.md`.
- No `commands_verified` though the body quotes commands: #479 (`node --test`) and #482.
- 26 files carry no body: their content sits only in frontmatter fields (`session_context`, `proposed_rule`). This
  is not BROKEN under the brief.

## Decisions the brief did not cover

- An entry that is BROKEN is counted once as BROKEN in the primary counts; its content verdict is given and counted
  separately in the second line of counts.
- Duplicate or follow-up: only a restatement of the same incident and proposal was dropped (#366 for #369; #506 for
  #394). A later instance that adds evidence stays ACT in its cluster: #465 against #401, #396 against #356, #446
  against #323.
- Where two entries duplicate each other, the one with the complete header is kept (#369 over #366, though 366 is
  the lower number).
- One-off: #483 and #493 were dropped as one-offs. A standing check or the build refused each slip at once, with no
  lost work and no CI round, and neither names a target. #371 is DONE, not dropped, because its one target file
  shows the fix.
- "Failed the same rule twice": counted when a written rule (CLAUDE.md, a bible note, the brief template) was in
  force and the failure recurred, across slices too. Cluster 5 is a CLAUDE.md rewording, not a barrier: the
  written rules caused the over-asking, and no rule was broken. Cluster 1's structural fix is a workflow change
  rather than a new check: the guard worked each time, and the cause is the workflows' missing branch filter.
- Clusters 4 and 6 break the same rule, "Verify before claiming". They are kept apart because the barriers differ: a
  gate on questions to the owner, and an audit of prose in a diff. Merge them if the owner wants one decision.
- Instances on unmerged branches (#484 and #487 on #368's; #504 on #365's) cannot be seen on main. Their gap (no
  barrier) was judged on main; the branch state is marked unchecked.
- #321 is DONE because its stated gap ("the bible did not say where DFO's source lives") is closed. That the named
  repository is unreachable is #389's finding.
- Open pull requests and their sizes were read with one read-only `gh api repos/.../pulls` call (GraphQL is refused
  here). No other network call was made.
- The previous decisions are cited as "partly built" where a part shows in the repo and a part does not (1, 7). 11-27
  decisions 6, 11 and 12 are cited as the kind of yes a cluster needs, not as unbuilt.
