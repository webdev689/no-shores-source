// What the game draws of the patrols' dungeons: a patrol's entrances among its land's drawers, and a dungeon as its own
// scene, its figures lit by its torches; and a Breach's run, its spaces over the dark as the event props draw them,
// under its own sky and lamps.
import { mapBand } from '../player/phoneLayout.ts';
import { layHollow } from './hollowMesh.ts';
import { cityClimate } from '../city/plan.ts';
import { Flames } from '../cinema/flames.ts';
import { EVENT_LAMPS, type FirePlace, carriedLight, lampsRound, relightFires } from '../sky/lamps.ts';
import { runLightAt, runSky, undergroundSky } from './breachLook.ts';
import { ENTRANCE_MODELS, type Entrance } from './entrances.ts';
import { EntranceView } from './entranceView.ts';
import { type DungeonLayout, standWallBlocks } from './dungeonLayout.ts';
import { platformsMesh } from './dungeonJoins.ts';
import { floodWaters } from './dungeonCrossings.ts';
import { platformCues, platformsOf, shareAt, standPlatforms } from './dungeonPlatforms.ts';
import { passagePieceLights, passagePiecesLaid, stylePacks } from './dungeonDressing.ts';
import { CC0_PACK, loadStylePack, type ModulePack, PASSAGE_PACK } from './dungeonModules.ts';
import type { PassagePlan } from '../rules/passageRules.ts';
import type { PieceState } from './passages/passagePieces.ts';
import type { Climate } from '../textures/climate.ts';
import { type Drained, DungeonScene } from './dungeonScene.ts';
import { breathersOf, breathMarks, DungeonBreath, NO_BREATH } from './dungeonBreath.ts';
import { DUNGEON_SPECTACLES, DungeonView } from './dungeonView.ts';
import { BreaksSeen } from './dungeonBreakables.ts';
import { dustOf, tremorAt } from './dungeonCollapses.ts';
import { BREAK_DUST } from '../combat/breakDust.ts';
import { playCues } from '../ships/fightSounds.ts';
import { worldOutput } from './uiSounds.ts';
import type { Gpu } from '../gpu.ts';
import { ROOM_TICK_S } from '../sky/worldClock.ts';
import type { PropTable } from '../models/tables.ts';
import type { FigureView } from './figureView.ts';
import type { Foot, FootFrame } from './foot.ts';
import type { CityAssets } from './landDrawers.ts';
import type { Drawer, Overlay } from './scene.ts';
import type { NodeInfo } from './worldData.ts';
import { DUNGEON_MAP, type MapBody } from './dungeonMap/dungeonMap.ts';
import { type MapFrame, MapInk } from './dungeonMap/mapInk.ts';
import { type Rect, stageOf } from '../heldmap/heldMapLaw.ts';
import { PAPER, paperNode } from './dungeonMap/mapPaper.ts';
import { listenToMap } from './dungeonMap/mapPointer.ts';
import { chestsCounted } from './finds.ts';
import { interfaceScale } from '../ui/interfaceSize.ts';
import { platedPlayers } from './social/social.ts';
import { reelHoldsView } from './reels/reelPlayer.ts';

/** Where the held parchment's map lies (CSS px on the screen), and the gauntlets' cover over it (CSS px from its top
 *  left). */
type Sheet = { readonly ink: Rect; readonly covers: readonly Rect[] };

/** The door picture of Daggerfall's dungeon doors, where the props' table has not come. */
const PLAIN_DOOR = [56, 2] as const;

/** A passage zone's pieces as they stand for the player now: its plan, the deal's state, whether it is done, and the
 *  key they are laid again by when that changes; null out of a zone. */
export type PiecesNow = () => {
  readonly plan: PassagePlan;
  readonly state: PieceState;
  readonly done: boolean;
  readonly key: string;
} | null;

