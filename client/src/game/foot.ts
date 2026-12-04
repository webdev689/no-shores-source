import { pushedIn } from '../combat/animaMoment.ts';
import { Arrivals } from '../combat/arrivals.ts';
import { AttackFeel, type DrawnFigure } from '../combat/attackFeel.ts';
import { litMarksSeen, marksHidden, marksSeen } from '../combat/marksOver.ts';
import { FightEffects, quietEdges } from '../combat/fightEffects.ts';
import { Fighting } from '../combat/fighting.ts';
import { FoeFigures } from '../combat/foeFigures.ts';
import { liftOf } from '../combat/hover.ts';
import { PlayerFight } from '../combat/playerFight.ts';
import type { Vector } from '../combat/swingArcs.ts';
import { figureMuzzle, screenFists, screenMuzzle } from '../combat/tracers.ts';
import { WorldSounds } from '../combat/worldSounds.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import { DROPPED, type GearState } from '../network/gearMessages.ts';
import type { RoomLink, Snapshot } from '../network/roomConnection.ts';
import type { CardAt } from '../player/cards.ts';
import { crosshairPoint, type GroundAt, shotBodies } from '../player/crosshair.ts';
import type { Placed } from '../player/figures.ts';
import { Glides } from '../player/glide.ts';
import { IDLE, type InputFrame } from '../player/input.ts';
import { cameraFollowed, headOf, playerCamera, shownBody, withBlocks } from '../player/player.ts';
import { AIM, handsZoom } from '../player/playerCamera.ts';
import type { PlacedLoop } from '../player/playerMoves.ts';
import { type OtherPlayers, ridersOf } from '../player/others.ts';
import type { BrokenCourse } from '../rules/brokenCourse.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { crosshairOf } from '../combat/reticle.ts';
import { type FighterView, fighterView } from '../rules/fighters.ts';
import type { Block, MovementRules } from '../rules/movementRules.ts';
import type { FoeType } from '../rules/roster.ts';
import { WORLD_CLOCK } from '../sky/worldClock.ts';
import { CAMERA_CLEARANCE_M, WALK_LENS, shotOfOrbit } from './camera.ts';
import { FallWatch } from './fallWatch.ts';
import { armsOf, type Use, gearInRoom, questRings, shownDrops, tellPrologue } from './footGear.ts';
import { footHold } from './gatherHold.ts';
import { isleGround } from './footAct.ts';
import type { IsleShown } from '../islands/islePlan.ts';
import { FootHorses } from './footHorses.ts';
import { FootFinds } from './finds.ts';
import { glassOver, markedHere } from './overheadMarks.ts';
import { seenCourse, standOnGrid } from './footGround.ts';
import { ACCOUNT_CHANGED, GUILD_CHANGED, type GearHere } from './gearScreen.ts';
import { keysShown, onFoot } from './hints.ts';
import { type Standing, standingOf } from './hudLaw.ts';
import { PlazaLife, countersOf, floorOver } from './plazaLife.ts';
import { PublicView } from './publicView.ts';
import { WalkView } from './widowsWalk.ts';
import { hearRoom, type InDungeon, roomNameAt, unheard } from './footTrips.ts';
import { type Fallen, fallenMarks, fallenOf } from './footRevive.ts';
import { useHere } from './footUse.ts';
import { movesOf } from './fishing/footFishing.ts';
import { FootSkills } from './footSkills.ts';
import { cameraFelt } from './dungeonCanvas.ts';
import { worldOutput } from './uiSounds.ts';
import type { UsePrompt } from './usePrompt.ts';
import { type Dressed, dressInGear, fightShown, figureWhere, figuresEye, otherCards } from './footFigures.ts';
import { ownCard, strikersOf } from './footFigures.ts';
import type { FootAsk, FootContext, FootFight, FootFrame, Heard, Held, Opened, Uses } from './footPlace.ts';
import { closedIfThrown, laidOf } from './footPlace.ts';
import { type OutpostHere, outpostAt } from './guild/outpostHere.ts';
import { type InBreach, bearing } from './breachView.ts';
import { FollowCamera, fallPlayed, followable, livingAmong } from '../player/followCamera.ts';
import { hearing, placingFolk, roomNote, rulesOf } from './footRoom.ts';
import { enterNode } from './footEntries.ts';
import { judgeReachBy, reaches } from './reach.ts';

export type { FootContext, FootFight, FootFrame, Uses } from './footPlace.ts';
import type { NodeInfo } from './worldData.ts';
import { mapMarksOf } from './mapMarks.ts';
import { LOW_HEALTH } from '../combat/lowHealth.ts';

