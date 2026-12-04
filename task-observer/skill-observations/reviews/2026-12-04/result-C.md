# Slice C: 63 read; DONE 7, DROP 2, ACT 54; BROKEN 3 (0434, 0439, 0448, each also ACT in content)

Theme: pictures and browser QA, shaders, rendering and the forge. Repository at d801ed20 (origin/main), read only; no
build, test or picture run. Three ids are taken twice inside this slice, so those entries carry a slug: #431
(beastforge) and #431 (skip-actions), #464 (wgsl) and #464 (phone), #466 (atlas) and #466 (pointer). "Traced" means
read through the code, not run.

## Verdicts

#322 DONE - a story picture reaches its beat without the frames, a wait takes a timeout, graphify-out is ignored; `bible/03-Code/Browser QA.md:136` "`self.__prologue.ahead(seconds)` plays the story on that far before the next frame is drawn", `tools/claude-toolkit/webgpu-shot.cjs:26` "(`timeout` seconds, 180 unless said)", `Browser QA.md:65` "run the same plan with `noGpu` and `ui` dumps first", `.gitignore:23` "graphify-out/".
#324 ACT - `&minute=` (development builds) now shifts the room and the page's clock together, so the hour no longer snaps back to the wall, but it only starts there and runs on at 0.4 game hours a wall minute (traced): `client/src/game/footNode.ts:44` "const shift = from - now", `client/src/network/localRoom.ts:77` "Math.floor(Date.now() / 60_000) + this.minuteShift"; no hook holds the hour (the hooks, `client/src/game/qaViews.ts:153-162`: __qaRank, __qaLook, __qaSea, __qaSky, __qaShip, __qaRing, __qaBoss, __qaClock); `webgpu-perf.cjs` still has no `init` (grep "init" in it: empty). Approved 11-27 decision 10 (the world-time hook) built as a start minute, not a held hour.
#325 ACT - `__qaEye` at sea is done (`Browser QA.md:88` "stands the camera anywhere, on foot, at sea and in the story") and the night sed is moot; live: nothing tells a room test that its clock starts at midnight (grep -i "midnight" `bible/03-Code/Testing.md`: empty), while `crates/room/src/clash_tests.rs:189` reads "let midnight = sky::clock::EPOCH_UNIX_MS / 1000.0;".
#326 ACT - the cap, the waiter's limit, pkill and load-timing points are done (`Toolkit.md:134` "run-worker.sh refuses a start while 2 workers run", `Toolkit.md:122-123` "started again at that limit", `Toolkit.md:82` the `pkill -f` guard, `Testing.md:88` "rerun a timing failure idle"); live: a 0.12 s effect cannot be held for a picture: `__qaClock` only steps on (`Browser QA.md:105` "moves the page's clock on by that many seconds") and no hook pauses it (`qaViews.ts:153-162`).
#338 DONE - `tools/claude-toolkit/dungeon-plan.ts:84` "steps.push({ eval: `self.__qaEye(${JSON.stringify(view)})` }, { frames: 4 });" and no page API left (grep -c "document\.\|MouseEvent\|Document" dungeon-plan.ts: 0); `dungeon-qa-build.sh:131` "assert old in text, f'{path}: the code this patch expects has moved; update dungeon-qa-build.sh'"; the QA_NOFOES anchor exists at `crates/room/src/dungeon_room.rs:208` "let bands = room.stand_dungeon_garrison(dungeon, levels, end);".
#339 ACT - the probes still bind 5173: `tools/claude-toolkit/webgpu-perf.cjs:146` "served.listen(5173, 'localhost', done)", `webgpu-stall.cjs:55` the same; uiShot already shows the way (`tools/uiShot.mjs:22` "strictPort: false", `:56` "origin: 'http://localhost:5173'"). Whether webgpu-shot's `anyPort` route (on the page, `webgpu-shot.cjs:259-283`) serves the game worker's own R2 reads: UNCHECKED.
#341 ACT - `__qaSea` now says why it did nothing (`Browser QA.md:98-99` "under the arrival's veil it answers false. A sea plan asks it again"); live: no hook or address starts a sea fight offline (hooks list `qaViews.ts:153-162`; grep -i "fight" `Browser QA.md`: only the `__qaOwn` and `__qaBoss` lines 94 and 103). The probe dying on the battle beat: UNCHECKED.
#342 ACT - `tools/claude-toolkit/workers/wait-worker.sh:9` "reports=${REPORTS_DIR:-$HOME/wt/reports}" against `run-worker.sh:16` "OUT=$(dirname "$WT")/reports".
#343 DONE - stale QA seds replaced by hooks; weather held: `Browser QA.md:101` "`__qaSky({ cloud: 1, falling: 1 }[, worldS])` tells the sky that weather over its own, its clouds held still"; Vite's child: `Browser QA.md:45-46` "`kill $!` stops the wrapper and leaves Vite serving. Start `node_modules/.bin/vite preview`"; the hub's city: the driver slows the page's clock while it waits for `whole` (`webgpu-shot.cjs:98-110`, `:329-342`), and commit 8c77d8e9 says "Overlook comes whole in minutes" (its claim, not rerun); parallel sessions: `CLAUDE.md:36` "list the account's running sessions; if one names the same branch or plan, stop and ask".
#355 ACT - no plan pictures a patrol's entrances: grep -n -i "entrance\|doorOf" `tools/claude-toolkit/dungeon-plan.ts`: empty; Browser QA's dungeon line (`:145-149`) pictures inside a run only. Whether `EntranceView` draws on an offline page, and whether `__qaView` still empties the heard entrances: UNCHECKED.
#358 ACT - neither driver names a refused network: grep -n "403\|no-shores-source\|environment" `webgpu-shot.cjs`, `tools/uiShot.mjs`, `Browser QA.md`: empty; the driver prints the page's body when the game's worker closes (`webgpu-shot.cjs:307` "console.log('game stopped:', why)") but not that R2 was refused; only check-tools names it, at install (`Toolkit.md:33-34`).
#368 DONE - `bible/03-Code/Toolkit.md:155-156` "A content line to reword is grepped by its opening across code, tests and notes"; `tools/claude-toolkit/workers/brief-common-template.md:88-89` "Before committing, grep the tests for the old text".
#371 ACT - the rule is written (`CLAUDE.md:24` "A cause put to the owner is first reproduced (a failing test, a scratch run) or traced") and the environment is named at install (`Toolkit.md:34` "start the session in `no-shores-source`"); live: nothing makes a picture harness say what it stubbed or that R2 was refused (see #358), and the same rule broke again after (#387, #466 atlas).
#376 DONE - the test stubs the stop as Chromium forgets it: `client/src/thread/pageAway.test.ts:132` "Object.defineProperty(Event.prototype, 'stopImmediatePropagation', { configurable: true, value: () => undefined });"; the general guard that caught it is `Toolkit.md:112` "reverting each one's own lines alone ... fails its new assertion".
#384 DONE - `tools/music/render.mjs:138-141` "Pumped as the game's timer pumps it, a tenth of a second at a time ... void audio.suspend(due)".
#385 ACT - nothing names a backtick in a WGSL template: grep -n -i "backtick" `crates/xtask/src/shaders.rs` `tools/shaders.mjs`: empty; the shader check validates only what `npm run shaders` writes out (`shaders.rs:1-3`).
#386 ACT - a development build is the way in (`webgpu-perf.cjs:5` "(NODE_ENV=development for the QA hooks, `&spawn=`)"; `client/src/game/activityScreens.ts:359` gates `&run=` on "if (import.meta.env.DEV) {"), but Browser QA's probe line builds without it (`Browser QA.md:172` "`npx vite build --minify false --outDir <dist>`") and `client/src/game/runAsked.ts:1` says "Under `npm run dev` only".
#387 ACT - Browser QA names no environment: grep -n -i "no-shores-source\|environment\|default" `Browser QA.md`: empty; only `Toolkit.md:34` does, as a reading of check-tools' FAIL line.
#388 ACT - publish-from is done (`bible/02-Systems/Sprite Forge.md:266-268` "A first line `publish-from <run ids>` ... over the tables `main`'s manifest names"); live: the Heavy renders row (`Toolkit.md:90`) says nothing of a figures run's job count, GitHub's 256-job cap, or that it holds every Actions slot (grep -i "slot\|256" Toolkit.md: empty).
#390 ACT - grep -rn -i "microbench\|hot path\|per-foe" brief-common-template.md, Testing.md, Toolkit.md, bible/04-Procedures: empty.
#397 DONE - `bible/02-Systems/Lattice.md:124-125` "The forge's cache does not see `tools/lattice/` ... the full render draws every Lattice strip afresh (`--force`)"; `tools/forge/tools/sprite-forge/layers.py:1359` "'--force', action='store_true', help='every strip drawn again, its key or not'".
#398 ACT - Browser QA names neither `&speed=` nor `&bots=` (grep: empty); the development-only rule is only in `bible/02-Systems/Public Events.md:268` "Under `npm run dev` (or a build made with `NODE_ENV=development`)", and nothing says `__play.read` stays null without bots unless `until` is set (`client/src/network/publicBots.ts:204` "if (this.bots.length === 0 && !this.until) return false;").
#399 ACT - the missing maker is fixed (`client/src/thread/audioAway.ts:387` "createPeriodicWave(", `audioAway.test.ts:154` "a wave of the synthesiser's own"); live: no test drives the synth's `warmNote` and a note through the stand-ins, so the next missing Web Audio call is again found only in a browser (no test file imports both warmNote and audioAway: grep empty).
#403 ACT - the hub's whole-wait is answered by the slowed clock (see #343); live: (a) the not-whole line prints the interface's words, not what is missing (`webgpu-shot.cjs:335` "still not drawn whole after 10 minutes; ${await uiSaid()}"); (b) no frame-size advice (grep -c "640\|small frame" `Browser QA.md`: 0); (c) `npm run -s fixtures` does not write `target/protocol/room-numbers.json` (`package.json:18` "npm run -s schema && npm run -s wasm && cargo test -q --locked -p protocol"; the file is written by `crates/room/src/public/page_numbers_tests.rs:113`, which only `run-worker.sh:61` runs). Whether the plants now settle headless: UNCHECKED.
#404 ACT - `webgpu-shot.cjs:90` "return script !== undefined && existsSync(join(top, 'dist', script));" with `vite.config.ts:129` "root: 'client'", so a relative `--outDir` lands under client/ and is refused as another checkout (`webgpu-shot.cjs:231`); `eslint.config.js:37` ignores "'target/**'" at the root only; Browser QA's Serving line (`:38`) names no absolute outDir and no wasm step.
#406 ACT - no guard against `git reset --hard` over uncommitted edits (grep -n "reset" `tools/claude-toolkit/hooks/*.py`: empty); the HEAD-only refusal is written (`Toolkit.md:80` "It refuses to push a commit that is not the worktree's `HEAD`") but not how to push part of a branch.
#408 ACT - the brief template never names the forge path or ALLOW_PUBLISH (grep -c "ALLOW_PUBLISH\|sprite-forge" brief-common-template.md: 0); modules.yml still fires from any branch (`.github/workflows/modules.yml:15` "- tools/forge/tools/sprite-forge/**", no `branches` key under `push`).
#425 ACT - `client/src/game/seaShots.ts:152` "rooms = (await WebAssembly.instantiate(await (await fetch('/room.wasm')).arrayBuffer(), {})).instance;" checks nothing; neither Browser QA's Interface pictures (`:162-168`) nor uiShot's header (`tools/uiShot.mjs:1-8`) names `npm run -s wasm`.
#426 ACT - add() and pull() read the checkout's own manifest: `tools/forge_publish.py:109` and `:146` "with open(MANIFEST) as file:"; grep -n "origin/main" forge_publish.py: empty.
#427 ACT - the release limit is written (`Sprite Forge.md:286` "from a cloud session, which may not make a release"), the artifact refusal is not: grep -rn "productionresultssa\|artifact host" Toolkit.md, Sprite Forge.md, Lattice.md: empty.
#431 (beastforge) ACT - `tools/forge/tools/sprite-forge/beasts/beastforge.py:258` and `:264` "forge.write_spec(args.spec, spec)" still rewrite the spec under a publishing path; no note names the beast forge (grep -i "beastforge" Toolkit.md, Sprite Forge.md, Lattice.md: empty).
#431 (skip-actions) ACT - `tools/claude-toolkit/git-hooks/pre-push` judges files alone (`:124-130`, publishing(local, files)); grep -n "skip actions\|skip ci" pre-push, Toolkit.md: empty.
#434 BROKEN + ACT - no front matter (see Log problems); content, read from its full text in history: the pre-push gate still runs only `cargo xtask repo`, schema, types, ESLint and `cargo check` (`pre-push:95-105`): no clippy, no `cargo fmt --check`, no deploy-path tests, no room-wasm agreement tests; `bible/04-Procedures/Making a Change.md:14` "`cargo clippy -q -p <crate> --all-targets -- -D warnings`, which the push guard does not run". Four instances.
#435 ACT - the Workers section (`Toolkit.md:116-160`) says nothing of starting reviewers on committed code before pictures or of taking pictures last; grep -i "pictures last\|last, once\|commit each" brief-common-template.md: empty.
#438 ACT - the push guard skips any workflow with a branch filter (`pre-push:80` "if any(k in push for k in ('branches', 'branches-ignore', 'tags', 'tags-ignore')):"), and the render workflows carry one (`figures.yml:19`, `lattice.yml:16`, `forge-stage.yml:13` "branches-ignore: [main]"), so a pushed render request passes unasked; grep "request\|ALLOW_RENDER" pre-push: only "pull request" at :129.
#439 BROKEN + ACT - header not closed (see Log problems); content: no health hook, grep "__qaHealth" client/src tools: empty; the drain lives in `client/src/game/drain.ts`.
#445 ACT - approved 11-27 decision 7, built as a command and a note, not a barrier: `package.json:18` (fixtures), `Testing.md:51-54` "run it after any change under `crates/` or to a `.fbs`, and after every merge"; the install does not run it (grep "fixtures" install-all.sh, cloud-setup-script.sh: empty); four instances in the file.
#448 BROKEN + ACT - header not closed (see Log problems); content: `modules.yml:15` still lists the sprite-forge path with no branch filter; the owner's choice it asks for is still open.
#449 ACT - the same refusal as #427 on another host; its fix is the mirror's `redraw.yml`, which this repo does not hold (git ls-files | grep -i redraw: empty); a recurrence of 0437 (another slice).
#450 ACT - `tools/lattice/layin.py:46` "return 'lattice' in layer and", `:86` "if 'lattice' not in layer:", `:113` "if 'lattice' in n".
#451 ACT - the note says forge runs share one group but the Lattice's publish job is in none (`Sprite Forge.md:306-307`); nothing on one publishing run at a time or the chain's order (grep -n "chain" Sprite Forge.md: only "Leather and chain" at :203).
#452 ACT - same root as #408 and #448; no note warns before work starts that a forge file holds back a whole branch's push (`Toolkit.md:80` names only the refusal; grep -i "forge\|publish" `bible/04-Procedures/Porting from DFO.md`: empty).
#453 DROP - duplicate of #404 (a build outside `<checkout>/dist` refused by `servesThisCheckout`; a fresh tree lacks generated/ and wasm); counted as a recurrence in cluster 3.
#454 ACT - the real fix is in: `client/src/testground/testgroundMain.ts:105` "const roomInstance = () => WebAssembly.instantiate(roomModule, {});"; live: the driver prints the page's body only when the game's worker closes (`webgpu-shot.cjs:307`), and a page with no such worker that draws no frame gets the interface's words (`:323` "frames were not drawn in 10 minutes; ${await uiSaid()}"). Approved 11-27 decision 10 ("prints why a wait failed"), partly built.
#456 ACT - `webgpu-shot.cjs:62-75` takeLock is a plain `wx` file holding a pid, refusing at once ("another picture run (pid ${holder}) holds ${lock}; wait for it", `:73`): no queue or order for waiters. Approved 11-27 decision 4 built as one run at a time only.
#457 ACT - by trace, `?at=saltgrass-downs` now arrives in the Downs (`content/world/open.json` "["saltgrass-downs"]"; `client/src/game/worldData.ts:221` returns an unlocked node; `gameBoot.ts:82`), and `__qaView` refuses a point outside the node by design (`qaViews.ts:89` "const node = host.node();"); live: "Many views in one load" (`Browser QA.md:126-129`) says neither to arrive with `?at=<zone>` nor that a views step follows a `waitFor` on the HUD. The arrival itself: UNCHECKED by a run.
#458 ACT - grep -n -i "restart" Toolkit.md, Browser QA.md, brief-common-template.md, webgpu-shot.cjs, install-all.sh: empty.
#459 ACT - the note now names the slowed clock for `__qaEye` (`Browser QA.md:85-87`); live: the driver prints errors only (`webgpu-shot.cjs:247` "if (message.type() === 'error')"), so the game's own reason (`client/src/game/gameFrame.ts:558` "console.warn(`The veil lifted after ${READY_WAIT_S} s, ... not ready.`)") never reaches the log. Approved 11-27 decision 10, partly built.
#462 ACT - `webgpu-shot.cjs:64` "writeFileSync(lock, String(process.pid), { flag: 'wx' });" and `:69` "if (alive) process.kill(holder, 0);": the pid alone, no boot id.
#464 (wgsl) ACT - the check exists (`crates/xtask/src/shaders.rs:17` "Validator::new(ValidationFlags::all(), Capabilities::empty())"; CI runs it, `crates/xtask/src/toolchain.rs:89` "shaders (written out)"), but nothing runs it before a push: pre-push's steps (`:95-105`), the brief template and Making a Change step 5 never name it (grep "shaders": empty). Whether naga refuses that exact textureSample under an if: UNCHECKED.
#464 (phone) ACT - no touch steps in the driver (grep -n -i "touch\|tap\|hasTouch" webgpu-shot.cjs: empty); `&insets=` exists in the client (`client/src/ui/safeArea.ts:5`) but not in Browser QA (grep: empty); the dist-only check and client/target lint as in #404; the `;` chain as in #466 (atlas). Left as one-offs: `&foes=` without the GPU, WebFetch refused, the layer rule seen only at `cargo xtask repo`.
#465 DROP - duplicate of #339 (`webgpu-perf.cjs:146` binds 5173); its outDir point repeats #404; CSS pseudo-elements and a module timer kept alive until `unref` are one-offs; counted as a recurrence in clusters 3 and 10.
#466 (atlas) ACT - the staging is fixed (`client/src/game/phoneShots.ts:190-191` "kept across its frames: by the interface drawing it, so a later picture of the same moment starts afresh"; `client/src/game/social/socialShots.ts:109` "Each picture's own interface takes the field anew"); live: the rule broken is already written (`CLAUDE.md:24`), and a `;`-chained check let a commit through a second time (`brief-common-template.md:40` names pipes only; `tools/claude-toolkit/hooks/rtk-guard.py` has no commit-chain refusal: grep "commit" gives only the heredoc comment at :32). `*ForTests.ts` types and `glyph()` code points: one-offs; `draw:` pictures headless: UNCHECKED.
#466 (pointer) ACT - grep -n -i "pointer lock\|requestPointerLock" Browser QA.md, webgpu-shot.cjs: empty; every `eval` runs in the worker once it is up (`webgpu-shot.cjs:310` "const driven = () => game ?? page;", `:406`), with no page-side step.
#471 ACT - the rule exists and was bypassed by a round's brief: `brief-common-template.md:58-60` "A drawn change is done only with a picture made with the real code, assets and container ..., or a measured pixel check", `:92-94` "A check built on a model of the system (its own pathing, a fake) proves only the model"; nothing refuses a drawn change without a real picture (grep -i "picture\|png\|shot" `workers/audit.py`: empty).
#472 ACT - grep -n -i "extent\|geometry" Browser QA.md, Testing.md: empty; the toy input followed `Testing.md:65` "Made-up inputs a reader can follow, built in the test".
#474 ACT - `webgpu-shot.cjs:243` "deviceScaleFactor: 1"; the map key matches the binding today (`dungeon-plan.ts:209` "{ key: 'm' }", `client/src/player/binds.ts:105` "landMap: control(['m'], [], FOOT)") but is still hard-coded with no `waitFor` on the map, so a moved binding would again picture no map.
#482 ACT - grep -rn -i "invariant\|speedup\|fast path\|every caller" bible/04-Procedures, Testing.md, Toolkit.md: empty.
#488 ACT - no great-space view (grep -n -i "space\|arena\|landing" dungeon-plan.ts: only the run URL at :353); a body that never stands throws and ends the run (`dungeon-plan.ts:70` "throw new Error('never stood at"); `Browser QA.md:159` still says "A frame takes some 20 s" (the worker measured 2.5 to 5 s; UNCHECKED here); the layout door now gives ceilings (`crates/room-wasm/src/dungeon_door.rs:245` "\"ceilings\": laid.ceilings"), spans it does not (grep "spans" crates/room-wasm/src: empty).
#496 ACT - `Browser QA.md:112` "`&minute=<Unix minute>` stands the clock of a node's room played alone" carries no "(development)", while `footNode.ts:38` reads "const asked = import.meta.env.DEV ? askedMinute(location.search) : null;" and `Browser QA.md:38` captures "`npm run build` then `npx vite preview`".
#498 ACT - nothing refuses a black colour strip: grep -rn -i "all black\|black strip\|too dark" tools/forge_publish.py, layers.py, tools/lattice: empty.
#500 ACT - the long-job line gives only the 2 h limit (`Toolkit.md:19-20` "Start a long background job (a bake, a render, a capture) with `timeout: 7200000`"); the detached start is named for workers only (`:121`).
#502 ACT - a stale snapshot is not named: `client/src/combat/cues.test.ts:136` throws "protocol/snapshot.bin is not built" only when it is missing, then "a snapshot" (`:139`); `client/src/network/messages.test.ts:17-19` the same; the file records the rule failing twice. Approved 11-27 decision 7, command built, no refusal.