export class DungeonDrawers {
  private readonly scene: DungeonScene;
  private readonly breath: DungeonBreath;
  private readonly view: DungeonView;
  /** What a hit breaks, as the room's snapshots have said it stands. */
  private readonly breaks = new BreaksSeen();
  private readonly entranceView: EntranceView;
  private readonly figureView: FigureView;
  private readonly gpu: Gpu;
  /** The map's ink, made when the map is first opened; and what it inks this frame on the held parchment, but where
   *  the parchment lays its paper, none while no parchment is up. */
  private ink: MapInk | null = null;
  private inked: Omit<MapFrame, 'size' | 'at'> | null = null;
  private readonly canvas: HTMLCanvasElement | null;
  private readonly biomeOf: (continent: string) => string | null;
  private shownEntrances: readonly Entrance[] | null = null;
  /** The room's tick the platforms were last drawn at, their grinding heard since; null out of a Chasm's dungeon. */
  private ground: number | null = null;
  private shownLooks = 0;
  /** The city's assets, whose props' table a dungeon waits for so no solid prop goes undrawn. */
  private readonly assets: Promise<CityAssets | null>;
  /** The forged props' table, once read. */
  props: PropTable | null = null;
  /** The fires a home's, the cabin's or a Breach run's pieces burn, indoors (no smoke, no wind): made the first time
   *  any burns, lit again only as the pieces' fires change, the ids of those burning by their keys. */
  private runFires: { flames: Flames | null; fires: readonly FirePlace[]; ids: Map<string, number[]> } = {
    flames: null,
    fires: [],
    ids: new Map(),
  };
  /** The passage zone shown under ground, its pieces laid from the passages' pack while it has come. */
  private passage: {
    readonly now: PiecesNow;
    readonly pack: ModulePack;
    readonly layout: DungeonLayout;
    readonly climate: Climate;
  } | null = null;

  constructor(
    gpu: Gpu,
    figureView: FigureView,
    assets: Promise<CityAssets | null>,
    biomeOf: (continent: string) => string | null,
    canvas: HTMLCanvasElement | null = null,
    drawn: { takes(x: number, y: number): boolean } | null = null,
  ) {
    this.biomeOf = biomeOf;
    this.gpu = gpu;
    this.canvas = canvas;
    // The map's pointer on `canvas`, but a phone's finger on the drawn interface (`drawn`), whose buttons shut it.
    if (canvas) listenToMap(canvas, (x, y) => drawn?.takes(x, y) ?? false);
    this.scene = new DungeonScene(gpu);
    this.breath = new DungeonBreath(gpu);
    this.view = new DungeonView(gpu);
    this.entranceView = new EntranceView(gpu);
    this.figureView = figureView;
    this.assets = assets;
    void assets.then((loaded) => (this.props = loaded?.tables.props ?? null));
  }

  /** A patrol's or an Elite Dungeon's node's entrances as a drawer among its land's, set again whenever its room gives
   *  them anew; null anywhere else or before the props' table has come. */
  entrancesOf(foot: Foot): Drawer | null {
    if ((foot.node.kind !== 'patrol' && foot.node.kind !== 'dungeon') || !this.props) return null;
    const { entrances } = foot.held;
    // Laid again as the entrances change, or as more of their dungeons' looks are known for their facades.
    if (entrances.entrances !== this.shownEntrances || entrances.looked !== this.shownLooks) {
      this.shownEntrances = entrances.entrances;
      this.shownLooks = entrances.looked;
      const lookOf = (number: number) => entrances.lookOf(number);
      this.entranceView.set(entrances.entrances, this.props, this.climateOf(foot.node), lookOf, foot.land);
    }
    return this.entranceView;
  }

  /** A place's island's climate, as its city's pictures take it. */
  private climateOf(node: NodeInfo) {
    return cityClimate(this.biomeOf(node.continent) ?? undefined);
  }

  /** Draws this dungeon of `patrol` from now on, its exit door wearing the door picture its entrance's model wears,
   *  once the packs of the styles it wears and the props' table have come: the room stands its props as solids, so
   *  none may be left undrawn. */
  async show(
    layout: DungeonLayout,
    patrol: NodeInfo,
    entrance: Entrance | undefined,
    pieces?: PiecesNow,
  ): Promise<void> {
    const passages = pieces ? loadStylePack(PASSAGE_PACK) : Promise.resolve(null);
    const [packs, loaded, pack, cc0] = await Promise.all([
      stylePacks(layout),
      this.assets,
      passages,
      loadStylePack(CC0_PACK),
    ]);
    const props = loaded?.tables.props ?? this.props ?? {};
    const look = entrance && props[ENTRANCE_MODELS[entrance.model] ?? -1]?.doorLook;
    const climate = this.climateOf(patrol);
    this.passage = pieces && pack ? { now: pieces, pack, layout, climate: climate.climate } : null;
    const first = this.piecesLaid();
    this.view.set(layout, climate, look ? [look[0], look[1]] : PLAIN_DOOR, props, packs, first?.lay, cc0);
  }

