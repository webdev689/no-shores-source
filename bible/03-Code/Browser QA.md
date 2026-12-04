---
type: reference
code:
  - tools/claude-toolkit/webgpu-shot.cjs
  - client/src/game/qaViews.ts
  - client/src/game/runAsked.ts
  - client/src/game/footNode.ts
  - client/src/editor/isleEditor.ts
  - tools/modules/render.py
  - tools/claude-toolkit/encounter-plan.ts
  - tools/claude-toolkit/webgpu-stall.cjs
  - tools/claude-toolkit/webgpu-perf.cjs
  - tools/uiShot.mjs
  - tools/claude-toolkit/shot-guards.cjs
  - tools/claude-toolkit/dungeon-plan.ts
  - client/src/game/devAddress.ts
  - client/src/game/qaRoom.ts
  - crates/room-wasm/src/qa_door.rs
---
# Browser QA

How a session tests the game in a browser and takes pictures of it headless. The [[Toolkit]] lists the other tools.

## Testing a page

- Playwright with the preinstalled Chromium; never run `playwright install` in a cloud session.
- To test or measure, make no HTML page ([[HTML Is Avoided Where It Can Be]]): open a non-HTML URL of the dev server
  and import a module there.
- Before a PR, drive an interactive feature once in the real editor with Playwright's keys and mouse.
- Poll the panel for state, not the clock: headless frames run the sim at about a fifth of real time.
- Pin a random outcome with an `addInitScript` stub of `crypto.getRandomValues`.
- A test of what lands where on the screen takes its input from the real picture's extents, and is seen to fail
  without the fix: a stand-in's extents prove only the stand-in.
- On the website (`site/`), the one place with HTML elements and stylesheets, fix a box's width to fit a text only
  after laying the real element on the built page, its sheets and face loaded, and comparing `scrollWidth` with
  `clientWidth` for the longest text it holds.

## The picture driver

Page screenshots of a WebGPU canvas are blank, and presenting to one loses the device headless.
`node tools/claude-toolkit/webgpu-shot.cjs <steps.json>` gives the game's canvas a texture of its own, in the game's
worker as on the page, and writes each picture from it (a page without that worker, laid under the HUD). Its header
says the steps. Run it on an idle machine, never beside cargo builds.

- **Serving.** Capture a built page, never the dev server: an edit reloads a dev server's page mid-run and loses the
  rest of it. Run `npm run -s fixtures` first, then build into this checkout's own `dist` by its absolute path,
  `npx vite build --outDir "$PWD/dist" --emptyOutDir` (Vite's root is `client/`, so a relative `--outDir` lands under
  `client/`), and `npx vite preview --port 5173`. The driver refuses a page whose hashed script is not in this
  checkout's `dist`, naming the path it looked for and that command. Port 5173 is the only origin R2 answers; where
  another checkout holds it, serve on another port and give the plan `"anyPort": true`, and the driver fetches R2 for
  the page and its workers. Behind a cloud session's proxy (`HTTPS_PROXY`) it launches the browser on it, localhost
  bypassed.
