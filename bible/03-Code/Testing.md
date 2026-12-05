---
type: reference
---
# Testing

Tests say what the code does ([[Tests Check Behaviour]]). They run in `cargo xtask check`, which CI runs on every pull
request's head, in three parts at once; before a push, what [[Making a Change]] (step 5) names runs
([[CI Is the Check Before a Merge]], [[Main Deploys What Its Pull Request Passed, and the Check Runs in Three Parts]]).
But the asset pipelines' tests run in their own workflows, as their tools change: `tools/flora`'s, `tools/islands`',
`tools/dungeon`'s, `tools/modules`' (`test_kit.py`), `tools/freesound`'s, `tools/ships`' (`ships.yml`), the forge
figures' (`tools/test_forge_figures.py`, in `figures.yml`, which runs only on a push of
`tools/forge/figures-request.txt` or by hand) and the Lattice's (`tools/test_forge_lattice.py`, whose
`MergeFoe` cases CI runs too). `tools/item-pictures/test_pixels.py` ([[Item Pictures]]), `tools/modules/test_bake.py`
and `tools/rewrap/test_rewrap.py` run in no workflow. The build
tools' own tests beside them (`tools/*.test.mjs`) run with the TypeScript tests. `client/src/ships/shipTags.test.ts`
reads the published ship meshes, fetched from R2 once into the machine's temporary folder (`overlook-ships`); CI keeps
that folder between runs (`actions/cache`, keyed by `content/ships/ships.json`, which names each mesh by its content).

## Where tests live

- **TypeScript tests** sit beside the code as `<name>.test.ts` and use Node's own runner (`node:test`,
  `node:assert/strict`). Node runs them directly, with no build step.
- **Rust unit tests** sit with the code: a `mod tests` at the foot of the file, or a sibling `<name>_tests.rs`
  included with `#[path]` when the cases are long.