  /** The passage zone's pieces from their pack as they stand now, the lights they burn, and what they stand as; null
   *  with no pack. */
  private piecesLaid() {
    const now = this.passage?.now();
    if (!this.passage || !now) return null;
    const { pack, layout, climate } = this.passage;
    const lay = passagePiecesLaid(layout, pack, climate, now.plan.pieces, now.state, now.done);
    return { lay, lights: passagePieceLights(now.plan.pieces, now.state), key: now.key };
  }

  /** Whether the passages' pack has come holding `module`, so the piece is drawn from it and not as boxes. */
  hasPassageModule(module: string): boolean {
    return this.passage?.pack.modules.has(module) ?? false;
  }

  /** Lets go of the dungeon last drawn and the scene's targets, once the player is somewhere that is no dungeon. */
  forget(): void {
    DUNGEON_MAP.leave();
    this.breaks.forget();
    BREAK_DUST.shown = [];
    [PAPER.node, this.inked] = [null, null];
    this.ink?.release();
    this.view.clear();
    this.passage = null;
    this.scene.release();
    this.entranceView.clear();
    this.shownEntrances = null;
  }

  /** One frame in a dungeon: its floor and cache, the fight's blood under the figures and its marks over them, the
   *  flames of its torches, fixtures and lamps over all of it (its scene draws them), the figures lit by its lights and
   *  the one `carried` in the player's left hand; `after` may draw over the finished picture, in the light where the
   *  eye stands, and all of it drains toward grey as `drained` says. The player (`you`, `seconds` since the last
   *  frame) is walked on the dungeon's map, inked on the held parchment while it is up (`you.sheet`, where its map
   *  lies), as `after` draws it (`drawMap`). */
  draw(
    foot: Foot,
    shown: FootFrame,
    size: { width: number; height: number },
    time: number,
    fight: { under: Drawer; over: Drawer },
    after?: (encoder: GPUCommandEncoder, view: GPUTextureView, over: Overlay) => void,
    drained: Drained = {},
    carried: {
      readonly left: string | null | undefined;
      readonly feet: readonly [number, number, number];
    } | null = null,
    you?: MapBody & { readonly seconds: number; readonly sheet?: Sheet | null },
  ): void {
    this.view.setCarried(carriedLight(carried?.left), carried?.feet ?? [0, 0, 0]);
    if (you) this.mapFrame(foot, you, size);
    // A story mission's run stands no chest at its end: its cache is the portal home alone, and Kerra pays the mission.
    const mission = !!foot.dungeon && 'mission' in foot.dungeon.ask;
    this.view.setCache(mission ? null : foot.held.cache);
    this.view.setFinds(foot.finds.drawn);
    const breaks = this.breaks.frame(foot.dungeon?.layout.breakables ?? [], foot.held.broken, time);
    this.view.setBreakables(breaks.shown);
    const dungeon = foot.dungeon?.layout;
    DUNGEON_SPECTACLES.current?.flood(dungeon ? floodWaters(dungeon, breaks.shown) : []);
    BREAK_DUST.shown = dungeon ? dustOf(dungeon, breaks.shown) : breaks.shown;
    if (dungeon) {
      standWallBlocks(dungeon, foot.held.broken);
      // What comes down shakes the ground under the player's feet as it lands near them, wherever the camera hangs.
      const tremor = carried ? tremorAt(dungeon, breaks.shown, carried.feet) : 0;
      if (tremor > 0) foot.tremor(tremor);
    }
    // The Chasms' platforms where the room's clock puts them for the player's own step, grinding as they glide.
    const [platformed, tick] = [dungeon && platformsOf(dungeon).length > 0 ? dungeon : null, foot.platformTick ?? 0];
    if (platformed) standPlatforms(platformed, tick);
    const stood = platformed
      ? platformsOf(platformed)
          .map((each) => shareAt(each, tick * ROOM_TICK_S))
          .join()
      : '';
    this.view.setPlatforms(platformed && ((mesh) => platformsMesh(mesh, platformed, tick)), stood);
    const grinds = platformed && this.ground !== null ? platformCues(platformed, this.ground, tick) : [];
    this.ground = platformed && tick;
    playCues(worldOutput(), [...breaks.broke, ...grinds], shown.shot.eye, [0, 0]);
    const laid = this.piecesLaid();
    // The Warrens' hollow wall, once it has given way, broken open where it stood (`hollowMesh.ts`).
    const hollow = foot.held.hollow?.open && foot.dungeon ? layHollow(foot.dungeon.layout, foot.held.hollow) : null;
    this.view.setPieces(laid?.lay ?? hollow, laid?.key ?? (hollow ? 'hollow' : ''), laid?.lights);
    this.view.setEncounter(foot.held.encounter);
    const { figures } = shown;
    const light = (point: readonly [number, number, number]) => this.view.lightAt(point, time);
    const drawers: Drawer[] = [
      { drawInto: (pass, fromEye, shot, now) => this.view.drawInto(pass, fromEye, shot.eye, now) },
      fight.under,
      {
        drawInto: (pass, fromEye, shot, _now, shadow) =>
          this.figureView.drawInto(pass, fromEye, shot.eye, shot.yaw, figures, shadow, light),
      },
      fight.over,
    ];
    // The players' breath in the cold of the dig.
    const layout = foot.dungeon?.layout;
    // Only a story mission's last block is cold enough to show it: nothing is made anywhere else.
    const breathers = layout?.mission
      ? breathersOf(layout, foot.fight.own, foot.fight.player, foot.fight.others, shown.fight.firstPerson)
      : NO_BREATH;
    const breath =
      layout && breathers.length > 0 && this.breath.drawer(breathMarks(layout, breathers, time, light), shown.shot.eye);
    if (breath) drawers.push(breath);
    // What the eye holds is lit as a figure is, held under the sky's 1.2 so a torch beside it does not burn it white.
    const held = light(shown.shot.eye).map((part) => Math.min(1.2, part)) as [number, number, number];
    const over = { width: size.width, height: size.height, light: held };
    // The dungeon's torches light its own shaders; the sky only says it is underground, with no dark to fade into.
    const sky = { look: undergroundSky(time), lamps: [] };
    this.scene.draw(
      shown.shot,
      size,
      time,
      drawers,
      sky,
      after && ((encoder, view) => after(encoder, view, over)),
      drained,
    );
  }