- **A refused R2.** The game's files come from R2's public bucket, which must answer. Where this session's network
  refuses it (the proxy's 403, a refused tunnel), the driver, uiShot and the probes each print "this session's network
  refuses R2" once and stop: move the session's network to an environment whose rule allows the R2 host, then run
  again. Retrying in the same session changes nothing.
- **One run at a time.** The driver holds a lock (`webgpu-shot.lock` in the temporary folder): a run started while
  another holds it waits its turn, and waiters are served in the order they came (a ticket each, in
  `webgpu-shot.lock.queue`). A lock or ticket whose run died, or written before the machine last booted, is stale and
  cleared. It refuses a server on the plan's port that serves another checkout. Take no picture beside a cargo build:
  both slow to a crawl.
- **A run past two hours.** A picture schedule that may outlast a background job's 2 h limit is started detached,
  `setsid nohup node tools/claude-toolkit/webgpu-shot.cjs <plan> > <log> 2>&1 & disown`, and watched with a Monitor
  on its log's last line.
- **Stopping the server.** `npx` starts Vite under a wrapper, so `kill $!` stops the wrapper and leaves Vite serving.
  Start `node_modules/.bin/vite preview --port 5173 &` and stop it by that pid, never by `pkill -f`.
- **The game's own interface.** The page has no HTML to read: `waitFor`, `clickText` and `press` (a node's id) read
  the game's interface through `__ui()` ([[Interface]], "Read and driven headless"). While the arrival's veil stands
  they find nothing, its own words (the place's name) included, so a step after one acts on the place itself.
  `{ "ui": "<file>.json" }` writes what it shows, each node's id, words and box, to read instead of a picture.
- **What it prints.** Each console error and warning, the page's and the game's worker's (marked `(worker)`), with
  the address of the resource that failed: the game's own reason for holding back (the veil lifted before the place
  was ready) is a warning. Each shader that fails to compile, which WebGPU reports only as a warning, and each WebGPU
  validation error, which loses a frame without a word (`cargo xtask shaders` checks every shader offline first,
  [[Checks]]). A `frames`, `waitFor` or `views` wait that times out says what the interface showed and the page's own
  text. At the end, each of the plan's `routes` never served. A long wait for a place drawn whole goes faster in a
  small frame (`"size": [640, 360]`).
- **Steps that drive.** `eval` and `frames` run in the game's worker, where `__play`, the `__qa` hooks and `self`
  are. A `{ "move": [x, y] }` step brings the pointer there without a button, as a hover; `{ "down": [x, y,
  "right"] }` then `{ "up": "right" }` press a button and let it go, a `move` between them a drag. A wheel step's
  fourth number sends that many notches a frame apart; `{ "hold": ["w", seconds] }` holds a key. `{ "pageEval": "js"
  }` runs on the page instead, where its own DOM and pointer lock are. Any step with `"if": "js"` runs only while that
  holds in the game's worker.
- **A phone.** The plan's `"touch": true` gives the page a touch screen and `"scale": 2` the device's pixels to a CSS
  pixel (1 unless said); `{ "tap": [x, y] }`, `{ "tapText": "words" }` and `{ "touch": [[x, y], ...], "seconds": s
  }` (a finger drawn through the points and lifted after `s` seconds: a drag, or one point held) touch it.
  `&insets=` in the address stands in a phone's safe-area insets (`ui/safeArea.ts`).
- **The pointer lock.** Headless Chromium grants every lock. `"pointerLock": true` stands Chrome's rule in: a lock
  asked in a click's or a key's gesture is granted, one asked otherwise (from a timer, say) refused with
  `pointerlockerror`. A `pageEval` counts as a gesture: Playwright evaluates as one.

## Rehearse without the GPU

Give the plan `"noGpu": true` to check what the game does rather than how it looks: nothing reaches the GPU, so the
game runs every frame at full speed, its interface still laid and read; it takes no picture.

- Before a GPU picture of a moment deep in a flow, run the same plan with `noGpu` and `ui` dumps first: it reaches
  the moment in minutes and names what stops it (a start screen, a refused hook).
- Count the frames a GPU picture waits by the game time a frame steps under SwiftShader, not by wall time: a camera's
  2.4 s flight needs some 36 frames.