## Clusters to act on

1. **The pre-push gate misses what CI keeps catching.** Members: #434 (four instances: deploy-path tests, clippy's
   disallowed methods, rustfmt, room-wasm agreement pins), #464 (wgsl), #385. Targets:
   `tools/claude-toolkit/git-hooks/pre-push` (gate), `tools/shaders.mjs`, `brief-common-template.md`. Change: when the
   push changes a `.ts` holding WGSL, run `cargo xtask shaders` (and have it name a backtick inside a WGSL template);
   when Rust changes, `cargo clippy -D warnings` on the changed crates and `cargo fmt --all --check`; when
   `client/src` or `server` TypeScript changes, the four `*Deploy*.test.ts`; when `crates/room` or `crates/dungeon`
   changes, the room-wasm agreement tests. Kind: barrier (failed five times). Yes: the owner's agreement (new checks).
   Overlaps 0488-prepush-misses-rustfmt in another slice.
2. **Build products stale or missing before tests and pictures.** Members: #445, #502, #425, #403 (point c). Targets:
   `package.json` fixtures, the `built()` readers (`messages.test.ts:16-19`, `cues.test.ts:135-139`),
   `client/src/game/seaShots.ts:151-153`, `install-all.sh`. Change: `npm run -s fixtures` also runs what
   `run-worker.sh:61-62` adds (`cargo test -q -p room written_for`, `-p room-wasm every_elite_dungeon_answers`); a
   test reading a built file compares its protocol with the current one and says "stale: run npm run -s fixtures";
   `readRooms` refuses an HTML answer with that sentence; the install runs fixtures once. Kind: barrier (failed eight
   times across its members). Yes: approved 11-27 decision 7 covers the command; the stale-file refusal is a new check, the owner's
   agreement.