- **Integration tests** for a crate's public behaviour go in its `tests/` folder.
- **Agreement tests** run the same inputs natively and as WebAssembly and compare the bits ([[Agree to the Bit]]).
  `crates/land/tests/agree.rs` and `client/src/rules/landRules.test.ts` hold the same fingerprints of the land, and
  `crates/movement/tests/agree.rs` and `client/src/rules/movementRules.test.ts` the same fingerprint of a run.
  `crates/combat/tests/agree.rs` and `client/src/rules/combatRules.test.ts` hold the same fingerprint of a fight; the
  room door's `garrison_door_tests.rs` and `server/garrison.test.ts` one of a node's garrison fought, and its
  `climb_door_tests.rs` and `server/climb.test.ts` one of a foe climbing after a player.
  Each fingerprint both languages hold is pinned once, in `content/fingerprints.txt` (a name, then its value), which
  the Rust tests read with their `pinned` and the TypeScript tests with `server/pinnedForTests.ts`; the `pins` check
  refuses a copy. A pin moves only once switching the change off for one run restores the old value, so the change
  is shown to be its only cause; then the server's test, through the WebAssembly rebuilt, shows the build carries it.
  Where the page keeps its own copy of a rule's number, a Rust test writes the rule's (the rooms' numbers into
  `target/protocol/room-numbers.json`, the asks' into `asks.json`) and the page's test reads that, never the Rust.
  CI's page part writes `target/protocol/` only with the writers `npm run -s fixtures` runs (`toolchain.rs`), so a
  client test reads only a file one of them writes, checked on a fresh `target/protocol/`: a file another test left
  there passes offline and fails in CI.
  `crates/protocol/src/protocol_tests.rs` writes a welcome and a snapshot into `target/protocol/`, and
  `client/src/network/messages.test.ts` reads them back to the bit; `server/roomDoor.test.ts` hands the room, in
  WebAssembly, the bytes the browser's own code writes, and reads its snapshots back with the browser's. It also holds
  the fingerprint of a sea clash (`sea.clash`), which `crates/room-wasm/src/door_tests.rs` holds too.
  Before a pinned fingerprint or scripted outcome moves, grep its old value across the crates, client and server.
  Find the change that moves it by reverting each change alone, and measure what the pin guards with and without that
  change (Measuring). Put the numbers in the commit and the pull request.
- **Tests on the real world's data** read it as the page does: `client/src/city/ruinBudget.test.ts` opens the six
  ruined cities' continents in the land's WebAssembly (`npm run -s wasm` first) and holds each city's crystal to the
  city's budgets.
- **A client view that must line up with a rules answer** is tested by driving it on the real WebAssembly rules and
  projecting their output. A gated feature is checked live in the player's plainest mode: no account, a fresh
  character.
- **What the page's and server's tests read is built, not committed**: the messages, the WebAssembly and the files
  the Rust tests write into `target/`. `npm run -s fixtures` builds them all (the messages, the WebAssembly, the
  protocol's files, the schedule, the arts' first levels, the rooms' numbers and the Elite Dungeons' answers): run it
  after any change under `crates/` or `content/` or to a `.fbs`, and after every merge or rebase, before any test. A
  test reads such a file through `builtFile` (`server/builtForTests.ts`), which refuses one missing or stale with
  "stale: run npm run -s fixtures": a WebAssembly module older than a source cargo lists for it, the page's copy older
  than the module, a file a Rust test writes older than a change under `crates/` or `content/`. A missing
  `generated/messages/rust` stops the `protocol` crate's build naming `npm ci && npm run -s schema`.
  The type check is `npm run -s types`, which covers the server's, the Reddit app's, the site's and the desktop app's;
  a bare `tsc -p tsconfig.json` covers only the client. Vite's build and `node --test` strip types without checking
  them, so a build or a picture run proves nothing about types: run `npm run -s types` and ESLint on the changed files
  first.
- **A room's clock** starts its world at the Unix epoch in a test, which is midnight in the world's clock: a test of a
  rule that changes by day or night sets its hour.
- **GPU code** is checked in a browser with WebGPU; the pure parts around it (sizes, layouts, maths) are unit-tested.
- **The desktop app** is packed for Linux and started on the game's own build by `desktop.yml` whenever it changes,
  until its log says the game's adapter came up ([[Desktop App]]).

## What a good test looks like

- Named for the behaviour: `a_ship_in_irons_loses_way`, not `test_3`.
- Made-up inputs a reader can follow, built in the test, with the game's own constants. A stand-in does what the
  platform documents. A precondition is set directly with a helper, not through a lucky seed, and a fixture fails
  loudly past its cap. A loop over seeds sweeps 10 or more, or says why fewer hold in a `// seeds: <why>` comment beside
  it; the seeds check refuses a shorter one ([[Checks]]).
- Its expected answer comes from what the player sees or from running the simulation, never from restating the code's
  formula or importing the tolerance under test.
- It covers the input's whole range (an opening's corners, a keyboard that is not US, a rate settled and not only in
  its transient), bounds both sides, and reads explicit state (an action, a flag), never a rounded or packed number
  compared with zero.
- One behaviour per test; the assertion says what was expected.
- Wire inputs built from their layout: an intent by `intentOf` (`server/intentForTests.ts`) or `INTENT_FLOATS`,
  never as a list of numbers, so a number added to the layout reaches every test at once. A fighter's numbers are read
  by the offsets `client/src/rules/fighters.ts` names (`ARMS_AT`, `HEALTH_AT`), never `BODY_FLOATS + 3`: the offsets
  check refuses one kept by hand.
- A test `npm test` runs reads from `generated/` only the schema's code in `generated/messages`, all CI's page part
  generates; a node file or a bake it builds itself (as `client/src/combat/nodeFight.test.ts` does), and the client
  tests check refuses one read from `generated/`.
- A property run that checks something is conserved (totals, rows) also asserts that the run did something: a run
  that did nothing conserves everything.
