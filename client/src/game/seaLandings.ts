// The sea's clicks and the landings they ask after: a click on the sea sails (in the Oversea view), on a hostile
// ship's mark chases it, and on a port's icon, its island, a coast with no port or one of the sea's islands asks the
// player to confirm the landing, and on a derelict to board it (the ship sails alongside, and its player goes below
// once it lies at rest by it). Yes docks in sight where the ship lies within reach and nothing else holds the player
// (a sea island's anchorage always): the ship sails in to its berth, seen from the Oversea view, and lands once it
// lies there; else it makes for the landing and docks once it can. A fight or another course lets a landing made for
// go, on the coast and on a sea island alike; the player leaving the sea lets its voyage go with it. Back at sea, a
// ship docked sails out from its berth. And the confirmation's card, in the middle of the view.
import type { Difficulty } from '../heldmap/heldMap.ts';
import type { SeenDerelict } from '../network/seaHarbour.ts';
import type { Point2 } from '../overworld/ground.ts';
import { coastPoint } from '../overworld/islandView.ts';
import { nearestRegion, regionWords } from '../overworld/regions.ts';
import type { Pick as Picked } from '../overworld/overworldPick.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { noKey, withKey } from './controls.ts';
import { DIM } from './hudPieces.ts';
import { footer, header, hudPress, said } from './hudParts.ts';
import { ISLANDS } from './hudLaw.ts';
import { berthOf, derelictBerth } from './berths.ts';
import { type Berthed, Docking } from './docking.ts';
import { type DungeonDoor, isleWords } from './isleLaw.ts';
import { isleWords } from './isleLaw.ts';
import { TitheHail } from './titheHail.ts';
import type { IsleHeld, Isles } from './isles.ts';
import {
  askWords,
  type ClickContext,
  clickAtSea,
  inReach,
  LandingCourse,
  type LandingAim,
  landingOn,
} from './landingAsk.ts';
import type { Landmass } from './landmass.ts';
import { portOf } from './nodes.ts';
import type { Sea } from './sea.ts';
import { BOARDING_M, DERELICT_CLICK_M, derelictNear, derelictRoomName } from './seaDerelicts.ts';
import type { Landfall } from './seaLaw.ts';

/** How far past a sea island's coast a click on the water still means the island, metres. */
const ISLE_CLICK_M = 400;

/** The confirmation standing: the landing asked after, and whether the ship lies within reach of it now. */
export interface Asking {
  readonly aim: LandingAim;
  readonly near: boolean;
}

/** What the landings reach: the sea, the open landmass and the sea's islands; whether the player may be taken
 *  elsewhere now; and what lands on the open landmass, asked only while the player is free: the view flown up over
 *  the island the ship lies off, to choose where, answering whether it was. */
export interface LandingsGame {
  readonly sea: () => Sea | null;
  /** Goes below into a derelict's hold by its door (`DungeonDoor`), once the ship lies alongside it; the continent's
   *  id by its index in the layout, and the tier the voyage sails at. */
  readonly board?: (door: DungeonDoor) => void;
  readonly continentOf?: (index: number) => string;
  readonly seas?: () => Difficulty;
  readonly landmass: () => Pick<Landmass, 'id' | 'plan' | 'outline' | 'heightAt' | 'regions'>;
  readonly isles: Isles;
  readonly free: () => boolean;
  readonly land: (aim: LandingAim) => boolean;
}

/** What a click is judged against: the open landmass's living port, its coast's name, its regions, and the sea's
 *  islands built. */
export function clickContext(
  landmass: Pick<Landmass, 'id' | 'plan' | 'regions' | 'outline'>,
  isles: Pick<Isles, 'all'>,
  derelicts: readonly SeenDerelict[] = [],
): ClickContext {
  const port = portOf(landmass.plan);
  const coast = ISLANDS[landmass.id] ?? landmass.plan?.name ?? 'this coast';
  const regions = landmass.regions ?? [];
  const portRegion = port ? nearestRegion(regions, port.harbour) : null;
  return {
    port: port && landmass.plan ? { id: `${landmass.plan.id}-port`, name: port.name, harbour: port.harbour } : null,
    coast,
    isleAt: (point) => {
      const isle = isles.all().find(({ seen, built }) => {
        const away = Math.hypot(seen.at[0] - point[0], seen.at[1] - point[1]);
        return built !== null && away <= built.reach + ISLE_CLICK_M;
      });
      return isle ? { id: isle.seen.id, words: isleWords(isle.seen) } : null;
    },
    derelictAt: (point) => derelictNear(derelicts, point, DERELICT_CLICK_M)?.id ?? null,
    // Judged where the ship would come in, the coast nearest the point, as the landing it asks is made there.
    regionOf: (point) => {
      const region = regions.length ? nearestRegion(regions, coastPoint(point, landmass.outline)) : null;
      return region && { coast: regionWords(region.name), port: region === portRegion };
    },
  };
}