3. **A build for the driver lands outside the checkout's dist.** Members: #404, #464 (phone, points 2 and 3);
   recurrences #453, #465. Targets: `webgpu-shot.cjs:84-91`, `eslint.config.js:30-43`, `Browser QA.md:38`. Change: the
   refusal names the path it looked for and the fix (`--outDir "$PWD/dist"`, Vite's root being client/), or the plan
   takes a `dist`; ESLint ignores `**/target/**`; the Serving line names the absolute outDir and fixtures first.
   Kind: kit fix acting as a barrier (failed four times). Yes: standing order for the driver; the ESLint ignore and
   the note go in the pull request under the owner's merge yes.
4. **Development-only address parameters say so.** Members: #398, #496, #386. Targets: the client's readers of
   `&minute=`, `&public=`, `&speed=`, `&bots=`, `&run=` (`footNode.ts:36-38`, `activityScreens.ts:359`),
   `Browser QA.md:38, 112, 172`, `runAsked.ts:1`. Change: on a production page each of these parameters writes a
   console error ("&minute= needs a development build"), which the driver prints; the note marks each
   "(development)", the probes' build line carries `NODE_ENV=development`, and says `__play.read` needs bots or
   `until`. Kind: dev-only client hook (barrier: failed twice, #398 then #496). Yes: approved 11-27 decision 10 (hooks
   that do nothing say why), not built for address parameters.
5. **Hold the world's hour for a picture.** Members: #324, with #500 and #496 as its cost (runs timed to wall-clock
   day and night windows). Targets: `client/src/game/footNode.ts:36-45`, `client/src/network/localRoom.ts:77`,
   `Browser QA.md:112-115`. Change: a development hook or address form that holds the hour still, the room's and the
   page's alike, instead of starting it at a minute. Kind: dev-only client hook. Yes: approved 11-27 decision 10 (the
   world-time hook), built as a start minute only.
