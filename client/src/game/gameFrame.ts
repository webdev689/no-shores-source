// The game's frames: each one steps and draws the mode the flow is in, on foot or at sea, with the friendly ships round
// the eye, the held map over the sea while it is up, and the veil lifted once a place has loaded. `game.ts` boots the
// pieces and keeps the travel; this draws what they hold, as `Playing` has it this frame.
import { liftIn } from '../combat/hover.ts';
import { placingStrip, propsHere } from './guild/decorPlacing.ts';
import type { CardAt } from '../player/cards.ts';
import { type InputFrame, handsFree, pressTakenBy } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { mapBand } from '../player/phoneLayout.ts';
import { continueDialogue, dialogueWaits, speaking } from '../speech/dialogue.ts';
import { DUNGEON_MAP } from './dungeonMap/dungeonMap.ts';
import { fingersOnMaps } from './mapFingers.ts';
import { dungeonHeardAt } from './audio/ambience/dungeonHeard.ts';
import { BossMoments, clearedFights } from './bossMoments.ts';
import { musiciansOf } from './audio/music/band.ts';
import { next, READY_WAIT_S } from './flow.ts';
import type { FrameParts } from './frameParts.ts';
import { FrameGuard } from '../frameGuard.ts';
import { FramePace, pacedFrames } from './framePace.ts';
import { PERF, perfOn, PerfMeter } from '../perfMeter.ts';
import { autoChosen, heardFrame } from './renderScale.ts';
import type { Foot } from './foot.ts';
import { type Fallen, ReviveNotices } from './footRevive.ts';
import { PatrolNews, patrolTracked } from './patrolTasks.ts';
import { contextOf, interfaceKeys, withoutTaken } from './gameKeys.ts';
import { gearScreenOpen } from './gearWindow.ts';
import { stripOf, withFollow, withMapAndChat } from './hints.ts';
import { runPlaceWords } from './breachWords.ts';
import { chestsCounted } from './finds.ts';
import { ofRun, releaseRunModules } from '../city/modules.ts';
import { FALLEN, refusedWords } from './toShip.ts';
import { binding } from './rebinding.ts';
import { leaveOffered } from './leaveHold.ts';
import { gearTakesKeys } from './gearScreen.ts';
import { creationOpen } from './prologue/creation.ts';
import { charactersOpen } from './characters/characterScreen.ts';
import { greyed, placeWords, type Standing } from './hudLaw.ts';
import { FIRST_NODE } from './nodes.ts';
import type { Drawer, Overlay } from './scene.ts';
import { hideSeaHud } from './seaHud.ts';
import type { SeaShip } from './seaShips.ts';
import { seaFramer } from './seaFrames.ts';
import { standingDrawers } from './standingDrawers.ts';
import { clearOfEye, heldHud } from './welcome/afterStory.ts';
import type { StoryHost } from './prologue/host.ts';
import { TOLD_MS } from './tripBack.ts';
import { gateWay } from './gates.ts';
import { mooredShips, shipsLying } from './moorings.ts';
import { HarbourShips } from './harbourShips.ts';
import { nodeCardsAt } from './nodeCards.ts';
import { keeperLit } from './overheadMarks.ts';
import { HULLS } from '../water/hullMask.ts';
import { chatInRun, chatOpen, holdOnPlayer, platedPlayers, socialUp } from './social/social.ts';
import { interfaceScale } from '../ui/interfaceSize.ts';
import { drawnWhole, frameDrawn, setBehindVeil, standIns } from '../standIns.ts';
import { aheadTaken, frameSeconds, lateSeconds } from './lateTicks.ts';
import { LOW_HEALTH } from '../combat/lowHealth.ts';
import { motionReduced } from '../plus/kit.ts';
import { startPhone } from './phoneNow.ts';

import type { Playing } from './playing.ts';

export type { Playing } from './playing.ts';

/** How long a phone's menu stands over the view before the world behind it is no longer drawn, seconds: its scrim
 *  dimmed in and its window come in whole (`windowMotion.ts`). */
const MENU_OVER_S = 0.45;

