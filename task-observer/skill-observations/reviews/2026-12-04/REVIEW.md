# Observations review — 2026-12-04

227 open notes (222 open, 5 with a broken or non-standard header), read in full in four slices against main at
d801ed20: A the kit, B workers, C pictures and the forge, D records, questions and tests. Each note's verdict and
evidence is in `result-A.md` to `result-D.md` beside this file; where one number is held by several notes, the
result files add the note's slug.

- **Already done, to be closed:** 16 (each with the file and line showing it).
- **To drop:** 12 (duplicates, one-offs, or obsolete).
- **To act on:** 199, grouped into the 14 decisions below.

Checked by the lead before this was written (each a grep or a read): the push check runs no `cargo fmt` or clippy;
`npm run fixtures` leaves out the two room fixtures the worker start builds; seven asset workflows publish from any
branch; the Bash guard's CI-poll pattern misses `/jobs`; `.gitignore` has no `CLAUDE.local.md`; the long-line message
names only "tools/rewrap"; 0434's text survives at toolkit-data 0325f11d.

"Barrier" means a script or check that stops the mistake; "note" means a line in a bible note. A new rule or check
needs the owner's yes; deploys, workflows, keys and security need the owner's named yes; kit and worker-rule fixes go
in under the owner's standing order. Many of these are the 27 November decisions only partly built.

## Decisions, in plain words

1. **The push check catches what CI keeps catching** (barrier; your yes, new checks). Formatting, Rust lint, the
   deploy tests, shader syntax and the room's agreement tests still fail only in CI, each a 25 to 50 minute round;
   format alone has failed four times. Fix: the push check runs each when its files changed. A: 394, 488; B: 413,
   497; C: 434, 464, 385; D: 479, 501, 506.
2. **Tests read freshly built files** (barrier; approved 27 Nov, half built). Tests still ran on stale or missing
   built files and showed failures that were not real, sixteen times. Fix: the one rebuild command covers everything
   the tests read, and a test that finds a stale file says so and names the command (that refusal is a new check:
   your yes). A: 432, 480, 483, 476; B: 393, 412, 433, 497; C: 445, 502, 425, 403; D: 466, 467, 469, 490, 369.
3. **Publishing only from main** (workflow; your named yes, already in the hand-off). Seven asset workflows publish to
   R2 from any branch, so every branch that merges main is refused by the push guard: twenty notes of friction. Fix:
   those workflows publish on a push to main only (a branch can still run one by hand); meanwhile the push guard
   lists every workflow a push would start in one message. A: 348, 352, 353, 390, 400, 439, 486; C: 408, 431 (two),
   448, 452; D: 354, 356, 395, 396, 401, 405, 455, 465.
4. **Builds never trample each other** (barrier; kit, standing order, but three are new refusals: your yes). The disk
   filled again, builds shared one folder across checkouts, `npm ci` emptied a linked folder, and slow suites hit the
   foreground limit. Fix: one build at a time, a second checkout never builds into the main one's folder, `npm ci`
   refused where the folder is linked, slow suites start in the background. A: 478; B: 312, 313, 432, 458, 492, 362,
   461, 482, 489, 434, 455, 460, 491, 494, 503.
5. **Helpers start right and are audited** (kit, standing order). Helpers started on main instead of the lead's
   head, didn't know their shell's refusals, measured from the wrong base, skipped pinned tests their change reached,
   reported drawn changes proven on a stand-in, wrote tests that could never fail, and undid revert checks by
   restoring whole files. Fix: the start script and the exit audit check each of these. B: 429, 491, 494, 456, 490,
   383, 392, 309, 347, 442, 457, 428; C: 342, 471, 472; D: 487, 504, 370, 447, 499, 323, 446.
6. **Facts checked before they reach you** (barrier and CLAUDE.md; your yes). Questions and status reports stated
   facts unchecked, asked what you had already said, or overrode your choices with Claude's own: "Verify before
   claiming" broken three or more times. Fix: a read-only checker reads each question before it goes to you, and
   CLAUDE.md says to look for the answer in your own words first. B: 364, 484, 489, 493; C: 466, 371, 387; D: 311,
   456, 465, 484, 357, 367, 488.
7. **Parallel sessions and large pull requests** (kit, plus a CLAUDE.md line and a size limit: your yes). Sessions
   started on work another was doing; the hand-off has grown to 763 lines with a merged pull request missing; five open
   pull requests touch 140 to 512 files. Fix: the state script warns of another session on a branch, lists stale and
   missing hand-off lines, and flags a branch past a size you set. D: 460, 475, 482, 457 (two).
8. **The picture tools say why they fail** (kit, standing order; approved 27 Nov, part built). Picture runs still lose
   minutes to silent failures: a refused R2, a build in the wrong folder, a development-only setting on a production
   page, a lock that starves one waiter, a probe tied to one port. Fix: each prints its cause and stops. C: 404, 453,
   465, 398, 496, 386, 358, 387, 371, 435, 456, 462, 458, 339, 459, 454, 403, 464, 466, 474, 355, 457, 488, 500;
   D: 349.
