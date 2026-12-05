import type { Gpu } from '../gpu.ts';
import type { MapWater } from '../heldmap/watersWash.ts';
import { warmFlora } from '../nature/flora.ts';
import type { Point2 } from '../overworld/ground.ts';
import type { Placed } from '../player/figures.ts';
import { Input, keyUpNameOf } from '../player/input.ts';
import { newPlayer } from '../player/player.ts';
import { askedView } from '../player/playerCamera.ts';
import { Walker } from '../player/walker.ts';
import { MarkView } from '../ships/markView.ts';
import { HULL_NAMES } from '../ships/hulls.ts';
import { sailedShip } from './sailedShip.ts';
import { Ambience } from './audio/ambience/ambience.ts';
import { MusicDirector } from './audio/music/director.ts';
import { Charting } from './charting.ts';
import { arriving, type Flow, type Happening, next, onTheSea } from './flow.ts';
import { keepPlace, placeKept, placeNow, resume } from './relog.ts';
import { lieOffRegionLeft, zoneLeft } from './regionLeft.ts';
import { Foot, type FootContext } from './foot.ts';
import { enterBreachRun, enterDungeon, enterLandRun } from './footEntries.ts';
import type { TripGame } from './dungeonTrips.ts';
import { DungeonDrawers } from './dungeonDrawers.ts';
import { startActivities } from './activityScreens.ts';
import { PathwayGate } from './explore/pathwayGate.ts';
import { setGearScreenOpen } from './gearScreen.ts';
import { HelmMap } from './helmMap.ts';
import { foesAsked } from './foesAsked.ts';
import { FriendlyTraffic, waterOf } from './friendlyShips.ts';
import { shipPeopleOf } from './shipPeople.ts';
import { type IsleHeld, Isles } from './isles.ts';
import { islePlanWorker } from '../network/islePlans.ts';
import { RoomConnection } from '../network/roomConnection.ts';
import { islesDrawing } from './islesDrawing.ts';
import { SeaLandings } from './seaLandings.ts';
import { seaLayer } from './seaScreen.ts';
import { islandScreen, zoneMapOf } from './islandPanel.ts';
import { ashoreOn, ashoreWords } from './isleVisit.ts';
import { enterDwelling, letGo, placerTakes } from './decor/dwellingTrip.ts';
import { isleMarksOf } from './mapMarks.ts';
import { FootView } from './footView.ts';
import { bootGame, SEA_SHIPS } from './gameBoot.ts';
import { afterStoryOn } from './welcome/afterStory.ts';
import { questsOn } from './quests/quests.ts';
import { Lore } from './compendium/lore.ts';
import { FIRST_LOOK, keptLook, plainDressOf } from './prologue/look.ts';
import { askedArrival } from './gates.ts';
import { installQaViews } from './qaViews.ts';
import { type Playing, startFrames } from './gameFrame.ts';
import { type Landmass, openLandmass } from './landmass.ts';
import { roomNow } from '../sky/worldClock.ts';
import { helmControls } from './helmControls.ts';
import { arrivalFacing, FIRST_NODE } from './nodes.ts';
import { startGearWindow } from './gearWindow.ts';
import { listenForLook } from './lookRound.ts';
import { inspectAgainst } from './social/social.ts';
import { rejoinOnGuild } from './footPlace.ts';
import { listenForControls } from './gameKeys.ts';
import { keptWaters } from './pageWaters.ts';
import { companyJoin } from './companyJoin.ts';
import { ForestGame } from './explore/forestGame.ts';
import { WayBetween } from './passages/wayBetween.ts';
import { sailOrTravel } from './seaTravel.ts';
import { openSea, seaJoin } from './seaJoin.ts';
import { seaPointer } from './seaPointer.ts';
import { tilesLandFrom } from './seaLaw.ts';
import { arrivalAt, type NodeInfo } from './worldData.ts';
import { startTravel } from './travel.ts';
import { Drain } from './drain.ts';
import { leaveOnWalk } from './characters/storyWalk.ts';
import { returnToShip } from './toShip.ts';
import { onOtherLand } from './tripBack.ts';
import { fastTravel } from './fastTravel.ts';
import { dialogueWaits, speaking } from '../speech/dialogue.ts';
import { obtainedLayer } from './obtained.ts';
import { rankLayer, rankParts } from './rankLayer.ts';