- Checks results through public functions, not private state.
- Covers every place the behaviour runs: when a feature is switched on in more places, its tests widen to all of them
  in the same change. After tuning through a shared function, each caller's path is pinned.
- Reaches every copy: a check added to a test helper goes to every copy of it (grep for the same loop), or the copies
  fold into the helper, and a walk is checked at every tick. Code moved for a size limit keeps every side effect, with
  a test written from the caller's order of use.
- Lays the piece under test alone, never slicing a joined output by an index another part orders. A fixture standing
  up what a production opener builds calls the opener, or follows its calls in its order and names it, so state the
  code starts reading reaches the test.
- Reads the channel the behaviour changes: a bar's warning frame is a tile tinted white, so its test reads the tile
  keys drawn, not the colours. A test that something stays put starts it away from where the change it guards against
  would put it, and is seen to fail with that change made.
- A fix to state several systems set each frame (the page's one audio listener) is made at the last writer, or every
  writer agrees: grep every writer, order them by the frame loop, and test the last one or their agreement.
- A change gated on a DOM event lists each input that should pass it (each mouse button, key classes, the pad, touch)
  and tests each: `click` is the left button alone.
- A new roll in a shared pay path goes after the existing draws, and only where it can pay, so the rolls tests pin
  by seed stay put. A budget test gathers every case's overrun before one assert.
- A new walkable piece (a stair, a gallery, a deck) ships with a test that finds a path onto it and stands a body on
  its top: the navmesh leaves out, silently, every part no walk joins to the largest.
- node:test prints a test's `console.log` as `# ` diagnostic lines: never filter a test log with `^#`.

## Measuring

- A long run measures whatever surrounds it. Run the tests, the picture driver and `webgpu-perf` on an idle machine,
  with no cargo build, profiler or bake beside them, and rerun a timing failure idle before reading it as a
  regression. A baseline runs before the first edit or in a worktree of its own, and no edit, merge or checkout
  touches a tree a background run reads. `cargo test --workspace --no-fail-fast` shows every failure, not the first.
- A tuning claim, or a pin moved, sweeps the whole input domain over 10 or more seeds or minutes, measured on the full
  real data.
- Give an `#[ignore]` measurement a reason that says how it runs and what it needs (`npm run bake` first, for the
  quests' loads); `grep -rn '#\[ignore' crates` lists them. Give it one cheap test that is not ignored, building its
  scenario and asserting it happened (the players met, the fight begun, the probe's actor alive by the code's own
  test), so CI breaks when the rules move. A number the bible quotes names its command and is rerun when the code
  under it moves.
- "The same to the bit" for a heavy pure stage (the navmesh bake and the like) cites a diff: an ignored test prints
  `name digest` for every real input, run on the base and after, then `diff`, saying how many compared.
- To compare an older commit's speed with the current one, build it in a worktree, into that worktree's own
  `target/`. Never point two checkouts at one `CARGO_TARGET_DIR`: each overwrites the other's binaries, and
  `cargo xtask check` refuses one outside the checkout, as the Bash guard refuses one inside another checkout. An
  instruction count from callgrind does not move with the machine's load.
- A change on a per-foe or per-tick path is timed by a microbench of that path on real inputs: a whole room's rate
  hides it. A speedup exact only under an invariant another module checks greps every caller for that check; where
  one skips it, the function tests the invariant itself, with a test whose input breaks it.
- When a content or generator change fails scenario tests across a region, sweep the seeds first (over three of the
  failing test files, then the whole suite) to tell failures at every seed from chaotic ones, and fix the first kind in
  the generator.

## What we do not do

- Pin line numbers, line text or file layout.
- Keep records tied to where code sits (DFO's mutant records and cites).
- Snapshot large outputs that change with every tuning pass. Tuning numbers live in data, and a test checks the
  property that matters (a ship stays afloat), not the number.
- Keep a test whose behaviour is gone.