/** Starts the frames: one each animation frame, at most one waiting on the GPU while the next is drawn. */
export function startFrames(parts: FrameParts, playing: Playing): void {
  const { gpu, canvas, hud, input, scene, walker, firstPerson, footView, traffic } = parts;
  const { ui, stack, drain } = parts;
  // A phone's drawn controls over the HUD, and what a frame on foot offers them.
  const phone = startPhone(canvas, stack, input);
  const { offers } = phone;
  let [last, clock, late] = [performance.now(), 0, 0];
  /** How long a phone's menu has stood over the whole view, seconds: once it has come in, the world is not drawn. */
  let menuOverS = 0;
  const worldHidden = (): boolean => menuOverS >= MENU_OVER_S;
  /** Whether the view was in the player's eyes before the land's held map took it there; null while it has not. */
  let eyesBeforeMap: boolean | null = null;
  fingersOnMaps(
    canvas,
    () => playing.helmMap.held,
    () => playing.flow.mode === 'foot',
    (x, y) => ui.takes(x, y),
    stack,
  );

  /** The drawers that stand on the open landmass this frame (`standingDrawers`); none of its own in a passage's
   *  hollow, which stands alone. */
  const standing = (ships: readonly SeaShip[], figures: readonly CardAt[], fight?: { under: Drawer; over: Drawer }) => {
    const entrances = playing.foot && parts.dungeons.entrancesOf(playing.foot);
    const drawn = standingDrawers(
      {
        ...(parts.passages.inHollow() || parts.forest.isles().length > 0
          ? { city: null, layouts: null, nature: null }
          : playing.drawers),
        isles: parts.isles,
        shipModels: parts.shipModels,
        shipLights: parts.shipLights,
        figureView: parts.figureView,
        props: parts.eventProps,
        seaFight: playing.sea?.fight,
      },
      ships,
      figures,
      fight,
    );
    // A patrol's dungeon entrances stand with the land, before the fight's blood and the figures.
    return entrances ? [entrances, ...drawn] : drawn;
  };

  const showStanding = (shown: Standing, fallen: Fallen | null = null) => {
    hud.reach(shown, fallen);
    // Death's grey over the world is the one mark of it, the same for every death, from the moment the player dies:
    // standing again, or leaving the place, takes it off. A fall in a fight keeps the pointer, to look round while an
    // ally comes; Respawn's key works either way.
    const [dead, wasDead] = [greyed(shown) || fallen !== null, drain.dead];
    if (greyed(shown) && !wasDead) document.exitPointerLock();
    drain.toward(dead, motionReduced());
    // The fight's display falls away as the player dies.
    footView.fallAway(dead);
  };
  /** Out of a Breach's run by any way (to another place on foot, or to the ship), its modules are let go, drawn and
   *  read. */
  const outOfRun = () => {
    parts.eventProps.forget(ofRun);
    releaseRunModules();
  };
  /** What the mount key says with no horse worn in the Mount slot. */
  const NO_HORSE = 'No horse.';
  /** The words that tell why the player is not where they went, or that the mount key found no horse, while they
   *  stand: said by the frame the key was pressed in, ashore or at sea. */
  const toldNow = () => {
    if (walker.takeNoHorse()) playing.told = { words: NO_HORSE, until: performance.now() + TOLD_MS };
    return playing.told && performance.now() < playing.told.until ? [playing.told.words] : [];
  };
  /** An ally down, a revive given or taken, a checkpoint reached: told over the middle of the view on foot. */
  const reviveNotices = new ReviveNotices();
  const bossMoments = new BossMoments();
  const patrolNews = new PatrolNews();
  const harbour = new HarbourShips();

  const footFrame = (here: Foot, controls: InputFrame, seconds: number, size: { width: number; height: number }) => {
    if (parts.heed(here)) return true;
    const { flow, helmMap } = playing;
    const paused = flow.mode !== 'foot' || gearScreenOpen() || socialUp();
    // Others see three dots over a player in a menu; a slow frame's ticks are made up on foot (`lateTicks.ts`).
    [here.fight.menuOpen, here.fight.late] = [gearScreenOpen() || socialUp(), late];
    const aspect = size.width / Math.max(1, size.height);
    // The held map, a dungeon's as the land's, is raised from the player's eyes; lowered, the view goes back as it was.
    const looking = helmMap.looking || DUNGEON_MAP.open;
    if (looking !== (eyesBeforeMap !== null)) {
      const firstPerson = eyesBeforeMap ?? true;
      eyesBeforeMap = looking ? walker.player.view.firstPerson : null;
      walker.player = { ...walker.player, view: { ...walker.player.view, firstPerson } };
    }
    // While the stranger speaks her welcome no key moves or acts (Space moves her words on, `gameKeys`), and the view
    // is hers.
    const told = playing.after.holding;
    const turned = playing.after.takeTurn();
    // The figure kept still keeps its facing, so it is turned with the view.
    if (turned !== null) walker.player = { ...walker.player, yaw: turned, facing: turned };
    const heard = playing.after.heard(controls);
    // While she speaks the figures are drawn for the tour's eye (last frame's), not the player's own camera.
    const eye = playing.after.seen?.eye ?? null;
    parts.forest.frame(heard.held('use'));
    parts.passages.frame(heard.held('use'));
    const [walk, freeHands] = [parts.passages.ways.walk(), handsFree(heard, paused)];
    const own = here.frame(heard, seconds, clock, {
      paused,
      looking,
      hands: freeHands,
      aspect,
      eye,
      walk,
      riders: playing.quests.riders,
      roomHeld: parts.passages.ways.overIsland(),
    });
    // A mission's boss's moments: his waking said as the dig is first seen, a look at him across the pit, his calls;
    // asked only in a mission's run, or while its look still holds the view.
    if (here.dungeon?.layout.mission || here.landRun || bossMoments.looking)
      for (const scene of bossMoments.frame({
        layout: here.dungeon?.layout ?? null,
        land: here.landRun,
        run: here.dungeon?.room ?? here.landRun?.room ?? null,
        story: here.gear?.gear?.story,
        feet: [walker.player.body.x, walker.player.body.y, walker.player.body.z],
        foes: here.fight.foes.values(),
        fallen: here.held.cache?.open ?? false,
        saying: playing.quests.sayingNow,
        now: clock,
      }))
        playing.quests.moment(scene, bossMoments.turnOf(scene));
    const passed = parts.passages.ways.shot(playing.after.shot(own.shot, seconds));
    const shown = { ...own, shot: bossMoments.shot(passed, clock) };
    // A phone's next tap is aimed through the shot it sees.
    PHONE.shot = shown.shot;
    // A public event's beat is the music's moment, its props the drawer's, its steps the tracker's.
    if (shown.sting) parts.music.moment(shown.sting);
    const listener = [walker.player.body.x, walker.player.body.y] as const;
    const underground = !!here.dungeon || !!here.run || here.node.dwelling !== undefined;
    const band = { musicians: musiciansOf(here.folk), listener };
    // While Kerra's call holds the view the story's theme rises softly over the town, whose murmur draws back.
    const sung = playing.after.hearing();
    if (sung) parts.music.frame(sung, seconds);
    else parts.music.onFoot(parts.world, here.node, shown.fight, seconds, band, underground);
    // An outpost's plot, a home's or a cabin's room and pieces, and the story porter's crate are drawn as the events'
    // props are.
    const crate = playing.quests.carried(shown.shot.eye);
    const besides = crate.length > 0 ? [...(shown.props ?? []), ...crate] : shown.props;
    parts.eventProps.set(propsHere(here, besides, listener, walker.player.facing, walker.player.body.z));
    parts.eventProps.hang(here.outpost?.cloth() ?? null);
    if (!here.run) outOfRun();
    // A Breach's run is heard under the ground, as a dungeon is, but by its own spaces (`breachView.ts` tells them).
    const feet = walker.player.body;
    const digNow = {
      fighting: parts.music.fighting,
      fallen: here.held.cache?.open ?? false,
      trip: here.dungeon ?? undefined,
      cleared: clearedFights(here.gear?.gear?.story),
    };
    const dungeonHeard = here.dungeon && dungeonHeardAt(here.dungeon.layout, [feet.x, feet.y, feet.z], digNow);
    // Heard from the head in either view; from a tour's or a way's own eye while one holds the view.
    const ear = shown.shot === own.shot ? { eye: own.ear, yaw: own.shot.yaw } : shown.shot;
    parts.ambience.onFoot(
      here.node,
      playing.landmass,
      ear,
      playing.after.folkHeard(here.folk),
      underground,
      dungeonHeard,
    );
    const { body } = walker.player;
    // A passage's hollow or a forest's block stands alone, under its own climate's sky: none of the landmass's ground
    // is near it.
    const bare = parts.passages.hollowAir() ?? parts.forest.air();
    if (!here.mapless && !bare) {
      scene.keepClose([body.x, body.y], parts.closeSource, () => undefined);
      scene.keepMiddle([body.x, body.y], parts.closeSource);
    }
    // On a phone held upright the held map stands between the top's buttons and the thumb stick (`stageOf`).
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const viewport = { width, height, band: mapBand(width, height) };
    const mapDraw = helmMap.footFrame(seconds, {
      free: !paused && !here.fallen,
      viewport,
      dpr: canvas.width / Math.max(1, canvas.clientWidth),
      hands: walker.you.dress.outfit.armour.gauntlets ?? null,
      // A phone keeps its camera behind the player, so its map is raised without waiting for the player's eyes.
      eyes: walker.inFirstPerson || PHONE.on,
      at: [body.x, body.y],
      heading: walker.player.yaw,
      lit: (glyph) => keeperLit(here.gear?.gear ?? null, glyph, (counter) => playing.quests.wants(counter)),
      map: own.map,
      // In a dungeon the parchment is raised bare while its map is up, the dungeon inked on it.
      sheet: here.dungeon
        ? { up: DUNGEON_MAP.open, inside: (encoder, view, ink) => parts.dungeons.drawMap(encoder, view, ink) }
        : null,
    });
    // The held map, or the player's own hands in first person, over the finished picture; while she speaks the view
    // is the tour's, never through the player's eyes.
    const hands =
      playing.after.reel ??
      mapDraw ??
      (walker.inFirstPerson && !told && here.followable === null
        ? (encoder: GPUCommandEncoder, view: GPUTextureView, over: Overlay) => firstPerson.draw(encoder, view, over)
        : undefined);
    parts.isleFrame();
    const { quests } = playing;
    quests.hear(here.gear?.gear);
    playing.lore.hear(here.gear?.gear);
    // While the stranger or Kerra holds the view, the roads' scenes wait their turn; as Kerra walks in they are said.
    quests.frame(seconds, playing.after.past, paused || playing.after.roadsHeld, parts.music.fighting);
    const inRun = Boolean(here.dungeon?.layout?.mission);
    for (const scene of quests.takeSaid()) playing.after.afterScene(scene, inRun);
    // The roads' waypoint on the compass, step by step from where the player stands, and the ward a step defends
    // among the plates, as a companion's.
    const named = new Map(quests.roster.map((type) => [type.type, type.name]));
    const seen = [...here.fight.foes.values()].map((foe) => ({
      name: named.get(foe.type) ?? '',
      rank: foe.rank,
      at: [foe.view.x, foe.view.y] as const,
    }));
    const afoot = {
      on: 'land',
      node: here.node,
      at: [body.x, body.y],
      marked: null,
      foes: seen,
      inside: here.dungeon !== null,
      spent: here.gear?.gear?.scavenged ?? [],
      entrances: here.held.entrances.entrances.map((entrance) => [entrance.x, entrance.y] as const),
    } as const;
    const guided = quests.guide(afoot, { nodes: playing.zones, layouts: playing.landmass.layouts });
    // In a passage zone (read only standing in one) the compass points at what its deal asks, as its tracker shows; in
    // a forest's block, at its questline's marked body or cache there.
    const inZone = () =>
      [...here.fight.foes.values()].map((foe) => {
        const standing = foe.view.health > 0 && foe.view.action.kind !== 'dead';
        return { at: [foe.view.x, foe.view.y] as const, name: foe.name ?? '', standing };
      });
    const questAt = parts.passages.standsIn()
      ? parts.passages.waypoint(inZone())
      : (parts.forest.waypoint() ?? guided.at);
    const ward = quests.wardPlate(parts.groundAt);
    const foes = ward ? [...shown.fight.foes, ward] : shown.fight.foes;
    // A Breach's Rewritten are marked so on their plates.
    const marked = new Set(here.held.breach?.marked.map((each) => each.player));
    chatInRun(!!here.run);
    const plated = platedPlayers(here.otherPlayers, [body.x, body.y, body.z], (id) => liftIn(here.fight, id, clock));
    const players = plated.map((each) => (marked.has(each.id) ? { ...each, marked: true } : each));
    const questShown = { ...shown, fight: { ...shown.fight, foes, questAt, players } };
    const fought = footView.frame(here, questShown, seconds, { size, viewport, groundAt: here.groundAt });
    const under = (...args: Parameters<Drawer['drawInto']>) => (
      fought.under.drawInto(...args),
      parts.pieces.drawInto(...args)
    );
    const fight = { ...fought, under: { drawInto: under } };
    // Use held on another player opens their menu, where it does nothing else (a deed or a gate) and no menu or map is
    // up.
    const offered = !paused && !looking && !here.fallen && !hud.usePrompt.showing && !playing.through;
    holdOnPlayer(footView.playerPlates, offered, heard.held('use'), clock, {
      width: size.width / interfaceScale(devicePixelRatio),
    });
    // The fight's crosshair, plates and compass give way to the map while it is up.
    if (looking) footView.hideDisplay();
    const water = parts.waterHere();
    const fleet = traffic.onFoot(shown.shot.eye, water, seconds, clock, here.held.taken);
    // The story's last moment, on foot once the veil is gone: the stranger before the player, her welcome, and her
    // gift asked of this room.
    const met = playing.after.frame(shown.shot, viewport, seconds, clock, walker.you, flow.mode !== 'foot', {
      node: here.node,
      floor: here.floor,
      blocks: here.boxes,
      held: paused || looking,
      gear: here.gear?.gear ?? null,
      ask: (asked) => here.gear?.ask(asked),
      ground: (x, y) => scene.groundAt(x, y),
      centre: here.node.centre,
      quiet: !speaking() && !quests.busy && !parts.music.fighting,
      light: (lamps) => void (scene.lamps = lamps),
      skip: controls.held('continue'),
    });
    const carried = { left: walker.you.dress.outfit.left, feet: [body.x, body.y, body.z] as const };
    const ownShip = { docked: parts.docked(), lies: playing.sea?.passage.ship, hull: parts.builtShip()?.hull };
    // A dungeon, a Breach's run, a home and a cabin draw no sea, so no ship lies by them; a harbour's Tithe ships lie
    // off it as its layout moors them.
    const story = here.gear?.gear?.story;
    const tithe = harbour.lying(here.node, playing.landmass.layouts, story, seconds, clock, water);
    const lying = underground
      ? []
      : [...shipsLying(here.node, playing.landmass.plan, ownShip, here.held.ships), ...tithe];
    const moored = mooredShips(lying, clock, water);
    const more = {
      after: hands,
      hulls: [...moored.hulls, ...fleet.hulls].slice(0, HULLS),
      ...{ carried, bare, blocks: here.boxes },
      drain: drain.share,
      dark: shown.dark,
      // The edges grey with the low health vignette alone: none while the held map, the tour or a reel hides it.
      edge: looking || told || playing.after.reel ? 0 : LOW_HEALTH.grey,
    };
    const ships = [...moored.ships, ...fleet.ships];
    // Each material node as the forge draws it, standing while the room stands it for the player, or gathered.
    const nodes = nodeCardsAt(
      here.node.resources ?? [],
      here.gear?.gear ?? null,
      (x, y) => here.groundAt(x, y) ?? body.z,
    );
    const walking = quests.cards(shown.shot.eye, clock, parts.groundAt);
    const crews = parts.crews.cards(ships, shown.shot, viewport.height, seconds, clock);
    // While she speaks, none but her and the player stands within reach of the tour's eye.
    const near = [...shown.figures, ...nodes, ...walking, ...crews];
    const cards = [...(eye ? clearOfEye(near, eye, here.ownFigure) : near), ...met];
    const you = {
      // The map's arrow points the way the player looks, as the land's does.
      ...{ feet: [body.x, body.y, body.z] as const, facing: walker.player.yaw, name: '', seconds },
      sheet: helmMap.sheet,
    };
    // Under ground a node (a vein's) stands among the figures, lit by the torches as they are.
    const below = nodes.length > 0 ? { ...shown, figures: [...shown.figures, ...nodes] } : shown;
    // On a phone under the menu nothing of the world shows: its opaque scrim covers the margin (`screenNode`).
    if (worldHidden()) {
      // Not drawn.
    } else if (here.dungeon) parts.dungeons.draw(here, below, size, clock, fight, hands, more, carried, you);
    else if (underground) parts.dungeons.drawRun(shown, size, clock, fight, parts.eventProps, hands, more, carried);
    else scene.draw(shown.shot, size, clock, seconds, standing(ships, cards, fight), more);
    showStanding(shown.standing, here.fell);
    const run = here.run && runPlaceWords(here.run.plan, here.held.breach, here.run.tier);
    const chests = chestsCounted(here.gear?.gear);
    hud.place(
      here.node.name,
      run || placeWords(here.node, here.roomName, here.held.revives, here.held.darkness, chests),
    );
    // As E's other use, a gate takes no one while a menu or the held map is up, the player is down, in a dungeon or a
    // home's or a cabin's room.
    const gated = paused || looking || here.fallen || here.mapless;
    playing.through = gated ? null : gateWay(playing.landmass, here.node.id, [body.x, body.y]);
    hud.passageOffer(playing.through?.offer ?? null);
    // N raises a map on foot unless a menu is up, the player has fallen or is in a Breach's run, as `openMap` has it:
    // in a dungeon, the dungeon's; in a passage zone, the web's.
    const mapless = paused || here.fallen || (here.run !== null && !here.dungeon && !parts.passages.standsIn());
    // While the map is up its button stays, to lower it: a phone has no Escape.
    [offers.map, offers.looking] = [!mapless || looking, looking];
    const placing = placingStrip();
    // Fallen in a Breach, the camera follows the company: its key, naming whom, is shown while anyone may be followed.
    const strip = here.followable !== null ? withFollow(shown.hints, here.followable) : shown.hints;
    const zones = (here.node.landings?.length ?? 0) > 1;
    const keys = mapless ? strip : withMapAndChat(strip, !here.node.dwelling);
    hud.strip(looking ? stripOf(zones ? 'landZones' : 'landMap') : (placing ?? keys));
    // The leave held through takes the player to their ship: not under a window, the sheet, the held map or the chat,
    // nor while she speaks; fallen, it says why not.
    const refused = here.fallen ? refusedWords(FALLEN) : null;
    const leaving = leaveOffered({ paused, sheet: hud.controls.open, map: looking, chat: chatOpen(), speaking: told });
    offers.leave = leaving;
    if (hud.leaving.frame(controls.held('leave'), leaving, refused, seconds)) parts.leave();
    // The quest's mark gives way to the map, as the fight's display does.
    hud.marks(looking ? [] : quests.marks(shown.shot, viewport, [body.x, body.y], parts.groundAt));
    // The tracker is set once a frame, so a public event's steps stand in it unblinking, in the quest's place.
    hud.tasks.show(
      shown.quest ??
        parts.passages.tracker() ??
        parts.forest.tracker() ??
        patrolTracked(here.gear?.gear) ??
        quests.tracked,
    );
    hud.leaveWarning = parts.passages.leaveWarning();
    const nameOf = (id: number) => (here.fight.others.has(id) ? (here.otherPlayers.plateOf(id)?.name ?? '') : null);
    reviveNotices.hear(shown.fight.events, here.fight.player, nameOf, performance.now());
    const patrols = patrolNews.hear(here.gear?.gear);
    hud.toast(
      ...toldNow(),
      ...reviveNotices.lines(performance.now()),
      ...patrols,
      ...playing.lore.toasts,
      ...(shown.said ?? []),
    );
    heldHud(hud, footView, told);
    hideSeaHud(hud);
    hud.note(here.roomNote);
    // A dungeon's floor, a Breach's run and a home's or a cabin's room are all there before the veil lifts; a node
    // waits for the exact ground round the player and its city, built a few steps a frame, whole.
    // A hollow's own ground is warmed before its room is joined, and none of the landmass's near ground is round it.
    return here.mapless || ((bare || scene.closeReady(body.x, body.y)) && playing.drawers.ready());
  };

  const seaFrame = seaFramer(parts, playing, {
    ...{ clock: () => clock, toldNow, standing, showStanding, outOfRun },
    hidden: worldHidden,
  });

  /** A frame of the story; once it ends, the player arrives at Overlook's social space in their own dress, the stranger
   *  with them if they played it through. */
  const storyFrame = (
    host: StoryHost,
    controls: InputFrame,
    seconds: number,
    size: { width: number; height: number },
  ) => {
    host.padFrame({ pad: input.padAlone, touch: input.touchAlone }, seconds);
    const left = host.frame(controls, seconds, size);
    // The story's player rides no horse and is told nothing of one: a press there is dropped with nothing said.
    walker.takeNoHorse();
    if (!left) return;
    playing.after.storyEnded(left.epilogue);
    walker.you.dress = left.dress;
    playing.flow = next(playing.flow, { kind: 'story-ended', node: FIRST_NODE, name: 'Overlook' });
    // One who played the story through arrives at Overlook, where its welcome waits; one back from the title resumes.
    parts.arrive(left.epilogue === null);
  };

  /** A frame of the way between places, and whether it drew the place whole: the place on foot as the way walks into
   *  a mouth and from the way down, the island between; once played and the place come, the player arrives on foot. */
  const passingFrame = (controls: InputFrame, seconds: number, size: { width: number; height: number }) => {
    const { foot } = playing;
    // A room gone to that shuts sends the player to their ship, as it would on foot, before its body ever comes.
    if (foot && parts.heed(foot)) return false;
    const shot = parts.passages.ways.passing(seconds, playing.ready, drawnWhole());
    // Over the island the place gone to is drawn unseen once its room has stood the body, the HUD standing down; the
    // frame the way ends on draws the place too, so its handing over is never a frame of nothing.
    const drawn = !!foot && (shot === null || shot === 'place' || parts.passages.ways.landed());
    const settled = drawn && footFrame(foot, controls, seconds, size);
    if (shot && shot !== 'place') (scene.draw(shot, size, clock, seconds, []), heldHud(hud, footView, true));
    else if (!shot) playing.foot?.arrive(clock);
    return settled;
  };

  /** The GPU's work for the frame drawn last. */
  let inFlight = Promise.resolve();
  const guard = new FrameGuard();
  const pace = new FramePace();
  const meter = new PerfMeter(gpu.device, perfOn(location.search));
  PERF.current = meter;
  // A phone saving its battery skips the browser's frames between those it draws (`framePace.ts`).
  const frame = pacedFrames(pace, (now, next) => {
    meter.start(now, autoChosen());
    guard.run(() => step(now));
    const taken = meter.end();
    heardFrame(taken.intervalMs / pace.beats, taken.gpuMs, pace.beats > 1);
    // At most one frame waits on the GPU while the next is drawn, so a GPU that falls behind slows the frames.
    const previous = inFlight;
    inFlight = gpu.device.queue.onSubmittedWorkDone();
    const again = () => requestAnimationFrame(next);
    void previous.then(again, again);
  });
  const step = (now: number) => {
    phone.step();
    const elapsed = (now - last) / 1000;
    const seconds = frameSeconds(elapsed);
    late = lateSeconds(elapsed);
    last = now;
    clock += seconds + aheadTaken();
    drain.step(seconds);
    menuOverS = PHONE.on && gearScreenOpen() ? menuOverS + seconds : 0;
    const windowUp = gearTakesKeys() || creationOpen() || charactersOpen() || socialUp();
    // The open chat's field has the keys as a window's would, and the pad plays nothing of the game's under it.
    const covered = socialUp() || chatOpen();
    // The sheet takes the keys and the pad but while it waits for one to bind, as a window does; while a control waits
    // to be bound, from the sheet or Settings, the interface hears nothing that would press behind it.
    const bound = binding();
    const over = { window: windowUp, binding: bound, sheet: hud.controls.takesKeys };
    const keys = interfaceKeys(playing.flow.mode, over);
    const tookWheel = ui.hear(seconds, input.pointerFree && !bound, keys, input.owed);
    const top = hud.controls.open
      ? 'sheet'
      : gearTakesKeys()
        ? 'gear'
        : creationOpen()
          ? 'creation'
          : covered && 'menu';
    input.window(top || null);
    input.context = playing.flow.mode === 'story' && parts.story ? parts.story.context : contextOf(playing);
    phone.before();
    const read = withoutTaken(input.frame());
    hud.controls.frame(seconds, input.padButtons);
    // A line of the dialogue box that waits for a press takes Continue's: moved on, it is heard by no other control.
    // Its keys held still act in the story, where Space held skips a cutscene and no line waits while the player plays.
    const talking = !top && !bound && dialogueWaits();
    if (talking && read.pressed('continue')) continueDialogue();
    const heard = talking ? pressTakenBy(read, 'continue', playing.flow.mode !== 'story') : read;
    // The wheel turned over the interface scrolls it, not the camera.
    const controls = tookWheel ? { ...heard, wheel: 0 } : heard;
    const size = { width: canvas.width, height: canvas.height };
    const { flow, foot, sea, ready } = playing;
    const shown = flow.mode === 'loading' ? (ready ? flow.then : null) : flow;
    // A trip's veil, or the black of a travel by the held map, which waits on the new waters too.
    setBehindVeil(flow.mode === 'loading' || !!sea?.travelling?.fade.veil);
    let settled = true;
    playing.shipScale = 1;
    // A place's frame that throws leaves the rest of this one running, the interface and the veil's lift among it; it
    // is not settled, so the veil waits READY_WAIT_S at most.
    const placed = guard.run(() => {
      if (shown?.mode === 'story' && parts.story) storyFrame(parts.story, controls, seconds, size);
      else if (shown?.mode === 'foot' && foot) settled = footFrame(foot, controls, seconds, size);
      else if ((shown?.mode === 'sea' || shown?.mode === 'landing') && sea) seaFrame(sea, controls, seconds, size);
      else if (shown?.mode === 'passing') settled = passingFrame(controls, seconds, size);
    });
    settled &&= placed;
    const story = shown?.mode === 'story' && parts.story ? parts.story : null;
    const onFoot = shown?.mode === 'foot';
    const seen = { hud, walker, shot: PHONE.shot, groundAt: parts.groundAt, covered: top !== false };
    phone.show(
      {
        ...seen,
        speaking: dialogueWaits(),
        story: story && { playing: story.wantsPointer || story.context === 'fight' },
        arms: footView.phoneArms,
        follow: onFoot && (foot?.followable ?? null) !== null,
        using: onFoot ? (foot?.using ?? null) : null,
      },
      onFoot,
    );
    // Only on foot is there a place to leave: a hold under way goes with the place it was begun in.
    if (shown?.mode !== 'foot') hud.leaving.frame(false, false, null, seconds);
    parts.ambience.frame(seconds);
    ui.present(stack);
    // What stood in for the place this frame, asked every frame so none is carried into the next.
    const stoodIn = standIns();
    frameDrawn(!!shown && settled && stoodIn.length === 0);
    if (playing.flow.mode === 'loading' && playing.ready) {
      // Wall time, not the world's: a slow machine waits no longer for the place than a quick one.
      playing.waited += elapsed;
      const whole = drawnWhole();
      if (whole || playing.waited > READY_WAIT_S) {
        if (!whole)
          console.warn(`The veil lifted after ${READY_WAIT_S} s, ${stoodIn.join(', ') || 'the ground'} not ready.`);
        playing.flow = next(playing.flow, { kind: 'loaded' });
        hud.veil(null);
        // Why the player is not where they went stays its whole time once the veil has lifted.
        if (playing.told) playing.told = { ...playing.told, until: performance.now() + TOLD_MS };
        // The player arrives on foot as the veil lifts, so their arrival is seen.
        if (playing.flow.mode === 'foot') playing.foot?.arrive(clock);
      }
    }
  };
  requestAnimationFrame(frame);
}