9. **Test hooks for pictures** (development builds only; the hour hook approved 27 Nov, the rest your yes). Hold the
   world's hour still; start a sea fight offline; set the player's health when playing alone. C: 324, 500, 496, 341,
   439, 326.
10. **Guards against known slips** (kit, standing order; one is a new check, your yes). Commits pushed past their
    hooks, a check chained with `;` letting a commit through, `git reset --hard` over uncommitted work, test output cut
    short with `head`, the CI-poll guard missing a form, an edit sent inside a compound command that never ran, a
    refused commit leaving files staged. The new check: the quick repo checks at commit time, not only at push.
    A: 336, 414, 360, 378, 365, 470, 422, 407, 463, 420, 423; C: 464, 466, 406; D: 411, 444.
11. **The forge and R2** (your named yes: R2 writes, workflows, the network). A render request that doesn't say where
    it runs; the forge's publish reading the shared manifest at two moments; the mirror's outputs unreachable from a
    session; a black strip published; GitHub's run storage refused by the network. A: 373, 437, 410; C: 438, 388,
    426, 451, 427, 449, 450, 498.
12. **New repo checks** (each your yes). Layout offsets written by hand in tests; tests that pass on a lucky seed;
    page tests reading files CI never builds; history written into the bible; numbers two pull requests can both take;
    the schema check's base in CI; the long-line message naming the rewrap command. A: 382, 487; B: 463, 507; D: 438,
    440, 461, 443, 477.