/**
 * The player on foot in one node: standing on its real ground, among its city's walls, inside its section, fighting
 * whatever foes its room holds as the Test Ground fights. The node's room is the authority: alone, the room crate runs
 * in the rooms' worker on the same ground; online, the server's. It judges the edge and the fight, and the page
 * predicts the player by its own rules and takes its word; every other player and foe is shown where it last saw
 * them. Online, the room keeps the player's gear, which their figure wears; a mark stands over what E uses within
 * reach: a station's keeper, Shape or a dungeon's entrance. A social space's keepers and townsfolk walk it, a patrol's
 * guards and townsfolk its hamlets, farms and mills. In a patrol, E at an entrance's door goes into its dungeon; in a
 * dungeon, its floor is the ground, and E at its exit door goes out.
 */
export class Foot {
  readonly node: NodeInfo;
  boxes: readonly Block[] = [];
  private readonly seen: BrokenCourse;
  /** The dungeon the player plays in, or null on a node's land; the Breach's run, or null anywhere else. */
  readonly dungeon: InDungeon | null;
  readonly run: InBreach | null;
  /** In a Breach's gate zone, the run its room was joined for, which a way back to the zone joins it for again. */
  readonly launchedFor: string | null;
  /** The patrol's node file's text, which a room alone opens its dungeons from. */
  readonly text: string;
  /** The seas of the room the player joined, which a trip into or out of its dungeons keeps. */
  readonly seas: Difficulty;
  /** The ground's height under a world point as drawn: the land's, or a dungeon's floor under a height there. */
  readonly groundAt: GroundAt;
  /** The land's own ground, even from under it in a dungeon: what the works round a mission's mouth stand on. */
  readonly land: GroundAt;
  /** The floor a placed figure stands on: in a social space on a podium or a landing (`floorOver`). */
  readonly floor: (x: number, y: number) => number;
  /** The ground and the ceiling (none on a node's land) the camera keeps between: a dungeon's, the feet's storey's. */
  private readonly camera: { readonly ground: GroundAt; readonly roof: GroundAt | null };
  private readonly module: WebAssembly.Module;
  private readonly context: FootContext;
  private readonly link: RoomLink;
  readonly fight: Fighting;
  private readonly player: PlayerFight;
  private readonly steps: MovementRules;
  readonly otherPlayers: OtherPlayers;
  private readonly otherGlides = new Glides();
  private readonly folkLoops = new WeakMap<Placed, PlacedLoop>();
  readonly foes: FoeFigures;
  private readonly effects = new FightEffects();
  /** The attack feel as made: the blows' arcs, hit-stops, the camera's kick and the lunge. */
  private readonly feel: AttackFeel;
  private readonly drops = shownDrops(() => this.context);
  private readonly sounds = new WorldSounds(worldOutput);
  /** On a struck ship's deck in a sea fight (`deckFight.ts`), whose hull warns of harm, not low health's screen. */
  atSea = false;
  /** The player's fall in a social space, once the room says they fell: the held shot, the tumble, its sounds. */
  private readonly falling = new FallWatch();
  private readonly arrivals = new Arrivals();
  /** The player arrives as the veil lifts on the place: their figure builds and their view blinks open. */
  readonly arrive = (clock: number): void => this.arrivals.arriveHere(this.fight.player, clock);
  /** What the room last said of the player's gear and the place, and the gear the figure was last dressed in. */
  readonly held: Held;
  private readonly dressed: Dressed = { gear: null, loadout: 0 };
  /** The last word on the gear the room was told the prologue is done for. */
  private prologueTold: GearState | null = null;
  /** A social space's people or a patrol's folk, and what E does where the player stands, low in the view's middle. */
  private readonly plaza: PlazaLife | null;
  /** At an outpost site, its outpost as the accounts keep it. */
  readonly outpost: OutpostHere | null;
  readonly folk: Placed[];
  private readonly prompt: UsePrompt;
  using: Use | null = null;
  /** The player's own figure as last drawn; null while it is not. */
  ownFigure: CardAt | null = null;
  /** The zone's public events as the page plays them. */
  private readonly publicView: PublicView;
  private readonly walkView = new WalkView();
  /** Fallen in a Breach, whom the camera follows, and while anyone living may be followed, the name of the one it does
   *  (null while none may be). */
  private readonly follow = new FollowCamera();
  followable: string | null = null;
  /** The chests and containers the room stands for the player (`finds.ts`). */
  readonly finds = new FootFinds();
  /** A find opened while E is held, and the island landed on, whose nodes an act works. */
  readonly hold = footHold(() => ({ fight: this.fight, body: this.context.walker.player.body }));
  private isle: IsleShown | null = null;
  /** The room's tick a Chasm's platform is drawn at this frame: between the ticks the player's last input was stepped
   *  between, as far as the frame has come from its body before to its body now, so a rider is drawn on it. */
  get platformTick(): number {
    const [before, tick] = this.fight.platformTicks;
    return before + (tick - before) * this.context.walker.player.blend;
  }
  /** Everyone's horse standing or galloping, the player's own ridden by E (`footHorses.ts`). */
  private readonly horses = new FootHorses();
  /** What E does on a sea island where the player stands: a wreck scavenged, the dungeon's door. */
  private uses: Uses | null = null;
  /** The life skills: an act at a node, the rod at the water (`footSkills.ts`). */
  readonly skills: FootSkills;