6. **The picture tools name a refused R2.** Members: #358, #387, #371. Targets: `webgpu-shot.cjs:259-283, 306-308`,
   `tools/uiShot.mjs:50-67`, `Browser QA.md` Serving line. Change: when an `r2.dev` read gets the proxy's 403 or a
   refused tunnel, print "this session's network refuses R2: switch to the no-shores-source environment" and stop;
   the note says the same. Kind: kit fix acting as a barrier (the claim broke the verify rule twice, #371 and #387).
   Yes: standing order.
7. **A cause or a picture finding put to the owner unreproduced.** Members: #466 (atlas), #371, #387. Targets:
   `workers/audit.py`, `brief-common-template.md`, the reviewer brief format. Change: each finding a worker or
   reviewer reports carries "reproduced: <test or command>" or "unchecked", and audit.py marks a report whose P0 or P1
   finding has neither. Kind: barrier (`CLAUDE.md:24` broken three times since it was written). Yes: the owner's
   agreement (new check). What the lead session says in chat has no script that can bar it.
8. **A `;`-chained check lets a commit through.** Members: #464 (phone), #466 (atlas). Target:
   `tools/claude-toolkit/hooks/rtk-guard.py`. Change: refuse a Bash command where `git commit` follows a check joined
   by `;` or a newline without `set -e`, saying to join with `&&`. Kind: barrier (failed twice). Yes: standing order
   (the Bash guard's class, decision 6).
9. **The picture lock: fairness, restarts, and when pictures are taken.** Members: #435, #456, #462, #458. Targets:
   `webgpu-shot.cjs:57-79`, `Toolkit.md` Workers, `brief-common-template.md`, `install-all.sh`. Change: waiters take
   a ticket and run in order; the lock stores the boot id (`/proc/sys/kernel/random/boot_id`) and a lock from another
   boot is stale; after a restart, reinstall, clear stale locks and resume each worker whose pid is gone; reviewers
   start on a worker's committed code before its pictures, a worker takes one plan of many shots, last, and commits
   each finished fix. Kind: barrier for the lock (starvation twice, #435 and #456), notes for the rest. Yes: standing
   order (kit, worker rules); approved 11-27 decision 4 built only as one run at a time.
10. **The probes bind 5173 and nothing else.** Members: #339; recurrence #465. Targets: `webgpu-perf.cjs:146, 189`,
    `webgpu-stall.cjs:55, 99`. Change: take a free port and fetch R2 as from 5173, as uiShot does, or refuse when
    5173 is held; check whether webgpu-shot's `anyPort` route serves the game worker's own reads. Kind: kit fix.
    Yes: standing order.
11. **The driver says why a wait failed.** Members: #459, #454, #403 (points a and b). Targets:
    `webgpu-shot.cjs:244-249, 319-342`, `Browser QA.md`. Change: print the page's and the worker's console warnings,
    print the page's body text when no frame is drawn, and advise small frames for long waits. Kind: kit fix. Yes:
    approved 11-27 decision 10 ("the picture tool prints why a wait failed"), partly built.
12. **Driver steps the plans keep re-making.** Members: #464 (phone), #466 (pointer), #474 (point 1). Targets:
    `webgpu-shot.cjs`, `Browser QA.md`. Change: touch steps (`hasTouch`, tap, tap on a node, drag, hold) and
    `&insets=` documented; a page-side `eval` step and a pointer-lock stub with Chrome's rule, and a line that headless
    Chromium grants every lock; `deviceScaleFactor: plan.scale ?? 1`. Kind: kit fix. Yes: standing order.
13. **QA hooks the pictures still lack.** Members: #341, #439, #326. Targets: `client/src/game/qaViews.ts`,
    `Browser QA.md`. Change: a development hook that starts a sea fight offline (a hostile ship near the player's), a
    hook that sets the own fighter's health in a page played alone, and a hook that holds the page's clock so a short
    effect can be pictured. Kind: dev-only client hook. Yes: the owner's yes through the pull request (new hooks past
    decision 10's list).
14. **Dungeon and zone picture plans.** Members: #355, #457, #474 (point 2), #488. Targets:
    `tools/claude-toolkit/dungeon-plan.ts`, `Browser QA.md:126-160`. Change: a mode picturing each of a patrol's
    entrances from its door's front; views of each great space from its landings; a body that never stands skips the
    view instead of ending the run; eyes checked against the layout's solids; the map opened by waiting for its own
    words, not a fixed key; the note says to arrive with `?at=<zone>` and follow a `waitFor` on the HUD, and its frame
    time is measured again. Kind: kit fix and note. Yes: standing order for the plan; the note under the owner's yes.
15. **modules.yml starts from any branch on forge files.** Members: #408, #431 (skip-actions), #431 (beastforge),
    #448, #452. Targets: `.github/workflows/modules.yml` `on.push`, `git-hooks/pre-push` publishing(),
    `beastforge.py:257-264`, `Toolkit.md:80`. Change: the owner chooses `branches: [main]` on modules.yml's push (a
    branch then runs it by hand), or the guard passing a head whose message holds `[skip actions]`; beastforge writes
    its fitted places beside its output, not into the spec; the brief names ALLOW_PUBLISH for forge work up front.
    Kind: owner decision about a workflow. Yes: the owner's named approval (deploys and publishing).
16. **A render request names where it runs.** Members: #438, #388. Targets: `git-hooks/pre-push`, `Toolkit.md:90`.
    Change: the push guard refuses a change to `tools/forge/figures-request.txt`, `tools/lattice/render-request.txt`
    or `tools/forge/stage-request.txt` unless `ALLOW_RENDER=1`, and the question names the runner, the jobs and the
    minutes. Kind: barrier. Yes: the owner's agreement (new check; render workflows).
17. **The forge's publish reads the shared manifest at two moments.** Members: #426, #451. Targets:
    `tools/forge_publish.py:105-150`, `Sprite Forge.md`. Change: pull records the manifest's index key and add refuses
    when the checkout's manifest is not that one or not origin/main's, naming the commit to pull on; the note gives one
    publishing run at a time and the chain's order (Lattice, commit, figures, forge; main merged first). Kind:
    barrier (failed twice). Yes: the owner's yes (R2 writes).
18. **The mirror's outputs come back as release assets.** Members: #427, #449 (and 0437 in another slice). Targets:
    the mirror's `redraw.yml`, `Toolkit.md:90`, `Sprite Forge.md:282-291`. Change: redraw.yml tars each job onto a
    mirror release as lattice.yml does, and the note says artifacts' hosts are refused and a session cannot make a
    release. Kind: workflow change (in the mirror) and note. Yes: the owner's named approval.
19. **layin.py lays in only the Lattice.** Members: #450. Target: `tools/lattice/layin.py:46, 86, 113`. Change: take
    the layers or sets to keep, and say in Sprite Forge.md whether a lay-in commits the keys and fitted lists. Kind:
    forge tool fix. Yes: the owner's merge yes; it writes nothing to R2 itself.
20. **A black strip published.** Members: #498. Target: `layers.py` strip or `forge_publish.py figures`. Change:
    refuse a colour strip whose drawn texels are all dark while the layer's idle strip is not, naming layer and move.
    Kind: barrier. Yes: the owner's agreement (new check).
21. **A drawn change proven on a stand-in.** Members: #471, #472. Targets: `workers/audit.py`,
    `brief-common-template.md`, `Browser QA.md`. Change: audit.py marks a worker whose diff moves what first person or
    the HUD draws and whose report names no picture newer than that commit; the note says a screen-geometry test takes
    its input from the real picture's extents and is seen to fail without the fix. Kind: barrier (the template's rule
    broke twice). Yes: standing order for audit.py; the note under the owner's yes.
22. **Performance changes measured on the right path and inputs.** Members: #390, #482. Targets: `Testing.md`
    Measuring, `brief-common-template.md`. Change: a per-foe or per-tick change is timed by a microbench of that path
    on real inputs; a speedup exact only under an invariant checks every caller for it, guards itself, and is tested
    with an input that breaks the invariant. Kind: note. Yes: the owner's yes (notes).
23. **The waiter looks in the wrong reports folder.** Members: #342. Target: `workers/wait-worker.sh:9`. Change: find
    the folder as run-worker.sh makes it (from `git worktree list`), or refuse without REPORTS_DIR when
    `~/wt/reports` has no file of that name. Kind: kit fix. Yes: standing order.
24. **`git reset --hard` over uncommitted work.** Members: #406. Targets: `hooks/rtk-guard.py`, `Toolkit.md:80`.
    Change: refuse `git reset --hard` while tracked files are modified; the Push guard row says to push part of a
    branch from a worktree of its own. Kind: kit fix (guard). Yes: standing order.
25. **Picture schedules past two hours.** Members: #500. Target: `Toolkit.md:19-20`. Change: a run that may outlast
    2 h starts with `setsid nohup ... & disown` and is watched with a Monitor on its log. Kind: note. Yes: the
    owner's yes (notes).
26. **Room tests start at midnight.** Members: #325. Target: `Testing.md`. Change: a room test of a rule that changes
    by day or night sets its hour; the epoch is midnight. Kind: note. Yes: the owner's yes (notes).
27. **The audio stand-in's reach.** Members: #399. Target: `client/src/thread/audioAway.test.ts`. Change: a test plays
    the synth's `warmNote` and one note through the stand-ins, so any Web Audio call they lack fails offline. Kind:
    barrier (a test). Yes: the owner's merge yes.

## Log problems

- **0434 has no front matter and lost its body.** The file holds only the "Fourth instance" paragraph. The full entry
  (header, issue, proposal, third instance) was saved as `0406-deploy-path-and-clippy-misses-reach-ci.md` in
  origin/toolkit-data commit 0325f11d; save 60f7cafe replaced it with the paragraph alone, and 4eae5fdd renamed it to
  0434. A container that appended to a file it did not hold won the save's rebase (`toolkit-data.sh` rebases with
  `-X theirs`, its own documented "this container's wins"). Restore it from 0325f11d with the fourth paragraph; the
  kit's save should refuse an observation whose new version has no front matter.
- **0439 and 0448: front matter opened, never closed** (one `---` line each), so the header does not parse; both have
  been so since their first save (1be998c0, 285c9a07).
- **Ids taken twice in this slice:** 431, 464, 466 (466 three times with 0466-stale-room-wasm-native). Across the log,
  38 ids are held by two or more files; this slice's files share ids with others at 0371, 0390, 0434, 0435, 0438,
  0439, 0456 (four files), 0457 (four), 0458 (three), 0459, 0462, 0465 (three), 0482 (three), 0488 (three), 0496 and
  0498. `toolkit-data.sh` renumbers only files a save added that clash with the branch's tip (`:35`,
  `--diff-filter=A "$tip" HEAD`), so clashes born in one container, or already on the branch, stay. Approved 11-27
  decision 13 named the numbering; it still fails.