13. **Lessons written into the notes** (notes; one yes for all). About 40 one-line lessons on tests, merges,
    measuring, pictures and the forge, each where it belongs; plus small tool fixes (CLAUDE.local.md ignored by git,
    shellcheck pinned, the music measures repeatable, measure.mjs's output formatted, the audio stand-in tested). A
    secret scanner pinned by its hash is security: your named yes. The rest of the result files' single findings.
14. **The observation log fixed** (kit, standing order). 38 note numbers are each held by two or more notes (42 with
    the archive); one note lost its text in a save (recoverable); nine headers are missing or unclosed; most recent
    notes drift from the format. Fix: renumber, restore the lost text, and the save refuses a log with a shared number
    or a missing header. B: 335.

## The owner's answers (2026-12-04)

> Which fixes to make: "All 14 (Recommended)"

> Publishing only from main: "Main only (Recommended)"

> A pull request size flag: "Flag past 100 files (Recommended)"

After the second pass, in PR #380's session, asked "May the kit install a secret scanner, pinned to an exact download,
so a session can check the repository's whole history for leaked keys?": "sure". Asked "Do you approve, by name,
today's decision 11? It covers changes to the publishing workflows for the forge's figures, their uploads to storage,
and which network hosts a session may reach.": "yes". Decisions 13's scanner and 11 now have the owner's named yes;
neither is built yet. Not answered: a pull request for the five staged kit patches, and decision 12's patch-notes
check.

Asked again in the pending-observations session (its check could not find the first answers in the life-skills
session's transcript before 15:20): "Shall this session build decision 11?": "Yes, build it". "Shall this session
add [the pinned secret scanner]?": "Yes, add it". The five staged kit patches went into #380 (commit 2f36cfb3).

## Second pass, 2026-12-04 15:00-15:30 UTC: bookkeeping, a bounded apply slice, the review closed

Run as a sub-agent of the session that ran the first pass, after the container restarted at 14:55 and the
session-start hook, reading `last-review-date.txt` (2026-11-27), offered the review again; the owner said "Yes, all of
it". `review-started.txt` still read `started 2026-12-04`: the first pass had read the log and recorded the owner's
answers, then gone on to its apply phase (#378 and #379 merged, #381 open) without its Step 7. This pass did not read
the whole log again: Step 3's read is the first pass's, today, at d801ed20 (`result-A.md` to `result-D.md`). It re-ran
the presence check where `main` moved since (#377, #378, #379), ran the log's bookkeeping over every file, applied one
bounded slice as repo patches, and wrote Step 7.

### Updated skills

None. The only skill observations name is task-observer, which is maintained upstream (its frontmatter names
github.com/rebelytics/one-skill-to-rule-them-all): never edited here; after the routing check no open entry is about it.
0 bundles staged, 0 bundles presented.

### Workspace files written directly

- `observation-log/`: frontmatter edits listed below (status, resolved, resolution, parked_until; `id`,
  `siblings_checked`, `skill` and `target_file` where the header checks or the routing check found them wrong; a
  one-line routing note at the end of 18 bodies).
- `observation-log/archive/.id-floor`: 564 to 567 (the highest number issued; see Log integrity).
- `activation-tiers.txt`: rewritten for today (no tier changed).
- `last-review-date.txt`: 2026-12-04. `review-started.txt`: `completed 2026-12-04`.
- `skill-updates/PENDING.md`: created, with one entry: the repo patches.

### Repo patches staged (`skill-updates/2026-12-04/repo-patches/`)

The slice: the small tool fixes of decisions 12 and 13 that no open pull request touches, so they cannot collide with
#381 or the feature branches. 01 the long-line message and rewrap (0382, 0535, 0553, 0458); 02 `.gitignore` takes
`CLAUDE.local.md` (0359); 03 the music measure writes Prettier's layout (0381); 04 the patch-notes line in the pull
request template (0424, partly); 05 the session-start hook names an unfinished review instead of offering a new one
(this pass's own finding). Each applies to the checkout and to origin/main; tests and hashes are in `PENDING.md`.

### Observations actioned

- 0053 (unparked: PR #257 merged 2026-11-28; the width check is in `cargo xtask repo`)
- 0484 (applied by #379: the question guard and CLAUDE.md's "every fact")
- 0382, 0535, 0553, 0458 (patch 01), 0359 (patch 02), 0381 (patch 03): actioned as staged, each resolution naming its
  patch; they are "actioned, awaiting install" until a pull request with the patch merges.

Left open on purpose: 0424 (patch 04 covers the template; the merge-time check it also asks for is a new check, the
owner's yes); 0475 (CLAUDE.md's step 2 now covers it, its open-pull-request half rides #381's ANOTHER SESSION flag).

### Family coherence

No multi-skill observations. No `skill-families.md`: every open entry targets a repo file, so there is no family of
user-owned skills to audit. 14 observations were logged without a sibling check (the field missing); each got the
check now: a repo file, no family.

### Parked

None left. 0053's condition (PR #257's merge) was met on 2026-11-28 and it was closed.

### Arrived during this run

None (Step 6 re-scan: no file arrived or left; positive control named its throwaway file).

### Log integrity

- Duplicate ids: none, before or after.
- Floor lag: `.id-floor` read 564 with 0565 to 0567 on disk. Cause, from the toolkit-data branch: at 14:34:57 a save
  (commit 479113d1, the #380 session adding its freesound note as 0564) set the floor back from 566 to 564, because
  `toolkit-data.sh save` rebases with `-X theirs` and so takes the saving session's lower floor; the renumber that
  then moved that note to 0567 (27aa470c) never raises the floor either. The third such regression (0335 records two
  earlier today). Raised to 567 by hand. The fix belongs in `toolkit-data.sh` (write the higher of the floor and the
  highest number after the rebase and the renumber), which #381 is changing: not patched here.
- Header conformance (first measured run): 15 hits, 15 true defects, 15 normalised: 14 missing `siblings_checked`,
  one `id` (0458's file said 457, its number since the morning's renumber). The check stays a report.
- 23 resolved files had no `resolved:` date and so could never archive; each got today's.
- `skill:` routing: 22 entries named no skill that performs their fix: `["task-observer"]` or `task-observer` (0483,
  0484, 0489, 0551, 0542, 0545, 0547), `dispatching-parallel-agents` (0554), descriptive strings (0430, 0439, 0468,
  0470, 0475, 0476, 0477, 0478, 0480, 0519), none at all (0372, 0446, 0549, 0552). Each now `skill: []` with its
  `target_file:`. Qualified (`plugin:name`) / bare names in `skill:`: 0 / 8 before, 0 / 0 after.
- `type:` drift: 114 of the 170 open entries use a type outside open-source / internal (friction, correction, …), 13
  none. Not changed (no rule allows a review to rewrite it); the save's header refusal in #381 is the barrier.
- Inbox: not read: no user-scoped inbox store exists on this machine.
- `checkpoints.log` holds no `loaded <skill>` line: nothing calls the skill's `scripts/skill-load.sh`, so the
  load-lookup audit has nothing to compare.
- Confidentiality: the five open `open-source` entries (0351, 0370, 0371, 0378, 0504) have general principles; their
  project names are context the owner's own log needs. Nothing stripped.

### Skipped (needs manual review)

- Step 0: no scheduler offer: the scheduler cannot reach this container's workspace (regime 2). A weekly reminder to
  run the review by hand is the route.
- The remaining 170 open observations were not re-read: the first pass read them today. They sit in its decisions:
  4, 5, 7 and 14 and the worker half of 6 are in open PR #381 and close when it merges; 1, 2 and 10 were with a
  "kit-gates" worker whose branch is not on origin (unchecked whether its work survived the 14:55 restart); 8, 9,
  11, 12 and 13 are not started, apart from this pass's slice. 11 (forge, R2, workflows) and decision 13's pinned
  secret scanner need the owner's named yes; "All 14" is not read as one.
- Not run: the xtask crate's build (patch 01's message was compiled alone), the browser music measure (patch 03's
  write path was checked on the committed figures).

0 bundles staged, 0 bundles presented (5 repo patches staged, listed above and in `PENDING.md`).