  /** Inks the dungeon's map on the held parchment's map at `ink` (device pixels on `into`), as this frame lays it. */
  drawMap(encoder: GPUCommandEncoder, into: GPUTextureView, ink: Rect): void {
    const inked = this.inked;
    if (!inked || !this.ink) return;
    const size = { width: Math.max(1, Math.round(ink.width)), height: Math.max(1, Math.round(ink.height)) };
    this.ink.draw(encoder, into, { ...inked, size, at: { x: ink.x, y: ink.y } }, this.view.mesh);
  }

  /** The dungeon's map kept up as the player walks, and while the parchment it is inked on is up (`you.sheet`), what
   *  it shows there. */
  private mapFrame(
    foot: Foot,
    you: MapBody & { readonly seconds: number; readonly sheet?: Sheet | null },
    size: { width: number; height: number },
  ): void {
    this.inked = null;
    const dungeon = foot.dungeon;
    if (!dungeon) return;
    DUNGEON_MAP.enter(JSON.stringify(dungeon.ask), dungeon.layout);
    // A fallen player sees the death screen, which the map would cover; and a reel's black would stand behind it, held
    // there, its skip unheard (no menu opens under a reel either, `gearWindow.ts`).
    if ((foot.fallen || reelHoldsView()) && DUNGEON_MAP.open) DUNGEON_MAP.toggle();
    DUNGEON_MAP.tick(you, you.seconds);
    const sheet = you.sheet ?? null;
    const [width, height] = [this.canvas?.clientWidth || size.width, this.canvas?.clientHeight || size.height];
    const screen = { width, height, band: mapBand(width, height) };
    // Until the parchment is up, the map is laid out on the paper it will have, as the held map lays it on this screen.
    const paper = sheet?.ink ?? stageOf(screen).ink;
    // The company is gathered only while the map shows them.
    const company = (sheet ? platedPlayers(foot.otherPlayers, you.feet) : [])
      .filter((each) => each.company)
      .map((each) => ({
        feet: each.feet,
        facing: foot.otherPlayers.placed.get(each.id)?.facing ?? 0,
        name: each.plate.name,
      }));
    // Shut, the map is still drawn on the parchment as it is lowered; but none shows until the parchment is up.
    const opened = DUNGEON_MAP.frame(you.seconds, paper, company, sheet !== null);
    const shown = sheet && opened;
    const chests = chestsCounted(foot.gear?.gear);
    const ratio = size.width / screen.width;
    const perCss = ratio / interfaceScale(globalThis.devicePixelRatio || 1);
    const seconds = performance.now() / 1000;
    PAPER.node = shown && paperNode(shown, dungeon.layout.name, chests, seconds, sheet.covers, perCss);
    // The cells' words are counted again as the reveal grows, and written only then: only while the map shows.
    const walked = shown && DUNGEON_MAP.dungeon;
    if (!shown || !walked) return;
    (this.ink ??= new MapInk(this.gpu)).setCells(walked.words, walked.version);
    const { layout, storeys } = walked;
    // The player's light is laid where their mark stands, the way they look.
    const player = shown.marks.find((mark) => mark.kind === 'player');
    this.inked = {
      view: shown.view,
      ratio,
      screen: size,
      every: shown.every,
      storey: shown.storey,
      storeys: { count: storeys.count, storeyM: storeys.storeyM, top: storeys.floors[0] ?? 0 },
      grid: { cell: layout.cell, columns: layout.columns, rows: layout.rows },
      you: player ? { x: player.x, y: player.y, look: you.facing, faint: player.faint } : null,
    };
  }