  private constructor(
    context: FootContext,
    node: NodeInfo,
    opened: Opened,
    parts: { link: RoomLink; fight: Fighting; combat: CombatRules; roster: readonly FoeType[] },
    people: { otherPlayers: OtherPlayers; held: Held; folk: Placed[]; module: WebAssembly.Module },
  ) {
    this.context = context;
    this.node = node;
    [this.text, this.dungeon, this.seas] = [opened.text, opened.dungeon, opened.seas];
    this.seen = seenCourse(opened, node, (blocks) => (this.boxes = blocks));
    [this.run, this.launchedFor] = [opened.run ?? null, opened.launchedFor ?? null];
    this.module = people.module;
    people.held.entrances.namesFrom(people.module, node);
    const felt = opened.dungeon?.layout && cameraFelt(opened.dungeon.layout, () => context.walker.player.body.z);
    const land = opened.groundAt ?? context.groundAt;
    this.land = land;
    [this.groundAt, this.camera] = felt ? [felt.line, felt] : [land, { ground: land, roof: opened.roof ?? null }];
    this.link = parts.link;
    this.fight = parts.fight;
    this.player = new PlayerFight(parts.fight, parts.combat, context.walker);
    this.skills = new FootSkills(parts.fight, parts.combat);
    this.steps = parts.fight.steps(context.movement);
    [this.otherPlayers, this.held, this.folk] = [people.otherPlayers, people.held, people.folk];
    this.foes = new FoeFigures(parts.roster);
    this.feel = new AttackFeel(parts.combat, context.movement.tickSeconds);
    // E is offered only where this room would take it: on the player's level, nothing solid between (`reach.ts`).
    judgeReachBy(parts.combat);
    this.prompt = context.usePrompt;
    this.floor = floorOver(node.kind === 'social' ? opened.boxes : [], (x, y) => context.movement.standing(x, y).z);
    const placing = placingFolk(this.folk, (id) => context.forge.forget(id));
    this.plaza = opened.dungeon || opened.run ? null : new PlazaLife(node, placing, this.floor);
    this.outpost = outpostAt(node, opened, context, parts.combat, people.held);
    this.publicView = new PublicView(node.id, this.feel, {
      boxes: opened.boxes,
      courses: [context.movement, parts.combat],
      breach: { zone: node, run: this.run, context, module: people.module },
    });
    for (const changed of [ACCOUNT_CHANGED, GUILD_CHANGED]) addEventListener(changed, this.renamed);
  }

  /** A username taken while here, or a guild joined or left, reaches the room, so the player's plate shows it. */
  private readonly renamed = () => this.link.named?.();

  /** Lands the player in a node and joins its room (`enterNode`), a static so a test may stand in for it. */
  static enter(...args: Parameters<typeof enterNode>): Promise<Foot> {
    return enterNode(...args);
  }

  /** Joins the room `open` opens, handing it what the page hears of it, and stands the fight on it: each way onto foot
   *  ends here (`footEntries.ts` has the runs'). */
  static async start(
    context: FootContext,
    node: NodeInfo,
    rules: { combat: CombatRules; roster: readonly FoeType[] },
    open: (heard: Heard, session: string | null) => Promise<Opened>,
  ): Promise<Foot> {
    const { players, heard: hearer, received } = hearing(context.forge, context.movement, node);
    const held: Held = { gear: null, alone: null, ...unheard() };
    const online = context.rooms !== null;
    const asked = online ? [] : context.foesAsked;
    const heard = hearRoom(held, () => hearer.fight?.player ?? null, received, { online, asks: asked.length > 0 });
    const opened = await open(heard, await context.session());
    return closedIfThrown(opened.link, async () => {
      const fight = new Fighting(rules.combat, opened.link);
      hearer.fight = fight;
      if (!opened.dungeon) for (const foe of asked) fight.ask(foe);
      // Dresses and plates come with the snapshot after the welcome (`RoomConnection`): a late welcome undoes no newer.
      const people = { otherPlayers: players, held, folk: [], module: await context.roomModule };
      return new Foot(context, node, opened, { link: opened.link, fight, ...rules }, people);
    });
  }

