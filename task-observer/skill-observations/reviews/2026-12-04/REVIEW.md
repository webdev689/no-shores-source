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