/**
 * The game: the player arrives in Overlook's social space, plays on foot, returns to their ship, sails the sea, views
 * an island's side and lands at a node, each through a veil while the place loads. This boots the pieces
 * (`gameBoot.ts`), keeps the travel and the player's actions, and starts the frames (`gameFrame.ts`); each mode is
 * its own module.
 */
export async function startGame(gpu: Gpu, canvas: HTMLCanvasElement): Promise<void> {
  // The size ships are drawn at this frame, which a ruin's wrecks are drawn at too: the sea's, true size on foot.
  let shipScale = 1;
  const boot = await bootGame(gpu, canvas, () => shipScale);
  const { hud, stack, ui, story, rooms, link, session, world, landTexts, start, shown, roomModule, land } = boot;
  const { scene, shipModels, figureView, forge, firstPerson, store, sloop, movement, drawersOn, terrainFor } = boot;
  const { builtHulls: hulls } = boot;
  const dungeons = new DungeonDrawers(gpu, figureView, boot.cityAssets, boot.biomeOf, canvas, ui);
  const { continents } = world;
  const input = new Input(canvas, (name) => ui.typing || placerTakes(name), ui);
  const dress = plainDressOf(keptLook(localStorage) ?? FIRST_LOOK);
  const you: Placed = { id: 1, x: 0, y: 0, z: 0, facing: 0, dress, anim: 'idle', frame: null, spin: false };
  // Arriving, the camera stands back to show the whole figure; the address may ask for another view (`&view=`).
  const arrivalView = askedView(location.search) ?? { firstPerson: false, distance: 4.5, shown: 4.5 };
  const walker = new Walker({ ...newPlayer(movement, 0, 0), view: arrivalView }, you, firstPerson, forge);
  /** The ground the camera keeps over: an island's where one stands higher than the land's. */
  const groundAt = (x: number, y: number): number | null => {
    const [isle, land] = [islesView.groundAt(x, y), scene.groundAt(x, y)];
    return isle === null ? land : land === null ? isle : Math.max(isle, land);
  };
  // The ways onto foot into a dungeon, a Breach's run, a mission's run on land and a patrol zone, as `goInto` goes.
  const intoDungeon: TripGame['intoDungeon'] = (...into) => goInto(() => enterDungeon(footContext, ...into));
  const intoBreach = (into: Parameters<typeof enterBreachRun>[1]) => goInto(() => enterBreachRun(footContext, into));
  const intoLandRun = (into: Parameters<typeof enterLandRun>[1]) => goInto(() => enterLandRun(footContext, into));
  // A house's mission out in the forest is stood in by the forest, which draws its block (`forestMission.ts`).
  const intoForestRun: TripGame['intoForestRun'] = (...into) => forest.intoMission(...into);
  const ontoPatrol: TripGame['ontoPatrol'] = (...onto) => goInto(() => Foot.enter(footContext, ...onto));
  const ways = { tell: (words: string) => tell(words), leave: () => onFoot.leaveDwelling?.() };
  const intoDwelling = (into: Parameters<typeof enterDwelling>[1]) =>
    goInto(() => enterDwelling(footContext, into, ways));
  // The activities: the dungeons' ways in and out, their screens, and the sea's word of gear.
  const { trips, screens, onFoot, heed } = startActivities(world.nodes, link, {
    ...{ foot: () => playing.foot, landNodes: () => playing.landmass.nodes },
    onLand: (id, work) => onOtherLand({ now: () => playing.landmass, open: () => landOf(id), put: putBack }, work),
    atSea: () => (onTheSea(playing.flow) ? (playing.sea?.gear?.gear ?? null) : undefined),
    travel: (happening, work) => travel(happening, work),
    tell: (words) => tell(words),
    module: roomModule,
    ...{ intoDungeon, intoBreach, intoLandRun, intoForestRun, ontoPatrol, intoDwelling },
    ontoSea: () => backAboard(), // out of a run from the sea: over the island's tiles, or at sea off a sea island
    drawers: dungeons,
  });
  /** The houses' roads: their tracker, lines, marks and offers at the keepers' counters. */
  const quests = questsOn(stack, () => link?.keptAs ?? null, forge, roomModule);
  const footContext: FootContext = {
    movement,
    land,
    walker,
    forge,
    rooms,
    roomModule,
    groundAt: (x, y) => groundAt(x, y),
    // Under `npm run dev` only, `?foes=` asks a room playing alone for foes to fight.
    foesAsked: import.meta.env.DEV ? foesAsked(location.search) : [],
    session,
    trips: onFoot,
    usePrompt: hud.usePrompt,
    speak: (counter) => quests.speak(counter),
    forestUses: () => forest.uses(),
  };
  // The fight's display keeps clear of the HUD's hints, where the interface last laid them.
  const footView = new FootView(gpu, stack, forge, (drawn) => [hud.hintsBox(drawn)].filter((box) => box !== null));
  hud.onBesides(() => ({ ...footView.shown, speaking: speaking(), map: playing.helmMap.shown }));
  /** Death's grey over the world, drawn under the interface, and the music. */
  const [drain, music] = [new Drain(), new MusicDirector()];
  const closeSource = (left: number, top: number, step: number, samples: number) =>
    land.ground(left, top, step, samples, samples);
  const landmass = boot.landmass;
  const playing: Playing = {
    flow: boot.flow,
    foot: null,
    sea: null,
    after: afterStoryOn({ gpu, canvas, stack, forge }),
    quests,
    lore: new Lore(localStorage, () => link?.keptAs ?? null),
    through: null,
    helmMap: new HelmMap({
      ...{ gpu, store, stack, outlines: continents.map((each) => each.outline) },
      sea: () => playing.sea,
      sail: (to, travel) => sailFor(to, travel),
      travel: (zone) => void fastTravel(() => playing.foot, zone, hud, tell),
      shut: () => screens.seasShut(),
      made: (map) => {
        whenOpen((open) => map.setWaters(open));
        map.setRegions(world.regions ?? []);
      },
      quest: () => quests.nodes,
    }),
    seaWord: null,
    landmass,
    zones: world.nodes,
    drawers: drawersOn(landmass),
    ready: false,
    waited: 0,
    told: null,
    get shipScale() {
      return shipScale;
    },
    set shipScale(scale: number) {
      shipScale = scale;
    },
  };
  /** The waters, opened once off the first frame: the held map, the friendly ships, the sea's names and its weather. */
  const { waters, whenOpen, weather } = keptWaters(roomModule, world, (open) => playing.helmMap.held?.setWaters(open));
  const traffic = new FriendlyTraffic(waters, SEA_SHIPS);
  /** The sea's islands the room tells of. */
  const isles = new Isles(
    islePlanWorker(roomModule),
    continents.map((each) => each.climate),
  );
  // The islands' trees, shrubs and grass are the land's own plants (`isleNature.ts`), not the islands' modules.
  const { view: islesView, show: showIsles, drawer: islesDrawer } = islesDrawing(gpu);
  /** The island the player stands on, drawn though the sea no longer tells of it, and the sea's word it opened on. */
  let [ashore, ashoreWord]: [IsleHeld | null, string | null] = [null, null];
  const waterHere = () => waterOf(scene.land?.swell, playing.landmass.heightAt);
  /** Draws the landmass `opened` in place of the one left, at sea and on land. */
  const showLandmass = (opened: Landmass) => {
    playing.landmass = opened;
    playing.drawers.release();
    playing.drawers = drawersOn(opened);
    scene.setLand(opened.view, terrainFor(opened), boot.biomeOf(opened.id));
    playing.sea?.setLandmass(opened);
  };
  /** Opens the landmass `continent` in place of the one shown, where it is another. */
  const landOf = async (continent: string | undefined) => {
    if (continent && continent !== playing.landmass.id)
      showLandmass(await openLandmass(land, world, landTexts, continent));
  };
  /** The landmass left opened again and drawn: the land's worker holds one, and a way back stands on its ground. */
  const putBack = async (left: Landmass) => showLandmass(await openLandmass(land, world, landTexts, left.id));
  const charting = new Charting(
    continents,
    (id) => openLandmass(land, world, landTexts, id),
    showLandmass,
    // Its flora fetched ahead, so its land opens without waiting on the network.
    (id) => {
      const biome = boot.biomeOf(id);
      if (biome) void warmFlora(biome);
    },
  );

  /** Leaves wherever the player was: death's grey, the story's last moment and a piece held in the placer go with
   *  them. */
  const leaveHere = () => (drain.toward(false), playing.after.leave(), letGo());
  /** Leaves wherever the player was for the place `entering` stands them in. */
  const goInto = async (entering: () => Promise<Foot>) => {
    aboard = null;
    leaveHere();
    playing.foot?.leave();
    playing.foot = null;
    playing.sea?.leaveRoom();
    // The held map's coasts are worked out behind the veil, not on its first raising on land.
    void playing.helmMap.made;
    playing.foot = await entering();
    if (!playing.foot.dungeon) dungeons.forget();
    // The rain stops under whatever a body meets overhead there: a roof, a ceiling, an arch.
    scene.sky.shelterUnder(playing.foot.boxes);
  };
  const goFoot = (node: NodeInfo, facing: number, seas = playing.helmMap.difficulty, guild?: string | null) =>
    goInto(() => Foot.enter(footContext, node, facing, seas, undefined, guild));

  const goSea = async (start?: { readonly anchorage: Point2; readonly heading: number }) => {
    leaveHere();
    const left = zoneLeft(playing.foot);
    playing.foot?.leave();
    playing.foot = null;
    scene.sky.shelterUnder([]);
    playing.sea?.leaveRoom(); // at sea already, as one boards a company member's ship
    let sea = playing.sea;
    if (!sea) {
      const hull = {
        ...{ waterline: sloop.waterline, marks: new MarkView(gpu), shown: (hull: number) => shipModels.shown(hull) },
        way: (hull: number) => hulls()?.[hull]?.way ?? 1,
        warm: () => Promise.all(HULL_NAMES.map((name) => shipModels.load(HULL_NAMES.indexOf(name)))),
      };
      const outlines = continents.map((each) => each.outline);
      sea = await openSea(playing, { hull, outlines, context: footContext, waters, world, isles }, start);
    }
    lieOffRegionLeft(sea, left);
    sea.cameAboard();
    // The held map's coasts are worked out behind the veil, not on its first raising.
    void playing.helmMap.made;
    await enterSea();
    dungeons.forget(); // once aboard, as `goInto` once arrived: a failed return's way back finds the dungeon drawn
  };

  /** Back aboard from a place: over the island's tiles again where the ship waits within reach of its coast, as L
   *  would offer to land there; elsewhere, or off a sea island, at sea. Framed for the canvas, as no sea frame may
   *  have run yet. */
  const backAboard = async () => {
    await goSea();
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (tilesLandFrom(playing.sea?.landfall ?? null) && playing.sea?.goAshore(aspect))
      change({ kind: 'view-landings' });
  };

  let aboard: string | null = null; // the company member whose ship the player sails aboard, if any
  const enterSea = seaJoin(
    playing,
    boot,
    (said) => quests.hear(said),
    () => aboard,
  );

  /** Walks ashore on `held` on the sea's `word` for it, at the voyage's tier; online its room is joined by its name. */
  const isleFoot = (held: IsleHeld, word: string | null) =>
    ashoreOn(
      footContext,
      held,
      { word, continent: continents[held.seen.continent]?.id ?? '', voyage: playing.helmMap },
      trips.enterSeaDungeon,
    );
  const { travel, behindVeil, retry, tell, wayOut } = startTravel({
    ...{ playing, hud, goFoot, goSea, putBack, intoDungeon, intoBreach, intoLandRun, ontoPatrol },
    ...{ ashore: () => ashore, zoneBack: () => forest.rejoin() },
    backAshore: async (held) => {
      await goInto(() => isleFoot(held, ashoreWord));
      ashore = held;
    },
    // Overlook's landmass, opened where the player was on another.
    hubLand: () => landOf(arrivalAt(world, FIRST_NODE)?.continent),
  });
  const placeHost = {
    ...{ foot: () => playing.foot, flow: () => playing.flow },
    setFlow: (flow: Flow) => void (playing.flow = flow),
  };
  const forest = new ForestGame({
    ...placeHost,
    ...{ module: roomModule, context: footContext, goInto, tell, now: roomNow, isles: islesView },
    ...{ land: () => playing.landmass, behindVeil, forestDungeon: trips.forestDungeon, forestDepth: boot.forestDepth },
  });
  /** The way played over the island crossing between patrol zones (`passages/wayBetween.ts`). */
  const wayBetween = new WayBetween({
    ...placeHost,
    setReady: (ready) => void ([playing.ready, playing.waited] = [ready, 0]),
    player: () => walker.player,
    face: (facing) => void (walker.player = { ...walker.player, yaw: facing, facing }),
    groundAt: footContext.groundAt,
    fallback: wayOut,
  });
  const arrived = playing.landmass.nodes.find((node) => node.id === start.node) ?? playing.landmass.nodes[0];
  if (!arrived) throw new Error(`${start.name} has no place to arrive at`);
  const { node: firstNode, facing: firstFacing } = askedArrival(arrived, location.search);
  /** Logs in: at Overlook behind the veil, or, `resuming` after the title, where the player left (`relog.ts`). */
  const arrive = (resuming = false) => {
    RoomConnection.loggingIn = true;
    const overlook = () => goFoot(firstNode, firstFacing ?? arrivalFacing(firstNode, playing.landmass.plan, null));
    // Into the social space logging back in: its room stands the player where they left it (`?relog=1`).
    const ashore = (node: NodeInfo, facing: number | null) =>
      goInto(() =>
        Foot.enter(footContext, node, facing ?? arrivalFacing(node, playing.landmass.plan, null), 'normal', 'relog'),
      );
    const flow = (next: Flow) => void ((playing.flow = next), next.mode === 'loading' && hud.veil(next.words));
    const heard = () => session().then(() => link?.place);
    behindVeil(playing.flow.mode === 'loading' ? playing.flow.words : '', () =>
      resuming
        ? resume({
            ...{ online: rooms !== null, heard, kept: placeKept, nodes: playing.landmass.nodes, aboard: goSea },
            ...{ ashore, overlook, flow },
          })
        : overlook(),
    );
  };
  // Where the player is, kept as they play, so a page playing alone comes back there (`relog.ts`).
  keepPlace(() => placeNow(playing, walker.player.body));
  if (playing.flow.mode === 'loading') arrive();

  const dead = () => playing.foot?.standing.kind === 'dead';
  installQaViews(window, location.search, !rooms, {
    node: () => playing.foot?.node ?? null,
    arrive: goFoot,
    sea: () => travel({ kind: 'return-to-ship' }, goSea),
    ...{ walker, dead, game: playing, sky: scene.sky },
  });
  const landAt = (id: string, zone?: number) => {
    const landing = playing.sea?.view.landingOf(id);
    const node = playing.landmass.nodes.find((each) => each.id === id);
    if (!landing || !node || !playing.sea) return;
    const from = playing.sea.position;
    travel({ kind: 'land', node: id, name: landing.name }, () =>
      goFoot({ ...node, landedAt: zone }, arrivalFacing(node, playing.landmass.plan, from)),
    );
  };

  /** Whether the player may be taken elsewhere: on foot or on deck with nothing else under way, never under the map,
   *  on the way to the helm, walking the deck, travelling by the held map, landing, or while another landmass opens. */
  const free = () =>
    (playing.flow.mode === 'foot' || playing.flow.mode === 'sea') &&
    !playing.helmMap.busy &&
    !playing.sea?.busy &&
    !charting.busy;

  /** Joins a company member where they play, on any landmass, at their seas, the ship staying; online, a member at
   *  sea aboard their ship (`companyJoin.ts`). */
  const joinAt = companyJoin({
    ...{ landmass: () => playing.landmass, world, open: landOf, put: putBack, travel },
    ...{ intoDungeon: trips.join, intoRegion: trips.joinRegion },
    now: () => {
      const { flow, sea, foot } = playing;
      return {
        free: free(),
        fighting: flow.mode === 'sea' && !!sea?.fight,
        fallen: flow.mode === 'foot' && !!foot?.fallen,
      };
    },
    goFoot: (node, seas, guild) => goFoot(node, arrivalFacing(node, playing.landmass.plan, null), seas, guild),
    board: rooms ? (name) => ((aboard = name), travel({ kind: 'aboard', name }, goSea)) : undefined,
  });

  /** The leave held through: on a walk of the story, on along its way; else back to the ship on the room's yes (over
   *  the island's tiles where it waits off one), none once the player is on foot elsewhere, or told why not. */
  const leave = () => {
    const from = playing.foot;
    const walkTo = (node: NodeInfo, zone?: number) =>
      travel({ kind: 'enter', node: node.id, name: node.name }, () => goFoot({ ...node, landedAt: zone }, 0));
    if (leaveOnWalk(from?.node ?? null, from?.gear?.gear?.story, playing.landmass.nodes, walkTo)) return;
    returnToShip(from, () => void (playing.foot === from && travel({ kind: 'return-to-ship' }, backAboard)), tell);
  };

  /** Moves the flow on for something that needs no veil. */
  const change = (happening: Happening) => void (playing.flow = next(playing.flow, happening));

  /** The sea's clicks and the landings asked after: a landing on the open landmass flies the view up over the island
   *  to choose where, only while the player is free (never while another landmass opens). */
  const landings = new SeaLandings({
    ...{ sea: () => playing.sea, landmass: () => playing.landmass, isles, free },
    land: () =>
      playing.flow.mode === 'sea' && free() && !!playing.sea?.goAshore() && (change({ kind: 'view-landings' }), true),
  });

  /** The player walks ashore on an island, the veil saying why: anchored off it, or washed up on its beach. The sea
   *  is left once the island's room opens; if it does not, they stay aboard, told so, and join the sea room again. */
  const goIsle = (held: IsleHeld, words: string) => {
    travel({ kind: 'isle', node: held.seen.id.toString(), words }, async () => {
      const word = (await playing.sea?.sighted?.isleWord(held.seen.id)) ?? null;
      let foot: Foot;
      try {
        foot = await isleFoot(held, word);
      } catch (error) {
        // Still aboard, at sea: the veil lifts on the ship, as no load is under way.
        playing.flow = { mode: 'sea' };
        hud.veil(null);
        tell(`Could not go ashore: ${error instanceof Error ? error.message : String(error)}.`);
        if (rooms) await enterSea().catch(() => undefined); // the island's room may have taken the character
        return;
      }
      leaveHere();
      playing.foot?.leave();
      playing.sea?.leaveRoom();
      [ashore, ashoreWord] = [held, word];
      playing.foot = foot;
      scene.sky.shelterUnder(foot.boxes);
    });
  };

  /** Each frame at sea: the islands the room tells of kept and built, and a landing walked ashore once the ship anchors
   *  or a beaten player washed up on a found island's beach. */
  const isleFrame = () => {
    // Off the island's beach, at sea or in a node, the island is the sea's again; under the veil ashore it is kept.
    if (playing.flow.mode === 'sea' || (playing.foot && !playing.foot.node.id.startsWith('isle-'))) ashore = null;
    // A forest's block stands alone: the sea's islands, as the sea last told of them, are not drawn round it.
    const hollow = forest.isles();
    const shown = hollow.length > 0 ? hollow : isles.shown(ashore);
    showIsles(shown, playing.foot?.skills.act);
    const sea = playing.sea;
    landings.frame(playing.flow.mode === 'sea');
    if (!sea || playing.flow.mode !== 'sea') return;
    if (sea.sighted?.letOff) return getOff('They left the sea.');
    if (aboard !== null && sea.roomLost) return getOff('Their ship could not be boarded.');
    // An island new in sight bends the voyage ahead round it.
    if (isles.update(sea.sighted?.islands ?? [])) sea.bendRound();
    // Marked only while the map is up, the only time they are drawn.
    const found = playing.helmMap.shown ? isles.all().flatMap(({ seen }) => (seen.found ? [seen] : [])) : null;
    if (found) playing.helmMap.held?.setIsles(isleMarksOf(found, sea.sighted?.chartMarks ?? []));
    // Ashore only once nothing else is under way: the map put away, the deck left, the fight's view panned home.
    if (!free() || sea.fight) return;
    const washed = playing.seaWord?.washedIsle ?? null;
    if (washed !== null) {
      // Washed up on a found island: ashore once the page has built it, or never if the room no longer tells of it.
      const held = isles.byId(washed);
      const told = isles.all().some((each) => each.seen.id === washed);
      if (held || !told) playing.seaWord?.takeWashedIsle();
      if (held) {
        landings.letGo();
        goIsle(held, ashoreWords(held, true));
      }
      return;
    }
    const anchored = landings.anchored();
    if (anchored) goIsle(anchored, ashoreWords(anchored));
  };

  /** A destination set on the map: the ship sails for it or travels there, a travel asking the sea room as it fades. */
  const sailFor = (sail: Point2, travel: MapWater | null) => {
    const sea = playing.sea;
    if (sea) sailOrTravel(sea, sail, travel, () => !charting.waiting(sea.position, playing.landmass.id));
  };

  const helm = { mark: (id: string) => landings.click({ kind: 'mark', id }), groundAt };
  const { openMap, manage, leaveHelm, takeHelm, stopOrResume, choose } = helmControls(playing, input, helm);

  const respawn = () => (playing.foot ?? playing.sea?.boarding.foot)?.respawn();

  hud.onMark(choose);
  hud.onRespawn(respawn);
  hud.onManage(manage);
  hud.onTakeHelm(takeHelm);
  const sailed = sailedShip(() => fed()?.gear, hulls);
  const hurtsKept = () => playing.seaWord?.keptOf(playing.sea?.sighted ?? null) ?? null;
  const shipNow = () => sailed.papers(playing.flow.mode === 'sea' ? playing.sea : null, hurtsKept());
  /** Going through the gate the player stands in to the node it leads to. */
  const goThrough = () => {
    const [way, here] = [playing.through, playing.foot?.node];
    // A gate shut on a locked node takes no one; an open one keeps the seas, as rooms judge where players come from.
    if (!way?.happening || playing.flow.mode !== 'foot' || !here) return;
    const join = () => goFoot(way.node, way.facing, playing.foot?.seas);
    if (!wayBetween.cross(way.happening, here.centre, way.node.centre, join)) travel(way.happening, join);
  };
  hud.onPassage(goThrough);
  rejoinOnGuild(
    () => (free() ? playing.foot : null),
    ({ node, seas }) => {
      const facing = arrivalFacing(node, playing.landmass.plan, null);
      travel({ kind: 'pass', node: node.id, name: node.name, into: true }, () => goFoot(node, facing, seas));
    },
  );
  // The story keeps gear only on the wreck, where it teaches the menu; elsewhere in it the menu rests.
  const storyMode = () => playing.flow.mode === 'story';
  const gearHere = () =>
    playing.flow.mode === 'foot' ? (playing.foot?.gear ?? null) : storyMode() ? (story?.gear ?? null) : null;
  const fed = () => sailed.heard(playing.flow.mode === 'sea' ? (playing.sea?.gear ?? null) : gearHere());
  /** Off a company member's ship, back where the player would be: aboard their own, or, keeping none, Overlook. */
  const getOff = (why: string) => {
    aboard = null;
    if (sailed.shipless()) return shutOut(why);
    tell(why);
    playing.sea?.leaveRoom();
    void enterSea().catch(() => playing.sea?.sailAlone(playing.sea.position));
  };
  /** A gate shut sends the player back to their ship; one who keeps none yet, to Overlook, where the Harbourmaster
   *  is. */
  const shutOut = (why: string) => {
    const home = sailed.shipless() ? playing.landmass.nodes.find((node) => node.id === FIRST_NODE) : undefined;
    if (!home || playing.foot?.node.id === FIRST_NODE) return travel({ kind: 'shut', why }, goSea);
    const ashore = { node: home.id, name: home.name };
    travel({ kind: 'shut', why, ashore }, () => goFoot(home, arrivalFacing(home, playing.landmass.plan, null)));
  };
  const fighting = () => footView.shown.fight;
  const resting = () => (storyMode() && !story?.gear) || Boolean(playing.sea?.travelling);
  const island = islandScreen({
    ...{ landmass: () => playing.landmass, sea: () => playing.sea, facts: screens.facts },
    named: (id) => world.nodes.find((node) => node.id === id)?.name ?? id,
    ...{ dungeonName: screens.dungeonName, zoneMap: zoneMapOf(store, () => playing.landmass, groundAt, land) },
    chosen: () => (playing.flow.mode === 'landing' ? playing.flow.chosen : null),
    choose: (node) => change({ kind: 'choose', node }),
    back: () => (playing.sea?.view.backToSea(), change({ kind: 'back' })),
    does: { land: landAt, dungeon: screens.seaCard, depths: screens.regionCard, playlist: screens.playlist },
  });
  stack.add(
    seaLayer({
      ...{ sea: () => playing.sea, mode: () => playing.flow.mode, landings, kept: hurtsKept },
      ship: () => ({ name: sailed.called(), hull: sailed.build()?.name ?? 'Sloop' }),
      act: { map: openMap, voyage: stopOrResume, manage, leave: leaveHelm },
      island: island.node,
    }),
  );
  stack.add(rankLayer(rankParts({ playing, hud, story: story ?? null, aboard: () => aboard, module: roomModule })));
  stack.add(startGearWindow(fighting, link, gearHere, shipNow, joinAt, resting, fed, screens, playing.lore, hulls));
  inspectAgainst({ roomModule }, () => fed()?.gear ?? null); // at sea the sea's word on the player's own pieces
  const placeLayer = (layer: Parameters<typeof forest.layer>[0]) => wayBetween.overlay(layer) || forest.layer(layer);
  // A hub town's Pathway Gate asks after a mission waiting as the player walks out through it.
  const feet = () => [walker.player.body.x, walker.player.body.y] as const;
  const rest = (resting: boolean) => (setGearScreenOpen(resting), resting && document.exitPointerLock());
  const gate = new PathwayGate({ foot: () => playing.foot, at: feet, enter: trips.enter, rest });
  gate.listen();
  for (const layer of [gate.layer, screens.layer, placeLayer, obtainedLayer()]) stack.add(layer); // gate, card, way
  addEventListener('keyup', (event) => void (playing.flow.mode === 'story' && story?.key(keyUpNameOf(event), false)));
  listenForControls({
    ...{ playing, input, ui, hud, story, retry, change, respawn, landings, stopOrResume, openMap },
    ...{ manage, leaveHelm, takeHelm, goThrough, landAt: island.act, islandBack: island.back },
  });
  listenForLook(canvas, input, ui, playing, story);
  seaPointer(canvas, input, {
    // On a struck ship's deck the pointer and the wheel are the fight's on foot.
    atSea: () => playing.flow.mode === 'sea' && !playing.sea?.boarding.onDeck,
    overInterface: () => ui.takesPointer || dialogueWaits(),
    sea: () => playing.sea,
    map: () => playing.helmMap.held,
    clicked: (pick) => landings.click(pick),
  });
  const ambience = new Ambience(world);
  if (story) {
    const game = { gpu, canvas, stack, hud, scene, figures: figureView, footView, forge, firstPerson, land };
    const more = { movement, walker, input, roomModule, marks: new MarkView(gpu), link, sloop, music };
    const lands = { home: { landmass, drawers: playing.drawers }, closeSource, ambience, nodes: world.nodes };
    story.begin({ ...game, ...more, ...lands }, () => {
      playing.flow = arriving(FIRST_NODE, 'Overlook');
      arrive();
    });
  }
  startFrames(
    {
      ...{ gpu, canvas, hud, input, scene, walker, firstPerson, footView, shipModels, figureView, traffic },
      ...{ ui, stack, drain, crews: shipPeopleOf(roomModule, forge) },
      ...{ shown, charting, seaWeather: weather, seaView: boot.seaView, waterline: sailed.waterline },
      ...{ builtShip: sailed.build, closeSource, waterHere, leave, travel, goFoot, isleFrame, groundAt, story, arrive },
      ...{ isles: islesDrawer, eventProps: boot.eventProps, docked: () => landings.docked },
      ...{ world, music, ambience, dungeons, ways: wayBetween, forest, shipLights: boot.shipLights },
      heed: (here) => heed(here, shutOut, playing.flow.mode === 'foot'),
    },
    playing,
  );
}