- A timed hold (a chest's 1 s search) finishes only `noGpu`: with the GPU a headless frame moves the game too little.

## The QA hooks

A page playing alone (`&offline`) with `&spawn=` in its address lends the driver its hooks; a development build
(`NODE_ENV=development npx vite build`) lends the rest. A player's page has none. Each answers whether it did, and
one that did nothing says why on the console, which the driver prints. The address's development-only parameters
(`&minute=`, `&hour=`, `&public=`, `&speed=`, `&bots=`, `&heroic=`, `&run=`, `&prologue=`, `&arrival=`, `&foes=`) do
nothing on a production page, which says so: one console error each, "`&minute=` needs a development build".

- `&spawn=<east>,<south>[,<bearing in degrees>]` says where the arrival stands; `&view=first` or `&view=third,<m>`
  its camera. `&foes=` asks the room played alone for foes ([[Game]]) (development).
- `__qaView(view)` arrives again in the node at a point as a fresh character: the gear's Aurem and resources start
  over, and a chest opened stands again. The room stands the body clear of boxes, so check `__qaWhere()` against the
  point before reading a prompt, and try another side.
- `__qaWhere()` gives the body's `x`, `y`, whether it lies `dead`, and whether the place is drawn `whole`: a city is
  built and the plants laid a few milliseconds of the page's clock a frame: some 200 frames after an arrival behind
  its veil, some 1,000 after a `__qaView`, which raises none (the plants take 6 ms a frame in play, 30 behind a veil),
  and a headless frame takes seconds. A `views` step, and a `{ "whole": true }` step after a `__qaEye` and a frame,
  wait for `whole` with the page's clock run 60 times slower, so each frame does that many frames' work; the clock
  then catches up to the page's own.
- `__qaEye([east, south, up, bearing, degrees down])` stands the camera anywhere, on foot, at sea and in the story;
  `__qaEye(null)` lets it go. At sea it takes the sea's own metres.
- `__qaLook(view)` turns the camera to a view without arriving again (development).
- `__qaDrops(laid, { yaw, pitch, view })`, on a development page of the Test Ground (`/testground/`), lays each kind of
  drop (a Vestige or an Ammo box, or an item as itself by its kind's name) where the player stands and faces,
  flying or at rest (`testground/qaDrops.ts`); its `view` (`{ firstPerson, distance, shown }`) and `pitch` stand the
  camera for a picture. `__qaOwn()` there reads the player's fighter as predicted, whether the pointer is held, the
  move and frame the figure shows, and its facing. The Test Ground's panels are driven by `press` (an Art worn by
  `tg:arts:worn` then `tg:arts:worn:<number>`, filled by `tg:arts:fill`), the view's click holds the pointer, `r` casts
  the Anima and the right button swings.
- `__qaSea()` sets out for the ship as "Return to ship" does, only from on foot: under the arrival's veil it answers
  false. A sea plan asks it again until `self.__qaGame.flow.mode === 'sea'`, and pictures only then.
- `__qaShip({ hull, dress, emblem })` dresses the own ship as a page alone cannot, holding no gear; `null` lets go.
- `__qaSky({ cloud: 1, falling: 1 }[, worldS])` tells the sky that weather over its own, its clouds held still;
  `null` gives the world's back. A plan's shifted `Date.now` never reaches the weather.
- `__qaBoss({ atFight: true })` takes a story mission's boss as at his fight, so a page played alone (no story)
  sees him wake and the look across the pit; `__qaBoss({ call: true })` barks his call on the next frame (development).
- `__qaClock(seconds)` moves the page's clock on by that many seconds at the next frame (development): a headless
  frame moves it at most 0.1 s, so shots a little apart come out the same. Step it between shots to picture what
  time drives (a breath, a light's breathing, water's ripples); the room's own clock is not moved.
- `__qaHold(true)` holds the page's clock still between `__qaClock` steps (development), so an effect a tenth of a
  second long (a muzzle's flash) is pictured at a moment of its own; `__qaHold(false)` lets it run.
- `__qaHealth(share)` sets the player's own health in the room played alone to that share of their most, 0 felling
  them (development), through the room's own rules, as a character's kept body is given back: low health's grey
  edges and death's drain are then pictured in a real frame. A room whose gate shuts to the character as kept (a
  patrol before the prologue is done) refuses it.
- `__qaFight(metres)` starts a sea fight offline (development): a captain stood that many metres (300 unless said)
  east of the player's ship, which meets it. Only the scratch room module has that door: build it with `cargo build
  -p room-wasm --features qa --target wasm32-unknown-unknown --release --target-dir target/qa-room`, route the page's
  `room.wasm` to `target/qa-room/wasm32-unknown-unknown/release/room_wasm.wasm` with the plan's `routes`, and call it
  once `flow.mode === 'sea'`; the shipped module answers that it has no picture door.
- `__qaDoors()` gives each of a patrol's entrances' doors as its room gave them: the door's middle, the way it looks
  out and its sill (development; `dungeon-plan.ts`'s `entrances` pictures each from its front).
- `__qaRank({ level, toNext, fruitGrowing, prologueDone, ship: { level, toNext } }, seconds)` stands in for the gear
  the rank-ups and the XP bar read, each call a message of its own, and stands their clock at `seconds`, as headless
  frames are too slow for a notice's own ([[Rank-Ups]]); `null` gives the room's back.
- `__qaGame` is the game's state (`flow`, `sea`, `helmMap`) for an `eval` to read and drive.
- `&minute=<Unix minute>` stands the clock of a node's room played alone, and the page's, at that minute
  (development); it runs on from there. The world's day lasts a wall hour, so the hour of minute `m` is
  `((m - 29891520) mod 60) × 0.4`. Public events run on that clock ([[Public Events]]): with `&public=raid` the raid
  starts at once from it (development).
- `&hour=<0 to 24>` holds the world still at that hour of the day, the room's clock and the page's alike
  (development): pictures taken minutes apart share one light, so a before-and-after pair needs no timing. With
  `&public=` it holds at that event's start.
- `&speed=` and `&bots=` play a node's room through with bots (development, [[Public Events]]); `__play.read` stays
  null with no bots unless `until` is set.
- `&run=<room>` goes into that run once on foot (development): an Elite Dungeon's, or a Breach's alone
  (`node-<zone>--breach-normal--run-<8 letters>`).
- Playing alone, `Foot.gear` is null: what the room alone says of the player's gear is `held.alone`. A state handed
  to `held.alone` lasts one room message; wrap the field in a getter that lays the state on each.

## Places and how to reach them

- **The sea.** A development page offline with `&spawn=` (`/?at=overlook-social&spawn=&offline`): `__qaSea()`, then wait
  for `flow.mode === 'sea'`. Place a ship staged on the water ahead of the camera's bearing. Watch the driver's exit, or
  a line only it prints, never a grep for "Error", which matches the plan's own text.
- **Many views in one load.** Arrive in the zone with `?at=<zone>`, and `waitFor` the HUD (`All controls`) before the
  views step. `{ "views": "target/shots/saltmere.json", "zone": "<id>", "into": "<folder>",
  "settle": 15 }` arrives the body at each `[east, south, bearing, "first" | "third,<m>", "name"]` and writes
  `<into>/<name>.png`; a view outside the loaded node is refused. `cargo test -p room --test shots_listed shot_list
  -- --ignored` writes the list from the layouts as laid (rerun it before taking pictures).
- **Content not yet on R2.** Map each new mesh (`modules/<hash>.mesh` from the manifest) to the local bake with the
  plan's `routes`, hold the world at a clear hour with `&hour=`, and `waitFor` the HUD (`All controls`) before the
  first picture: the first frames are black.
- **The story.** `?prologue=<beat>` starts a beat only under `npm run dev`, so run that dev server in a worktree of
  its own, where no edit or merge reloads it, and run that worktree's own driver: the driver refuses a server that
  serves another checkout than its own. Click past "Click or press any key to start" first. `__qaEye` stands its
  camera, and `self.__prologue.ahead(seconds)` plays the story on that far before the next frame is drawn, once the
  beat shows.
- **A sea island's plants.** The World Editor's Islands mode with `&islePlants=game`
  (`?mode=islands&isleSeed=7&isleClimate=<climate>&islePlants=game`) draws the land's plants as the game does.
- **A Blender module.** `tools/modules/render.py <module> <png> --no-ground` leaves the ground out, so a module seen
  from below (an airship overhead) is pictured as players see it. Render "before" pictures from a `git archive` copy
  of the base, never from the worktree being edited. `tools/modules/bake.py <out> --only <prefix>` bakes only the
  modules named so and rewrites only their manifest entries; CI's whole bake stays the check. Its folder then holds
  only those meshes, so `publish.py` cannot publish from it.
- **A dungeon.** `dungeon-qa-build.sh` builds a scratch room module that joins before an entrance and moves the
  player, and `dungeon-plan.ts` writes the plan that pictures a patrol's dungeon storey by storey: it goes in by the
  address's `&run=` (a page of this checkout's Vite, `npm run dev`), stands each view on its storey's floor with
  `__qaEye`, and pictures each room, each flight from its head and foot, each great space from its landing and its
  hall, and the map on each storey, each map key waiting for the map's own words. A view whose body never stands is
  skipped, said on the console, and the run goes on. Its `entrances` mode pictures each of a patrol's entrances from
  its door's front, in the patrol itself. Its encounters' moments are in "Encounter pictures".

## Encounter pictures

Every moment of an Elite Dungeon's seals and Court a player meets, headless. Build the scratch room module
(`QA_NOFOES=1 bash tools/claude-toolkit/dungeon-qa-build.sh <dir>`; `roomModuleShipped.test.ts` holds the shipped
module to no QA hook), serve a development page from a worktree of its own (`npx vite --port <free port>`, so edits
elsewhere do not reload it), write the plan with `tools/claude-toolkit/encounter-plan.ts` and run it with that
worktree's picture driver, which refuses a server of another checkout. `dungeon-qa-build.sh`'s header says the hooks,
`encounter-plan.ts`'s the moments and the arguments. The plan goes into the run with `&run=` and opens the QA hooks with
`&spawn=`; it asks each stand again until `__qaWhere` stands there, failing if it never does, and turns the camera with
`__qaLook`. A worker measured a frame at 2.5 s on an idle machine and about 5 s beside a build (its report, not measured
again here).

## Interface pictures

`node tools/uiShot.mjs <shots.json> [--port 5173]` draws the interface the game draws, headless, through the real
renderer; its header says the fields. On another port it still fetches R2's files as from 5173, the one origin R2
answers; where this session's network refuses R2 it says so once and stops. For a one-off menu state, write a scratch
module under `target/` that imports `menuShot` from `/src/game/journalShots.ts`, and name it in the shot as
`"module": "/@fs/<absolute path>"`. A copy of uiShot itself under `target/` cannot find its modules, since Vite's root
is `client/`.

## The probes

Both run an unminified development build (`NODE_ENV=development npx vite build --minify false --outDir "$PWD/<dist>"`,
so the QA hooks and `&spawn=` work) on port 5173 with the picture driver's patches, and drop the GPU's submissions
unless asked, so the worker's JavaScript runs every frame. Each refuses to start while another server holds 5173, and
stops, saying so, where this session's network refuses R2. Their headers say the arguments and what each prints or
writes. Run them on an idle machine, never beside cargo builds.

- **A freeze or a hang** (the picture stops, a thread's heap climbs): `tools/claude-toolkit/webgpu-stall.cjs`, each
  beat of the story in turn.
- **Where a frame's time and garbage go**: `tools/claude-toolkit/webgpu-perf.cjs`, with a plan.

## The desktop app

Playwright's keys and mouse reach the page but never Electron's `before-input-event`, so the shell's own keys (F11,
Alt+Enter, F12) need real X input: `xdotool windowfocus --sync <window>` (not `windowactivate`: xvfb has no window
manager), then `xdotool key F11`. Playwright's `_electron` cannot attach to a packed app with the inspect fuse off:
run the binary and read its `app.log`. The app loads at once, so a driver reloads the page after `context.route(...)`.

## Staging a picture

- Stage every input from one staged target: the lay, the aim, the card and the hull all come from the same ship, so
  the picture shows a state the game can reach. Say in the report what each picture staged.
- Keep staging files under `target/`.
- For a visual defect, patch one shader layer off per run at `GPUDevice.prototype.createShaderModule`, measure a
  crop, and look at one montage per round.

## Reading a picture

Read each picture twice: once for the change, and once as a player would see it. List every fault in the frame
(light, weather, clipping, missing or floating pieces), whether or not the change caused it, and say which ones the
change predates. A UI change is judged beside its target (the owner's reference picture or the approved twin
surface), in a picture made with the real code, assets and container.