  /** One frame in a Breach's run, or in a home's or the cabin's room: its spaces and pieces as `props` draws them over
   *  the dark, the game's fire burning indoors at each of their flames (theirs alone, none of the land's), the fight's
   *  blood under the figures and its marks over them; all of it under the run's own sky (underground, no sun), lit by
   *  the lamps nearest the eye of those the pieces give (EVENT_LAMPS) and the light `carried`, the figures lit as the
   *  stone round them is; `after` and `drained` as a dungeon's. */
  drawRun(
    shown: FootFrame,
    size: { width: number; height: number },
    time: number,
    fight: { under: Drawer; over: Drawer },
    props: Drawer & { readonly fires: readonly FirePlace[] },
    after?: (encoder: GPUCommandEncoder, view: GPUTextureView, over: Overlay) => void,
    drained: Drained = {},
    carried: {
      readonly left: string | null | undefined;
      readonly feet: readonly [number, number, number];
    } | null = null,
  ): void {
    const { figures } = shown;
    const { eye } = shown.shot;
    const light = carriedLight(carried?.left);
    const held = light && carried ? { light, feet: carried.feet } : null;
    // Underground there is no daylight to put the lamps out.
    const lamps = lampsRound(eye, EVENT_LAMPS.current, held, 0, time);
    const sky = runSky(time);
    const drawers: Drawer[] = [
      props,
      fight.under,
      {
        drawInto: (pass, fromEye, shot, _now, shadow) =>
          this.figureView.drawInto(pass, fromEye, shot.eye, shot.yaw, figures, shadow),
      },
      fight.over,
    ];
    const burning = this.runFires;
    if (burning.fires !== props.fires && (burning.flames || props.fires.length > 0)) {
      burning.flames ??= Object.assign(new Flames(this.gpu), { indoors: true });
      [burning.fires, burning.ids] = [props.fires, relightFires(burning.flames, burning.ids, props.fires)];
    }
    if (burning.flames && burning.flames.count > 0) drawers.push(burning.flames);
    const over = { width: size.width, height: size.height, light: runLightAt(sky, lamps) };
    const drawn = { look: sky, lamps };
    this.scene.draw(
      shown.shot,
      size,
      time,
      drawers,
      drawn,
      after && ((encoder, view) => after(encoder, view, over)),
      drained,
    );
  }
}
