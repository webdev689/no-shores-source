// The plates over other players' heads, as Destiny's show them: a square with their level, in
// gold past level 20, or a speech bubble's three dots while a menu is open on their screen; and their name beside it.
// Green for the viewer's company, blue for anyone else. They show as DFO showed names over players: every player within
// the plates' reach whose head the place's blocks and land do not hide, shrinking with distance as a foe's plate does,
// laid so none covers another. The player under the crosshair within a person's reach wears the interact mark round
// their body while Use is offered on them (the game's social layer says so beside it).
import { titleOf } from '../plus/titles.ts';
import { bandHeight, bandWidth, titleBand } from '../ui/titleBand.ts';
import type { PlayerPlate } from '../network/plateMessages.ts';
import { BarLayout } from '../plus/barLayout.ts';
import { EMBLEM_PIXELS, svgOf } from '../plus/emblems.ts';
import { motionReduced } from '../plus/kit.ts';
import { FILLS, TONES } from '../plus/tones.ts';
import { LEVEL_BY_XP } from '../rules/fleetRules.ts';
import { bodyDegrees, HEAD_M, PLATE_OVER_M, PLATE_RANGE_M, PlateSight, plateScale } from './plateSight.ts';
import type { Child, Node } from '../ui/node.ts';

type Point = readonly [number, number, number];

/** How near another player must stand to be interacted with, in metres: DFO's reach for a person. */
export const SOCIAL_REACH_M = 6.4;
/** The square's side over a figure whole, in CSS pixels: a foe's level square's. */
const SIDE = EMBLEM_PIXELS * 2 + 4;
/** The interact mark's least and most side, and the steps it grows in, in CSS pixels. */
const MARK = { least: 8, most: 480, step: 8 } as const;
/** About how wide a letter of a name stands at the plates' size, and how tall a line of them, in CSS pixels: enough to
 *  lay plates apart. */
const LETTER_PX = 7;
const LINE_PX = 14;
/** How much fainter a guild's tag reads than the name before it. */
const TAG_OPACITY = 0.72;
/** The plate's square and name colours: the company's green, everyone else's blue. */
const COLOURS = {
  company: { fill: FILLS.green, edge: '#173d15', word: TONES.company },
  other: { fill: FILLS.ally, edge: '#12304a', word: TONES.ally },
} as const;

/** Another player as their plate is drawn: their number, where their figure's feet stand, what the room says of them,
 *  whether they are in the viewer's company, whether a Breach marks them Rewritten, and at sea the name of the ship
 *  they sail, if they named it. */
export interface PlatedPlayer {
  readonly id: number;
  readonly feet: Point;
  readonly plate: PlayerPlate;
  readonly company: boolean;
  readonly vessel?: string;
  readonly marked?: boolean;
}

/** The Rewritten's word on a plate, in the pale violet of the ring under them (`breachView.ts`). */
const REWRITTEN_WORD = 'Rewritten';
const REWRITTEN = '#c4a8ff';

/** How the plates see the world this frame: the camera, whether a line is blocked, where a point falls on the screen
 *  (null behind the eye) with its depth, and the viewer's own feet, from which a person's reach is measured. */
export interface PlayersViewing {
  readonly camera: { readonly eye: Point; readonly forward: Point; readonly focal: number } | null;
  readonly blocked: (from: Point, to: Point) => boolean;
  readonly spot: (point: Point) => { readonly x: number; readonly y: number; readonly depth: number } | null;
  readonly own: Point | null;
}

/** The colour of a plate's level: gold for the levels past 20, which Prestige raises, else the words' own. */
export const levelInk = (level: number): string => (level > LEVEL_BY_XP ? TONES.brassHi : TONES.word);

/** The player the crosshair rests on within a person's reach of `own`, the nearest the eye of several; null for none.
 *  Only a player with a name can be interacted with: a guest has no username to be asked by. */
export function aimedPlayer(
  players: readonly PlatedPlayer[],
  camera: PlayersViewing['camera'],
  own: Point | null,
): PlatedPlayer | null {
  if (!camera || !own) return null;
  let nearest: PlatedPlayer | null = null;
  let least = Infinity;
  for (const player of players) {
    const [x, y] = player.feet;
    if (Math.hypot(x - own[0], y - own[1]) > SOCIAL_REACH_M) continue;
    if (bodyDegrees(camera, player.feet, HEAD_M) > 0) continue;
    const depth = Math.hypot(x - camera.eye[0], y - camera.eye[1]);
    if (depth < least) [nearest, least] = [player, depth];
  }
  // A guest nearer on the line stands in the way of one behind them, as a body does.
  return nearest?.plate.name === '' ? null : nearest;
}

/** Each colour's speech bubble, made once. */
const BUBBLES = new Map<string, string>();