/** The landing the sea offers where the ship lies, as the key that asks it (L) asks: none out of reach. */
export function aimOf(landfall: Landfall, here: ClickContext, ship: Point2): LandingAim | null {
  if (!landfall) return null;
  if (landfall.kind === 'isle') return { kind: 'isle', id: landfall.id, words: landfall.words };
  if (landfall.kind === 'dock' && here.port) return { kind: 'dock', port: here.port.name, harbour: here.port.harbour };
  // Cut into regions, the region the ship lies off is landed on as a click on its land would be.
  return here.regionOf(ship) ? landingOn(here, ship) : { kind: 'ashore', coast: here.coast, toward: ship };
}

/** The sea's clicks and the landings they ask after, answered, made for and docked in sight: on the open landmass's
 *  coast, and on a sea island. */
export class SeaLandings {
  /** The confirmation standing, if any; and a Grey Tithe ship's hail, which puts any by. */
  asking: Asking | null = null;
  readonly hail = new TitheHail();
  private readonly course = new LandingCourse();
  private readonly docking = new Docking();
  private readonly game: LandingsGame;
  /** Whether the player was at sea last frame, so coming back to it is seen. */
  private wasAtSea = false;

  constructor(game: LandingsGame) {
    this.game = game;
  }

  /** A click at sea that met `pick`: sails, chases or asks; a new click puts by a question still standing. */
  click(pick: Picked): void {
    const sea = this.game.sea();
    if (!sea) return;
    this.asking = null;
    const here = clickContext(this.game.landmass(), this.game.isles, sea.sighted?.derelicts);
    const click = clickAtSea(pick, sea.level, here);
    if (click?.kind === 'ask') this.ask(click.aim);
    else if (click) {
      this.letGo();
      if (click.kind === 'sail') sea.sailTo(click.point);
      else sea.sailToMark(click.id);
    }
  }

  /** Asks after the landing the sea offers where the ship lies (the key L), or the derelict it lies by; nothing out of
   *  reach. */
  askHere(): void {
    const sea = this.game.sea();
    if (!sea) return;
    const derelict = derelictNear(sea.sighted?.derelicts ?? [], sea.position, BOARDING_M);
    const offered = aimOf(sea.landfall, clickContext(this.game.landmass(), this.game.isles), sea.position);
    const aim: LandingAim | null = derelict ? { kind: 'derelict', id: derelict.id } : offered;
    if (aim) this.ask(aim);
  }

  private ask(aim: LandingAim): void {
    const sea = this.game.sea();
    if (sea) this.asking = { aim, near: aim.kind === 'derelict' ? !!lyingBy(sea, aim.id) : inReach(aim, sea.landfall) };
  }

  /** The confirmation answered: yes docks in sight within reach while nothing else holds the player (at a sea island
   *  always), else makes for it (the coast nearest a point clicked inland); no lets it go. */
  answer(yes: boolean): void {
    const [asked, sea] = [this.asking, this.game.sea()];
    this.asking = null;
    if (!yes || !asked || !sea) return;
    const { aim } = asked;
    this.letGo();
    const near = inReach(aim, sea.landfall);
    if (aim.kind === 'isle' || aim.kind === 'derelict' || (near && this.game.free())) return this.dock(sea, aim);
    const to = aim.kind === 'dock' ? aim.harbour : coastPoint(aim.toward, this.game.landmass().outline);
    if (!near) sea.sailTo(to);
    this.course.begin(aim, to);
  }

  /** Docks in sight: the ship sails in to the landing's berth, among the ships the sea shows, from the Oversea view;
   *  with no way in, nothing is made for, the view stays as it was, and the voyage's line says why. */
  private dock(sea: Sea, aim: LandingAim): void {
    const [landmass, ships] = [this.game.landmass(), sea.sighted?.others ?? []];
    const derelict = aim.kind === 'derelict' ? sea.sighted?.derelicts.find((each) => each.id === aim.id) : null;
    const berth = derelict
      ? derelictBerth(derelict.at, sea.position)
      : berthOf(aim, landmass, this.game.isles.all(), ships);
    if (berth) this.docking.begin(sea, { aim, berth, landmass: landmass.id });
  }

  /** The landing being made for, if any, as the ship's panel names where it is bound. */
  get making(): LandingAim | null {
    return this.course.making ?? this.docking.making;
  }

  /** Lets any landing made for go: another course set, a fight, or the player washed up or gone from the sea. */
  letGo(): void {
    this.course.cancel();
    this.docking.cancel();
  }

  /** Where the ship lies docked, if it does, until it sails out again. */
  get docked(): Berthed | null {
    return this.docking.docked;
  }

