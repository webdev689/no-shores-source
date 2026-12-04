---
type: reference
code:
  - crates/xtask/src/toolchain.rs#STEPS
  - crates/xtask/src/checks/mod.rs#run_all
  - crates/xtask/src/checks/html.rs#check_scripts
  - crates/xtask/src/checks/html.rs#check_pages
  - crates/xtask/src/shaders.rs#problem_in
  - crates/sweep/src/lib.rs#full
---
# Checks

`cargo xtask check` is the one command that says a change is done. CI runs it on every pull request and every push to
`main`, in three parts at once on runners of their own (`cargo xtask check rest`, `rust` and `page`): the rest (steps 1
to 5, 6's WebAssembly, 7 and 8), the Rust tests, and the page's tests with the WebAssembly and the files the Rust tests
write for them. The Rust tests are compiled once, into a nextest archive (`rust archive <file>`), and two runners each
run half of it in a checkout of the same commit (`rust 1/2 <archive>` and `rust 2/2 <archive>`), so the workspace's
tests are built on one runner, not two
([[Pull Requests Sample the World's Sweeps, the Full Sweep Runs Nightly, and Builds Link Faster]]);
`cargo xtask check rust`, and `rust 1/2` without an archive, build them where they run. A push to `main` whose merge is
code its pull request's check passed is not checked again
([[Main Deploys What Its Pull Request Passed, and the Check Runs in Three Parts]]); a newer merge's check cancels an
older run's parts on `main`, and that run deploys nothing
([[Pull Requests Merge Up to Date, and a Newer Merge Cancels an Older Check]]).

What a merge deploys, from `main` once its check passes (`ci.yml`): the rooms' workflow deploys the accounts and the
rooms; then, once the rooms have deployed or had nothing to deploy, the client goes to GitHub Pages and the site to
Cloudflare ([[The Page Publishes Only After the Rooms Deploy]]); the Discord bot deploys once the rooms' workflow has
had its turn; and the desktop app releases and the Reddit app updates ([[Desktop App]], [[Discord Bot]],
[[Reddit App]]). The accounts, the rooms, the bot, the desktop app and the Reddit app each go out only when what it is
built from changed since its last deploy.

The repo checks (8) run first, as they take a second, in the whole check
and in `rest`. Then each part, like the whole check, stops at its first failing step, in the order a failure is cheapest
to read; the Rust tests run to their end, so one run lists every failing test. The check runs in the checkout git names
from where it starts, and refuses to run where `CARGO_TARGET_DIR` points outside that checkout or the binary was built
from another one. Its last line gives the verdict, the commit and whether the tree held uncommitted changes:
`passed: checked <commit>, nothing uncommitted`, or `FAILED (<steps>): checked <commit> ...`, with
`; the tree changed during the check` when files changed while it ran.

Most of a part's time before its tests is the game's own crates compiling: CI keeps the dependencies built, per part,
with the Rust parts sharing theirs, and a fresh checkout rebuilds every crate of the workspace. Debug and test builds
keep line tables only, not full debug info, which makes a clean build nearly twice as fast and leaves the tests as
fast; a backtrace still names its files and lines. Builds on x86_64 Linux link with LLD, the faster linker Rust uses
there by default; linking is a small share of the time
([[Pull Requests Sample the World's Sweeps, the Full Sweep Runs Nightly, and Builds Link Faster]]). What a session
runs before a push is in [[Making a Change]]; the whole check is CI's.

1. **messages**: the Rust and the TypeScript for every network message, made from the schema with `flatc`
   (`npm run schema`), into `generated/`. Its first run on a machine installs the pinned `flatc`.
2. **format**: rustfmt, then Prettier.
3. **lints**: clippy on every crate and target, then ESLint; warnings are errors. Clippy also refuses clocks and
   every float method the platform may round its own way, such as `sin`, `exp` and `powf` ([[Agree to the Bit]]).
4. **types**: TypeScript, strict, for the client, the tests, the build's settings and three tools
   (`tsconfig.node.json`), the server's shell, the Reddit app, the site and the desktop app's shell: the six configs
   `npm run -s types` names.
5. **shaders**: every shader the client compiles, written out by `npm run shaders` into `target/shaders/` and
   validated as WGSL with naga, the front end wgpu builds on ([[Every Shader Is Checked Offline]]). WebGPU reports a
   shader that fails to compile only as a warning, so this is where a broken one is caught. A shader's code is the
   constant `createShaderModule({ code: … })` names, wherever its key stands, exported where it is made: a string, or
   a record of strings picked by a key; a call naming anything else, or no `code:` this can read, fails
   (`tools/shaderCalls.mjs`). `cargo xtask shaders` runs this step alone. naga is not Chrome's compiler (Tint), and
   accepts a bitwise operator (`&`, `|`, `^`, `<<`, `>>`) sharing an expression unparenthesised with another, which
   Tint refuses: the step refuses it too, as WGSL's grammar does (a shift beside a comparison is let be).
6. **tests**: the Rust tests, with cargo-nextest, which runs every crate's at once, where it is installed (CI installs
   its pinned release) and with `cargo test` elsewhere; the workspace has no doctests, which nextest would not run. The
   tests that sweep the world check a sample here (see "The nightly run"). Then the Rust tests that write the files
   the page's tests read into `target/` ([[Testing]]), so the page's part has them without the rest: their crates'
   tests built in one `cargo test --no-run`, side by side, then each crate's run with its own filter; the world rules,
   the land, movement and the rooms built as WebAssembly (`npm run wasm`); then `node --test`, whose bridge tests load
   them, and the build tools' own (`tools/*.test.mjs`).
7. **build**: the client, with Vite; the site (`npm run site:build`); then the bake cuts every node's window of the
   land (`npm run bake`), and the rooms' and the accounts' Cloudflare Workers are bundled with them as a deploy would,
   without deploying.
8. **repo checks**, each a function over the repository's files with tests beside it; all are pure but the python
   check, which runs `python3`:

| Check | Holds | Rule |
|---|---|---|
| layout | the top level to the known list; every folder under `crates/` is a crate named after its folder | [[Code Map]] |
| size | source files to 600 lines, tests (Rust's, `test_*.py`, `*.test.ts` and its kin) to 800 | [[Small Files]] |
| comments | comments to eight lines and 120 characters a line (but where the word that crosses it cannot wrap), with no dates, issue numbers, ticket tags, `bible/` paths or notes named; fenced examples, Python's docstrings and the comments after its code are read too (`checks/comments.rs` holds the forms) | [[Comments Say Why]] |
| layers | client imports follow the declared layers; no Node modules in client code (`fs/promises` is `fs`'s); no WebGL; nothing imports an entry point (`main.ts`, `gameWorker.ts`, `editorPage.ts`, `testground/testgroundMain.ts`) but another, as the page names the game's worker. It reads `import` and `export … from` in every form, backtick imports, `new URL(…, import.meta.url)` and `import.meta.glob`, a call's list wrapped onto the lines below read to its close, and a file named as the JavaScript it becomes (`./main.js`) as its TypeScript | [[Code Map]], [[WebGPU Only]] |
| html | a client page holds its head, one canvas, one module script loaded from its file and a `<style>` only for the page and its canvas; no stylesheet stands in the client or is imported by its code; no client script makes, styles or writes into an element, or names one but the canvas, in any spelling. Free of it: the page's bridge in `ui/` (`canvasEvents.ts`, `pictures.ts`, `page.ts`), and the tests and their `…ForTests.ts` aids while nothing but tests reaches them. `checks/html.rs` holds the lists | [[The Interface Uses No HTML, Now or Later]] |
| crates | every crate is declared, takes the workspace's lints, and depends only on the crates its rule allows, read by real package name through renames and per-platform tables; any attribute naming `unsafe_code` outside a door crate is refused | [[Code Map]] |
| assets | no file over 1 MB; media only in `bible/Attachments/`, and no WebAssembly, ship mesh, module pack (`.modules`) or binary bake (`.bin`) anywhere, the attachments too | [[Generated Files Stay Out of Git]] |
| note history | no note line holds history in one of its exact shapes: `from above N`, a parenthesis holding only `(from N)` and perhaps its unit, `the brief's N`, or `previously`; the note says how it is now, and the old goes in the pull request. Quoted words are not the note's own and are let be: a `>` quote, and what stands in backticks or double quotes (the owner's words in a decision) | [[Notes Say How It Works Now]] |
| vault | every wikilink resolves, none broken across two lines; no line past 120 characters (but a table's, a heading's, the front matter's, a fenced block's, or one whose crossing word cannot wrap); every `code:` path exists and, in Rust, a script or Python, defines its symbol (after `fn`, `const`, `class` and the like, or as a field, variant, property or method, a Rust field or variant only in its type's body), never only names it in an import, a `use`, a comment, a call or a struct literal; in any other file, names it | [[Notes Say How It Works Now]] |
| plain text | every string of `content/` but its lore books, the world's briefs and its data, the recordings' credited names, and a file's `about`: 40 words a string, 25 a sentence, none of the padding words DFO's rule named (a name may hold one), no em dash | [[Plain Text]] |
| client tests | no client test names, in a string, a path into `crates/` or a Rust file: it compares with a fixture a Rust test writes under `target/`, or a content file both sides read; no test `npm test` runs (the page's, the server's, the site's, the desktop app's and the build tools') names a file under `generated/` but the schema's code in `generated/messages`, in one string or two joined (`join(ROOT, 'generated', 'nodes')`), which is all CI's page part generates: it builds its file itself, or reads one a Rust test writes under `target/` | [[Tests Check Behaviour]] |
| offsets | no script but `client/src/rules/fighters.ts` adds a written number to `BODY_FLOATS`, on either side: a fighter's numbers after its body's are read by the names that file exports, so a layout change moves them all | [[Tests Check Behaviour]] |
| seeds | no test, Rust's or a script's, loops over fewer than 10 seeds written out (a range, a list, `&[…]`, `.into_iter()`, `for_each`/`forEach`, or a constant of the file holding one) without `// seeds: <why>` on the loop's line or the line before or after it; a loop's variable is `seed` exactly, a list of (seed, case) pairs is cases, and a count not written out is let be | [[Testing]] |
| pins | no fingerprint (8 or 16 hex digits) written both in Rust and in a script: each is pinned once, in `content/fingerprints.txt`, which both sides' tests read | [[Tests Check Behaviour]] |
| schema | every FlatBuffers table holds `origin/main`'s fields as they stood where the branch left it (the merge base), in their order and of their types, new ones after them. A clone without `origin/main` has nothing to hold them to; one too shallow to find the merge base, where a schema differs from main's tip, is refused, never held to main's tip (CI's part that runs it fetches whole histories) | [[Messages Are FlatBuffers]] |
| python | every `.py` under `tools/` (but the two kept folders) compiles, and reads no name it never defines, by Python's own symbol tables, so a rename that misses a use fails here, not in a content workflow's bake | [[Short Branches, Green Main]] |
| versions | every `.sql` file in a `migrations/` folder, its ending in any case, is named by its UTC timestamp to the second, a day its month has, and what it does | [[Versions Are Not Counters]] |
| dialogue | every scene in `content/story/` to the rule's numbers and marks, spoken by a speaker in the cast with a voice the speech system can read; each talk's 2 to 4 replies of the known kinds, carry on last, and each reel; `content/quests/quests.json`'s scenes and speakers the story's, its shown words free of a dash or an ellipsis ([[The Audit's Leftovers Are Fixed as Claude Suggested]]) and its seams 2 lines a speaker in a row ([[The Dialogue Check Holds Two Lines a Turn Across a Quest's Seams]]); `content/quests/missions.json`'s boss `wakes` and `calls` the story's scenes. `checks/dialogue.rs` holds the lists | [[Dialogue]] |

The checks read scripts of every extension: `.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs` and `.cjs`. A file that is
not UTF-8 is reported, not skipped. Two folders are kept as their authors ship them: the co-dev's toolkit in
`tools/claude-toolkit/` ([[The Co-Dev's Toolkit, Whole]]) and DFO's sprite forge in `tools/forge/`
([[DFO's Sprite Forge Comes Over Exactly]]). Every check that reads code skips them (size, comments, layers, the html
check's scripts, the crates check's `unsafe_code`, client tests, offsets, seeds, pins and python), and so does the
assets check (`kept_as_shipped` in `checks/mod.rs`).

## The nightly run

The tests that sweep the world's weeks of passage zones (the passages' own and the rooms' walks through them) check a
sample wherever the check runs, and every case once a night on `main`
([[Pull Requests Sample the World's Sweeps, the Full Sweep Runs Nightly, and Builds Link Faster]]).
The sample is the same on every run, so a failure reproduces: the first zone of each kind, by its ground with its
size and by its ground with its deal, so it holds every kind the whole sweep does; where what a sweep looks for is
rare rather than a kind, a tenth of its weeks spread evenly over them. The `sweep` crate reads
`NO_SHORES_FULL_SWEEP`: set to anything but `0`, every sweep checks every case, as
`NO_SHORES_FULL_SWEEP=1 cargo test -p passage` does by hand.

The workflow `nightly.yml` runs the check's Rust part (`cargo xtask check rust`) with it set, at 10:00 UTC and by
hand, on `main` only. It reads the repository and nothing else: no secret, no deploy. A failure there is a sweep's
rare case the sample missed; its message names the week and zone, which a test can then take as a case of its own.

The sweeps over Saltmere's three patrol zones as the bake lays them (`sites_held`, `runs_walked`, `runs_planned`,
`layouts_laid`, `landings_safe`, `rooms_walked`) are not sampled. Each of their tests first settles or bakes the
continent, a quarter to all of its time, and its cases are the few territories, runs, buildings and bridges the
briefs name, each a place of its own that a sample would leave unchecked; `landings_safe` stands a player a minute
in each zone, which a shorter wait would not check.

## Adding a check

A check earns its place by catching something review keeps missing. It needs the owner's agreement, a test on
made-up input, and must hold everywhere the day it lands: if the code does not pass it yet, fix the code in the same
change. No baselines. Before it is added or tightened, prototype it over the whole repo: count its false alarms on
real cases and its misses on a generated bad set, then prove the xtask version by planting one bad case for each new
rule.