/** The speech bubble a player with a menu open wears in place of their square: its three dots, and its tail. */
function bubble(fill: string, edge: string): string {
  const made = BUBBLES.get(fill);
  if (made) return made;
  const rows = [
    'BBBBBBBBBBBBBB',
    ...Array.from({ length: 4 }, () => 'BFFFFFFFFFFFFB'),
    'BFWWFFWWFFWWFB',
    'BFWWFFWWFFWWFB',
    ...Array.from({ length: 4 }, () => 'BFFFFFFFFFFFFB'),
    'BBFFFBBBBBBBBB',
    '.BFFB.........',
    '.BFB..........',
    '.BB...........',
  ];
  const svg = svgOf({ rows, tones: { B: edge, F: fill, W: TONES.word } });
  BUBBLES.set(fill, svg);
  return svg;
}

/** The interact mark round a player's body: a thin diamond, a chevron in each of its corners pointing out. */
const DIAMOND = (() => {
  // Its lines stand 1.5 px wide however large it is drawn.
  const line =
    "fill='none' stroke='rgba(244,241,232,0.85)' stroke-width='1.5' vector-effect='non-scaling-stroke' stroke-linejoin='miter'";
  const chevrons = ['M14 44 L8 50 L14 56', 'M86 44 L92 50 L86 56', 'M44 14 L50 8 L56 14', 'M44 86 L50 92 L56 86'];
  const paths = chevrons.map((way) => `<path d='${way}' ${line}/>`).join('');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'><path d='M50 1 L99 50 L50 99 L1 50 Z' ${line}/>${paths}</svg>`;
  return { svg };
})();

/** One plate as drawn this frame: its player, where its foot stands, its size, and its place front to back. */
interface Drawn {
  readonly player: PlatedPlayer;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly front: number;
}

/** Every other player's plate, laid each frame, and the one the crosshair rests on within reach. */
export class PlayerPlates {
  private readonly layout = new BarLayout();
  private readonly sight = new PlateSight();
  private drawn: readonly Drawn[] = [];
  /** Where the interact mark stands round the player aimed at, its middle and height in CSS pixels; null for none. */
  markAt: { readonly x: number; readonly y: number; readonly height: number } | null = null;
  /** The player whom holding Use interacts with: under the crosshair within reach, named; null for none. */
  aimed: PlatedPlayer | null = null;
  /** Whether Use is offered on the player aimed at (nothing else is within its reach, no menu is up), and how far it
   *  has been held (0 to 1; null while it is not). */
  offer: { readonly held: number | null } | null = null;
  /** How far across the ground from the eye a plate shows, and how high over its `feet` it stands, metres. */
  private readonly rangeM: number;
  private readonly overM: number;

  constructor(rangeM = PLATE_RANGE_M, overM = PLATE_OVER_M) {
    [this.rangeM, this.overM] = [rangeM, overM];
  }

  /** Lays the plates of `players` as `viewing` sees them, `seconds` after the last frame. */
  update(players: readonly PlatedPlayer[], viewing: PlayersViewing, seconds: number): void {
    const { camera } = viewing;
    const shown: { player: PlatedPlayer; x: number; y: number; depth: number; scale: number }[] = [];
    const tried = new Set<number>();
    for (const player of players) {
      const [x, y, z] = player.feet;
      const head: Point = [x, y, z + HEAD_M];
      const far = !!camera && Math.hypot(x - camera.eye[0], y - camera.eye[1]) > this.rangeM;
      const spot = viewing.spot([x, y, z + this.overM]);
      if (!spot || far) continue;
      tried.add(player.id);
      if (this.sight.hidden(player.id, !!camera && viewing.blocked(camera.eye, head), seconds)) continue;
      shown.push({ player, ...spot, scale: plateScale(spot.depth, camera?.focal ?? Number.NaN) });
    }
    this.sight.keep(tried);
    const spots = shown.map(({ player, x, y, depth, scale }) => ({
      key: player.id,
      x,
      y,
      depth,
      ...plateBox(player, scale),
    }));
    const laid = this.layout.lay(spots, motionReduced() ? Infinity : seconds);
    this.drawn = shown.map(({ player, x, y, scale }) => {
      const place = laid.get(player.id) ?? { lift: 0, front: 0 };
      return { player, x, y: y - place.lift, scale, front: place.front };
    });
    const seen = new Set(shown.map((each) => each.player.id));
    const aimed = aimedPlayer(
      players.filter((player) => seen.has(player.id)),
      camera,
      viewing.own,
    );
    this.aimed = aimed;
    const [feet, head] = aimed
      ? [viewing.spot(aimed.feet), viewing.spot([aimed.feet[0], aimed.feet[1], aimed.feet[2] + HEAD_M])]
      : [null, null];
    this.markAt = feet && head ? { x: feet.x, y: (feet.y + head.y) / 2, height: (feet.y - head.y) * 1.15 } : null;
  }