  /** The sea island the ship has come to anchor off for its landing, taken once, the landing given up if the island no
   *  longer stands; asked only while nothing else holds the player. */
  anchored(): IsleHeld | null {
    const [sea, making] = [this.game.sea(), this.docking.making];
    if (!sea || making?.kind !== 'isle') return null;
    const held = this.game.isles.byId(making.id);
    if (!held || !this.game.isles.all().some(({ seen, built }) => seen.id === making.id && built)) {
      this.docking.cancel();
      return null;
    }
    return this.docking.arrived(sea) && held;
  }

  /** Each frame: the question put by once the player is not `atSea` or the ship's view is not theirs to answer it
   *  from, a landing made for let go in a fight or once the player has left the ship, its voyage with it. Back at sea
   *  (aboard again, or back from the island's tiles), out of a fight and with the helm theirs, a ship docked sails out
   *  once placed. And from the view over the ship, while nothing else holds the player, a landing on the coast docked
   *  in sight once the ship lies within reach of it, and made once the ship lies at its berth and the view lands it. */
  frame(atSea = true): void {
    const sea = this.game.sea();
    this.hail.frame(atSea ? sea : null);
    if (this.hail.standing) this.asking = null;
    const back = atSea && !this.wasAtSea;
    this.wasAtSea = atSea;
    if (!atSea) {
      this.asking = null;
      // Leaving the ship mid-trip forgets the trip: nothing sails on to the berth once the player is back aboard.
      if (this.making) sea?.passage.letGo();
      this.letGo();
    }
    if (!sea || !atSea) return;
    if (back) this.docking.cameAboard();
    if (sea.fight) this.letGo();
    if (sea.fight || sea.view.kind !== 'sail' || sea.busy) this.asking = null;
    if (sea.fight || !this.game.free()) return;
    this.docking.undock(sea);
    const door = this.boarded(sea);
    if (door) return this.game.board?.(door);
    // The switch to the Oversea view and the flight up over the island are made from the view over the ship alone.
    if (sea.view.kind !== 'sail') return;
    // What the sea offers is asked only while a landing on the coast is made for.
    const due = this.course.making && this.course.due(sea.landfall, sea.bound);
    if (due) this.dock(sea, due);
    // A sea island's landing walks ashore (`anchored`); one on the coast flies the view up over the island.
    const making = this.docking.making?.kind;
    if (making !== 'isle' && making !== 'derelict') this.docking.arrived(sea, (aim) => this.game.land(aim));
  }

  /** The derelict's hold the ship has come alongside for, taken once: once it lies at rest by the derelict, as the sea
   *  boards it; the boarding given up if the room no longer tells of it. */
  private boarded(sea: Sea): DungeonDoor | null {
    const making = this.docking.making;
    if (making?.kind !== 'derelict') return null;
    const derelict = sea.sighted?.derelicts.find((each) => each.id === making.id);
    if (!derelict) {
      this.docking.cancel();
      return null;
    }
    if (!lyingBy(sea, derelict.id) || !this.docking.arrived(sea)) return null;
    const continent = this.game.continentOf?.(derelict.continent) ?? '';
    const room = derelictRoomName(derelict.seed, continent, this.game.seas?.() ?? 'normal');
    return { room, at: sea.position, facing: sea.heading };
  }
}

/** The derelict `id` the ship lies at rest by, near enough to board, as the room tells of it. */
function lyingBy(sea: Pick<Sea, 'sighted' | 'position' | 'course'>, id: number): SeenDerelict | null {
  const derelict = sea.sighted?.derelicts.find((each) => each.id === id) ?? null;
  const [x, y] = sea.position;
  const near = derelict !== null && Math.hypot(derelict.at[0] - x, derelict.at[1] - y) <= BOARDING_M;
  return near && sea.course.length === 0 ? derelict : null;
}

/** The confirmation a little above the middle of the view, clear of the ship's console under it: its question in brass,
 *  what yes does, and its two presses, yes with Enter and no with Escape. */
export function landingAskNode(ui: Interface, asking: Asking, answer: (yes: boolean) => void): Node {
  const words = askWords(asking.aim, asking.near);
  return {
    id: 'sea:ask',
    role: 'window',
    unfolds: true,
    direction: 'column',
    width: 420,
    padding: 2,
    solid: true,
    label: `${words.title} ${words.line}`,
    float: { to: 'screen', at: [0.5, 0.42], anchor: [0.5, 0.5] },
    children: [
      {
        width: 'grow',
        padding: [12, 18, 10, 18],
        ...header(),
        children: [said(words.title, { size: 2, colour: '#f3cf86' })],
      },
      { width: 'grow', padding: [12, 18], children: [said(words.line, { colour: DIM })] },
      {
        width: 'grow',
        gap: 10,
        alignX: 'end',
        padding: [10, 18, 12, 18],
        ...footer(),
        children: [
          hudPress(ui, 'sea:ask-no', `Cancel  ${noKey()}`, () => answer(false)),
          hudPress(ui, 'sea:ask-yes', withKey(words.yes, 'confirm'), () => answer(true), { role: 'primary' }),
        ],
      },
    ],
  };
}