  /** The player on a grid of heights with no ground of the land: boarding a struck ship, on `node` its deck in its own
   *  frame (`deckFloats`) at the spot its deck room stands a boarder, facing its bow; or landed on a sea island, its
   *  ground and its modules' boxes in the world's metres, facing inland, E using what lies near (`place`). The room
   *  is reached through the link `open` makes, which hands on each of its snapshots. */
  static async onDeck(
    context: FootContext,
    node: NodeInfo,
    grid: readonly number[],
    open: (received: (snapshot: Snapshot) => void) => RoomLink,
    place: {
      readonly boxes?: readonly Block[];
      readonly facing?: number;
      readonly uses?: Uses;
      readonly gear?: { gear: GearState | null };
      readonly isle?: IsleShown;
    } = {},
  ): Promise<Foot> {
    const rules = await rulesOf(context);
    const boxes = place.boxes ?? [];
    standOnGrid(context, rules.combat, node, grid, { boxes, facing: place.facing ?? 0 });
    const { players, heard, received } = hearing(context.forge, context.movement);
    // The place's own holder of the gear, which its room's word fills, is the one the figure is dressed from.
    const held: Held = Object.assign(place.gear ?? { gear: null }, { alone: null }, unheard());
    // Each snapshot is heard as a node's is, so a deck's fallen and their revives show as on land.
    const own = () => heard.fight?.player ?? null;
    const link = open(hearRoom(held, own, received, { online: context.rooms !== null, asks: false }).snapshot);
    const fight = new Fighting(rules.combat, link);
    heard.fight = fight;
    players.take(link);
    const opened: Opened = { link, boxes, text: '', dungeon: null, seas: 'normal' };
    const people = { otherPlayers: players, held, folk: [], module: await context.roomModule };
    const foot = new Foot(context, node, opened, { link, fight, ...rules }, people);
    [foot.uses, foot.isle] = [place.uses ?? null, place.isle ?? null];
    return foot;
  }

  /** The player's gear in their room, and the way to ask of it (`gearInRoom`). */
  get gear(): GearHere | null {
    const { forge, walker } = this.context;
    return gearInRoom(this.link, this.held.gear, (ask) => this.fight.askGear(ask), { forge, dress: walker.you.dress });
  }

  /** Whether the place has no land's map: a dungeon, a Breach's run over the dark, or a home's or a cabin's room. */
  get mapless(): boolean {
    return this.dungeon !== null || this.run !== null || this.node.dwelling !== undefined;
  }

  /** Whether the player has fallen and waits to respawn. */
  get fallen(): boolean {
    return this.standing.kind === 'dead' || this.fight.own?.action.kind === 'dead';
  }

  /** Shakes the player's view at least this hard (0 to 1), as the ground does under something come down near them. */
  tremor(trauma: number): void {
    this.feel.tremor(trauma);
  }

  /** Does what E does where the player stands, if anything is within reach: at a node, begins its act. */
  use(): void {
    // From the saddle E gets the rider down first: every use is done on foot.
    if (this.using && !this.using.idle) this.context.walker.getDown();
    const gather = this.using?.gather;
    if (gather) this.skills.act.begin(gather, this.held.gear ?? this.held.alone, isleGround(this.isle, this.floor));
    else this.using?.run();
    this.hold.begin(this.using?.hold, this.held.gear ?? this.held.alone);
  }

  /** The name of the dungeon's room the player stands in, or null in a corridor or on a node's land. */
  get roomName(): string | null {
    return this.dungeon && roomNameAt(this.dungeon.layout, this.context.walker.player.body);
  }

  /** Whether the room's socket closed and the page is joining it again. */
  get rejoining(): boolean {
    return this.link.rejoining;
  }

  /** Why the room's gate shut to the player, in its words; null while it is open, and always alone. */
  get shut(): string | null {
    return this.link.shut ?? null;
  }

  /** A line on the room the player plays in (`roomNote`). */
  get roomNote(): string {
    return roomNote(this.link);
  }