  /** The plates, the nearest drawn over the farther (those `hidden` says laid unseen), and the interact mark round the
   *  player aimed at. */
  nodes(hidden: (id: string, x: number, y: number) => boolean = () => false): Node[] {
    const order = [...this.drawn].sort((one, two) => two.front - one.front);
    const plates = order.map(({ player, x, y, scale }): Node => ({
      ...plateNode(player, scale),
      id: `player-plate-${player.id}`,
      ...(hidden(`player-plate-${player.id}`, x, y - 4) ? { opacity: 0 } : {}),
      through: true,
      float: { to: 'screen', anchor: [0.5, 1], x, y: y - 4, z: 1 },
    }));
    const mark = this.markAt;
    if (!mark || mark.height < MARK.least || !this.offer) return plates;
    // Drawn at its own size, so its lines stay thin; in steps, so a body walking near draws it again only now and then.
    const side = Math.min(MARK.most, Math.round(mark.height / MARK.step) * MARK.step);
    const diamond: Node = {
      width: side,
      height: side,
      through: true,
      picture: { key: 'interact mark', source: { svg: DIAMOND.svg } },
      float: { to: 'screen', anchor: [0.5, 0.5], x: mark.x, y: mark.y, z: 1 },
    };
    return [diamond, ...plates];
  }
}

/** What a plate writes after its square, as it is laid: the name, and the guild's tag in brackets after it (none for a
 *  guest), and the Breach's Rewritten mark while the player bears it. */
export function plateWords({ plate, marked }: PlatedPlayer): string {
  const named = plate.name === '' ? [] : plate.tag === '' ? [plate.name] : [plate.name, `[${plate.tag}]`];
  return [...named, ...(marked ? [REWRITTEN_WORD] : [])].join(' ');
}

/** About how much room a player's plate takes at `scale`, as the plates are laid apart: the words are drawn whole at
 *  any distance, only the square shrinking; the title worn (its band) and a ship's name are lines under the name. */
export function plateBox(player: PlatedPlayer, scale: number): { readonly width: number; readonly height: number } {
  const lines = plateLines(player);
  const banded = titleOf(player.plate.title) !== null;
  return {
    width:
      (SIDE + 6) * scale + Math.max(...lines.map((line) => line.length * LETTER_PX), bandWidth(player.plate.title)),
    height:
      lines.length > 1
        ? Math.max(SIDE * scale, lines.length * LINE_PX + (banded ? bandHeight(1) - LINE_PX : 0))
        : SIDE * scale,
  };
}

/** A plate's lines as they are laid: its words, a line for the title's band, and the ship's name, as each shows. */
function plateLines(player: PlatedPlayer): string[] {
  // The title's band stands on a line of its own, its width its band's (`bandWidth`).
  const title = titleOf(player.plate.title) ? [''] : [];
  return [plateWords(player), ...title, ...(player.vessel ? [player.vessel] : [])];
}

/** A player's plate at `scale`: its square (or the bubble), their name and their guild's tag a shade fainter after it,
 *  in the company's colours or another's, the Breach's Rewritten mark after them while they bear it, and under them
 *  the name of the ship they sail, where it has one. */
export function plateNode(player: PlatedPlayer, scale: number): Node {
  const colours = player.company ? COLOURS.company : COLOURS.other;
  const side = Math.round(SIDE * scale);
  const { plate } = player;
  const square: Node = plate.menu
    ? {
        width: side,
        height: Math.round((side * 15) / 14),
        picture: {
          key: `bubble ${colours.fill}`,
          source: { svg: bubble(colours.fill, colours.edge) },
          pixel: { width: 14, height: 15 },
        },
        offset: [0, Math.round(side / 14)],
      }
    : {
        width: side,
        height: side,
        fill: colours.fill,
        outline: { width: 1, colour: colours.edge },
        alignX: 'center',
        alignY: 'center',
        children: [{ text: { words: String(plate.level), colour: levelInk(plate.level), edge: 'halo', wrap: false } }],
      };
  const gap = Math.round(5 * scale);
  const named: Child[] = [
    plate.name !== '' && { text: { words: plate.name, colour: colours.word, edge: 'halo', wrap: false } },
    plate.name !== '' &&
      plate.tag !== '' && {
        opacity: TAG_OPACITY,
        text: { words: `[${plate.tag}]`, colour: colours.word, edge: 'halo', wrap: false },
      },
    !!player.marked && { text: { words: REWRITTEN_WORD, colour: REWRITTEN, edge: 'halo', wrap: false } },
  ];
  const vessel: Node | false = Boolean(player.vessel) && {
    text: { words: player.vessel ?? '', colour: TONES.stoneHi, edge: 'halo', wrap: false },
  };
  // The title worn, under the name, in its band, as Destiny 2 shows one.
  const title = titleBand(player.plate.title, 1);
  return {
    direction: 'row',
    alignY: 'center',
    gap,
    children:
      vessel || title !== null
        ? [
            square,
            {
              direction: 'column',
              children: [{ direction: 'row', alignY: 'center', gap, children: named }, title, vessel],
            },
          ]
        : [square, ...named],
  };
}