- **`type` outside the schema** (`open-source` or `internal` only, `references/observation-log.md`): 49 of 63 use
  `friction` (35), `tool-clash` (4), `correction` (3), `pattern` (2), `gap` (1), or none (4).
- **Fields outside the schema or missing:** `proposed_rule` on 39 entries and `resolved_by` on 0500 and 0502 (read by
  nothing); 0368 uses `proposal` and lacks type, skill, proposes_skill, target_file, siblings_checked (mandatory),
  parked_until, resolved, resolution, reference; 0387 and 0388 have no `title`; 0403 lacks parked_until, resolved,
  resolution, reference; 0438 has `kind:` for `type:`, `skill` as a string, and no title, target_file, area,
  session_context, siblings_checked or commands_verified; 0474 lacks reference, resolution, commands_verified; 0488
  lacks type, date, area, skill, proposes_skill, commands_verified, and its target_file is a string.

## Decisions the brief did not cover

- Twin ids are told apart by slug in every line and cluster; none was renumbered here (read only).
- A header that parses with `status: open` but misses fields or uses non-schema values is not BROKEN; it is listed
  under Log problems. Only no header (0434) and an unterminated one (0439, 0448) are BROKEN.
- 0434's content verdict was judged on its full text from the toolkit-data history, since the file itself has lost it.
- A duplicate was dropped only where it adds no proposal of its own (#453, #465); its recurrence still counts toward
  the "failed twice" test of its cluster. #449 stays ACT: it proposes a workflow change #427 does not.
- An entry whose fix covers some points is ACT with the done points cited, per the brief; #326 and #343 differ
  because #343's every point is covered and #326's flash point is not.
- Where a run was the only proof (Overlook drawn whole, `?at=saltgrass-downs` arriving, naga's uniformity check,
  worker-fetch routing), the verdict leans on code or a commit message and says UNCHECKED or "its claim, not rerun".
- New development hooks (cluster 13) are put to the owner through the pull request, since decision 10 named fixing
  existing hooks and two specific new ones, not hooks in general.
- Barriers for "cause put to the owner unreproduced" (cluster 7) can reach only workers' and reviewers' reports; the
  lead session's own words in chat have no script that can refuse them, which the cluster says.
- Found on the way, outside any observation: `__qaRing`, `__qaHome`, `__qaCabin`, `__qaDwelling` and `__qaDecorate`
  exist in the client (`qaViews.ts:159`, `client/src/game/decor/dwellingTrips.ts:101-102`) but Browser QA names none
  of them; and `runAsked.ts:1`'s "Under `npm run dev` only" understates a `NODE_ENV=development` build.