  /** One frame on foot: the player plays and fights (with nothing pressed while `paused`, nor while `looking` at the
   *  held map, though the world is heard as ever; the fight's buttons only while `hands`), the room's clock runs, the
   *  camera follows, and every figure, foe and mark is placed for an eye there. */
  frame(
    controls: InputFrame,
    seconds: number,
    clock: number,
    {
      paused,
      looking = false,
      hands,
      aspect,
      eye: cutscene = null,
      riders = [],
      walk = null,
      roomHeld = false,
    }: FootAsk,
  ): FootFrame {
    const still = paused || looking;
    const { walker, movement, forge } = this.context;
    const [groundAt, sea, { ground: cameraGround, roof }] = [this.groundAt, !this.dungeon, this.camera];
    const { fight, foes, effects } = this;
    const bearer = bearing(this.held.breach, fight.player);
    dressInGear(walker, forge, this.held.gear, this.dressed, bearer !== null);
    this.prologueTold = tellPrologue(this.held.gear, this.prologueTold, this.gear);
    this.plaza?.frame(WORLD_CLOCK.seconds(), this.gear?.gear ?? null);
    // A shot meets another player a Tempest holds aloft where their figure hangs.
    const bodies = [
      ...[...foes.placed.values()].map((placed) => [placed.x, placed.y, placed.z] as const),
      ...[...this.otherPlayers.placed].map(
        ([id, placed]) => [placed.x, placed.y, placed.z + liftOf(fight, id)] as const,
      ),
    ];
    const { feel } = this;
    // The tumble starts the way the figure was last drawn facing (the aim, while aiming).
    walker.fall = this.falling.figure(fight.standing, walker.player.body, walker.you.facing);
    this.seen.setBroken(this.held.broken);
    const blocks = withBlocks(this.boxes, this.outpost?.walls, this.context.cameraBlocks);
    // Fallen in a Breach, the camera follows a living member of the company (followCamera.ts) after the player's fall.
    const breach = { run: this.run !== null, seen: this.held.breach, player: fight.player };
    const company = followable(livingAmong(fight.others, this.otherPlayers.placed), breach);
    const down = this.fallen && fallPlayed(this.standing, fight.own?.action) && company !== null;
    this.follow.frame(down, company ?? [], controls.pressed('follow'));
    const followed = this.follow.following;
    const named = followed === null ? '' : (this.otherPlayers.plateOf(followed)?.name ?? '');
    this.followable = down && (company?.length ?? 0) > 0 ? named : null;
    const aimed = () => playerCamera(this.follow.viewed(walker.player), movement, blocks, AIM, cameraGround, roof);
    const camera = () => pushedIn(aimed(), effects.anima.push);
    const moved = walk ?? (still ? IDLE : { ...controls, locked: true });
    const shown = this.player.frame(moved, this.steps, seconds, clock, {
      running: !roomHeld,
      hands: hands && !still && !this.skills.working,
      working: this.skills.working,
      markOf: () => crosshairPoint(camera(), aspect, this.boxes, shotBodies(foes.placed, fight.foes), groundAt),
      zoomOf: () => handsZoom(camera(), walker.player.view),
      handsSeconds: feel.shownSeconds(fight.player, seconds),
      bearer,
    });
    walker.player = cameraFollowed(walker.player, movement, this.boxes, cameraGround, seconds);
    effects.ownLook = walker.glowing[0];
    const events = effects.events(fight, seconds, (id, look) => foes.dissolveFoe(id, look, clock));
    this.arrivals.told(events, clock);
    const publicEvents = fight.takePublicEvents();
    const ownWeapon = effects.flashes.ownOf(fight.own);
    walker.fought(ownWeapon.surge, ownWeapon.contact);
    feel.frame(events, fight.own, fight.player, seconds, new Set(fight.others.keys()), effects.foreseen);
    const firstPerson = walker.inFirstPerson;
    // The crosshair shows while a ranged weapon aims, and whenever the Ranged loadout is drawn in first person (a bow's
    // draw rings it); while it shows, the kick moves the view but never turns it, so it stays where shots land.
    const sights = shown.aiming || shown.animaSights || (shown.rangedDrawn && firstPerson);
    const kicked = pushedIn(feel.camera(aimed(), fight.player, fight.own, firstPerson, sights), effects.anima.push);
    const { x: fallX, y: fallY, z: fallZ } = walker.player.body;
    const orbit = shotOfOrbit(kicked, WALK_LENS, cameraGround, CAMERA_CLEARANCE_M);
    const shot = this.follow.following === null ? this.falling.shot(orbit, [fallX, fallY, fallZ], seconds) : orbit;
    const ear = headOf(this.follow.viewed(walker.player), movement);
    const eye = figuresEye(cutscene, shot.eye, firstPerson);
    const acting = { now: clock, seconds, controls, gear: this.held.gear ?? this.held.alone, shot, head: ear };
    const free = hands && !still && !this.fallen && !walker.player.mounted;
    const ground = isleGround(this.isle, this.floor);
    const worked = { ...acting, feet: [fallX, fallY, fallZ] as const, health: fight.own?.health ?? 0, able: free };
    this.skills.work(worked, ground, walker, movesOf(forge, walker.shownDress));
    const { x: eyeX, y: eyeY, nearest } = eye;
    const frameTicks = seconds / movement.tickSeconds;
    // Each figure drawn off where it stands by the attack feel, and kept as drawn, which its blow's arc follows.
    const shift = (id: number, view: FighterView | null): Vector => feel.shift(id, view, shot.yaw);
    const right = [Math.cos(shot.yaw), Math.sin(shot.yaw)] as const;
    const smear = (id: number) => feel.smearOf(id, right);
    const drawnAt = new Map<number, DrawnFigure>();
    const otherViews = new Map<number, FighterView>();
    for (const [number, seen] of fight.others) if (seen.fighter) otherViews.set(number, fighterView(seen.fighter));
    const figures: CardAt[] = [];
    const body = shownBody(walker.player);
    const arrival = this.arrivals.ownShareOf(fight.player, clock);
    this.ownFigure = ownCard(walker, fight, effects.flashes, arrival, eye, { shift, smear, drawnAt });
    if (this.ownFigure) figures.push(this.ownFigure);
    const { tickSeconds } = movement;
    const { otherPlayers, otherGlides, folk, folkLoops, arrivals } = this;
    const people = { forge, fight, effects, otherPlayers, otherGlides, folk, folkLoops, tickSeconds, arrivals };
    figures.push(...otherCards(people, [eyeX, eyeY], clock, frameTicks, { shift, drawnAt, otherViews, nearest }));
    const foeFeel = { held: (id: number, view: FighterView) => feel.held(id, view), shift, drawn: drawnAt, smear };
    figures.push(...foes.cards(fight, forge, eye, clock, frameTicks, tickSeconds, effects.flashes, foeFeel));
    // The player's own shots leave the weapon as drawn: the first person's muzzle, or the figure's along its shot.
    const [muzzle, gearNow, floor, doors] = [walker.muzzle, this.gear?.gear ?? null, this.floor, this.held.entrances];
    const { trips, speak } = this.context;
    // The finds and drops stand alone too, as a public event's chests do: the room's word on the gear, online or alone.
    const gearHeard = this.held.gear ?? this.held.alone;
    this.skills.fishing.heard(this.held.lines, fight.player, clock);
    const found = this.finds.frame(gearHeard, clock, !!this.dungeon, paused);
    const shownAt = { forge, eye: shot.eye, clock, seconds, quiet: paused, holding: controls.held('use') };
    const horse = this.horses.frame(walker, fight, this.held.horses, this.otherPlayers, shownAt);
    figures.push(...horse.cards);
    const uses = this.outpost?.uses ?? this.uses ?? this.context.passageUses?.() ?? null;
    const marked = markedHere(gearNow, countersOf(this.node), floor, trips.props(), speak, doors.entrances);
    const glass = [
      ...glassOver(gearNow, floor, this.dungeon, this.held.cache?.open, this.held.hollow),
      ...this.publicView.glass(),
    ];
    marked.push(...found.marks, ...fallenMarks(fight.others), ...glass, ...(uses?.marks?.(floor) ?? []));
    marked.push(...horse.marks);
    const lit = litMarksSeen(marked, shot.eye, clock);
    const hidden = marksHidden(marked, shot.eye, clock);
    const laid = (gearHeard?.drops ?? []).filter((drop) => drop.kind !== DROPPED.chest);
    const dropped = this.drops.frame(laid, clock, shot.eye, [
      ...questRings(gearNow, floor, clock),
      ...marksSeen(marked, shot.eye, clock),
      ...foes.overheads(shot.eye, clock),
    ]);
    // A public event's chest is drawn as a prop of its own, online or alone.
    const chests = (this.held.gear ?? this.held.alone)?.drops.filter((drop) => drop.kind === DROPPED.chest) ?? [];
    const ownView = fight.own;
    const where = figureWhere(fight, foes.placed, this.otherPlayers.placed);
    const [feet, others] = [[body.x, body.y, body.z] as const, this.otherPlayers.placed];
    const seen = { player: fight.player, shot, firstPerson, feet, yaw: walker.player.facing, where, others };
    const zone = this.publicView.frame(fight.public, publicEvents, chests, seen, clock, dropped.marks, floor, {
      quiet: paused,
      held: fight.publicHeld,
      encounter: { layout: this.dungeon?.layout, seen: this.held.encounter },
      breach: { seen: this.held.breach, fight, others: this.otherPlayers },
      arrivals: fight,
      ring: fight.bossRing,
    });
    // Widow's Walk's lamp, door and fires, and its banner near the light (`widowsWalk.ts`).
    const shownPublic = this.walkView.over(zone, fight.public?.marks ?? [], feet, floor);
    const [{ facing, mounted }, boosting] = [walker.player, body.boosting ?? 0];
    // In the first person the own line is tied where the hand draws the rod's tip (`FootSkills.marks`).
    const handsView = firstPerson && !cutscene ? { orbit: kicked, aspect } : null;
    const marks = effects.marks(fight, seconds, {
      eye: shot.eye,
      blocks: this.boxes,
      bodies,
      muzzleOf: () => (muzzle ? screenMuzzle(kicked, aspect, muzzle) : figureMuzzle(feet, walker.you.facing)),
      origin: shot.eye,
      groundAt,
      sea,
      drawn: { foes: foes.placed, others, figures: drawnAt, right, points: (body) => forge.points.ofBody(body) },
      clock,
      more: [...dropped.marks, ...this.skills.marks(shot.eye, clock, groundAt, handsView)],
      riders: [{ id: fight.player, feet, facing, mounted, boosting }, ...ridersOf(others, fight.others)],
      ownHands: screenFists(kicked, aspect, walker.fists),
      firstPerson: firstPerson && !cutscene,
    });
    const told = (this.standing.kind === 'dead' && this.standing.told) || this.fell !== null;
    const nameOf = (id: number) => foes.marked(fight).find((foe) => foe.id === id)?.name;
    const ownHurt = { player: fight.player, own: fight.own, nameOf, events, told, quiet: paused, feet, seconds };
    const hurt = LOW_HEALTH.frame({ ...ownHurt, atSea: this.atSea });
    this.sounds.frame({
      seconds,
      quiet: paused,
      fight,
      events,
      foreseen: effects.foreseen,
      shots: effects.shotsHeard,
      eye: ear,
      yaw: shot.yaw,
      walker: walker.heard(effects.ownLook, shown.pulled),
      others: this.otherPlayers.placed,
      foes: foes.placed,
      ground: { blocks: this.boxes, groundAt, sea },
      landed: dropped.landed,
      boxesTaken: gearHeard?.boxesTaken ?? null,
      heard: [...shownPublic.sounds, ...found.sounds, ...hurt, ...this.skills.act.drawn.heard],
      riders,
      laid: laidOf(this.context.laidIn?.() ?? null),
    });
    const playerFall = { id: fight.player, feet, tumbling: !!walker.fall?.tumbling };
    const heard = { ...playerFall, lying: walker.fall?.tumbling === false };
    this.falling.hear(heard, fight.others, this.otherPlayers.placed, { seconds, eye: ear, quiet: paused });
    // Every blow being struck, its arc following its striker's figure as drawn; none through the eyes.
    const yours = { dress: walker.shownDress, looks: walker.glowing };
    const strikers = strikersOf(fight, yours, foes, otherViews, this.otherPlayers.placed);
    // The arcs are measured from the eye, as the marks are, so they keep their centimetres far out in the world.
    const swings = feel.arcsMesh(clock, strikers, drawnAt, shot.eye, firstPerson, shot.eye);
    effects.showEdges();
    // E does nothing while a menu or the held map is up, or the player lies dead, past the edge or felled by a foe.
    const able = !still && !this.fallen;
    const gear = this.gear;
    const { outpost, node, publicView, context, dungeon, module } = this;
    const place = { node, held: this.held, dungeon, module, outpost, uses, publicView, nameOf: this.nameOf, context };
    const now = { able, body: walker.player.body, feet, facing, controls, fight, clock, gear, gearHeard, chests };
    const chosen = useHere({ ...place, horse: this.horses.use }, now);
    // Only a sea island's visit hands this foot its uses, whose ground the page holds as a deck's (`fishing_sea`).
    const angler = { feet, able, mounted, menu: fight.menuOpen, island: this.uses !== null, gear: gearHeard };
    const social = node.kind === 'social' || node.dwelling !== undefined;
    const moves = movesOf(forge, walker.shownDress);
    this.using = this.skills.offer({ ...angler, social }, controls.held('use'), chosen.using, walker, moves);
    // Use let go, as bound (a key, the pad's button, or the page's focus lost): a gather under way is let go of.
    if (!controls.held('use')) this.hold.release();
    const gathered = this.using?.held ?? this.hold.share(clock, able && !mounted, gearHeard);
    this.prompt.showUse(this.using, chosen.revive ?? gathered);
    const held = gear?.gear;
    // The room leaves an Ammo box lying while the ammunition is full, whether a Ranged weapon is worn or not.
    const full = (held?.ammoShare ?? 1) >= 1;
    const fought: FootFight = {
      ...fightShown(fight, foes, where, events, this.boxes, firstPerson),
      rider: walker.player.mounted ? walker.player.body : null,
      // The shots left stand beside the crosshair, wherever it shows; the Lodestone's bearer holds no weapon.
      ammo: sights && !bearer && !shown.animaSights ? (ownView?.ammo ?? null) : null,
      ammoMost: held?.ammoMost ?? null,
      ammoFull:
        !!ownView &&
        this.drops.ammoFull(held?.drops ?? [], [ownView.x, ownView.y, ownView.z], full, (rest) =>
          reaches([ownView.x, ownView.y, ownView.z], rest),
        ),
      asksToRespawn: true, // every room on foot waits for the ask, its own death screen telling of it
      crosshair: bearer ? null : crosshairOf(shown.reticle, sights, ownView, fight.reach, fight),
      arms: armsOf(this.gear?.gear ?? null, walker),
      public: shownPublic.shown,
      actMeter: this.skills.act.meter,
      overCrosshair: this.skills.fishing.meter(),
    };
    const standing = this.standing;
    const hints = keysShown(standing, onFoot(walker, shown, fight, !controls.locked && !paused, bearer), this.fell);
    const dark = arrivals.darkOf(fight.player, clock);
    const { quest, sting } = shownPublic;
    const props = [...(shownPublic.props ?? []), ...found.props];
    const map = () => mapMarksOf(fight.public, this.otherPlayers);
    const drawn = this.skills.act.drawnShot(shot);
    const framed = { shot: drawn, ear, figures, standing, marks, lit, hidden, swings, hints, dark };
    return { ...framed, fight: fought, props, quest, sting, map, said: this.skills.fishing.said(clock) };
  }

  /** Where the player stands with the section's edge, as the room said. */
  get standing(): Standing {
    const standing = this.fight.standing;
    if (standing.kind === 'inside') return standingOf('inside', 0);
    const byFall = standing.kind === 'dead' && standing.fell;
    // A Breach stands a fall again as it stands its fallen (`breachFall`); the reach rules' own elsewhere.
    const fall = this.publicView.fall;
    return standingOf(standing.kind, standing.ticks, byFall, this.falling.told(byFall), fall ? fall.ticks : undefined);
  }

  /** The player's own fall in the fight, as the death screen tells it; null while they stand (`footRevive.ts`). */
  get fell(): Fallen | null {
    const fell = fallenOf(this.fight.own, this.fight.player, this.held, this.nameOf, this.publicView.fall);
    return fell && { ...fell, cause: LOW_HEALTH.cause };
  }

  /** Another player's name, as their plate says it ('' for a guest). */
  private readonly nameOf = (id: number): string => this.otherPlayers.plateOf(id)?.name ?? '';

  /** Asks the room to stand the player again, fallen in the fight or dead past the section's edge, while it offers it:
   *  it puts them at their activity's checkpoint, near where they fell in a patrol zone, else at a spawn. */
  respawn(): void {
    const { standing } = this;
    if ((standing.kind === 'dead' && standing.canRespawn) || this.fell?.canRespawn) this.fight.askRespawn();
  }

  /** Leaves the node: its room lets the player go, and every other player's figure and its people are taken away. */
  leave(): void {
    for (const changed of [ACCOUNT_CHANGED, GUILD_CHANGED]) removeEventListener(changed, this.renamed);
    // The gather's stop is asked while the link still holds.
    this.hold.release();
    this.skills.act.flow.stop();
    this.link.close?.();
    this.otherPlayers.clear();
    this.foes.forget(this.context.forge);
    this.horses.leave(this.context.forge);
    this.arrivals.clear();
    this.plaza?.close();
    this.outpost?.stop();
    this.prompt.show(null);
    this.falling.close();
    // The figure stands again wherever the walker goes next, at sea as on foot.
    this.context.walker.fall = null;
    // An Anima's edge frame or a heal's edge just before leaving must not stay over the next place.
    quietEdges();
  }
}
