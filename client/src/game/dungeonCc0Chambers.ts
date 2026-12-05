// The owner's CC0 picks worn by a hand-built chamber's pieces (`dungeonChambers.ts` draws a chamber), each over a
// piece the rules lay, scaled whole into its box, turned to the side it faces and kept inside it: the chapel's altar
// and its candlesticks, the great pit's carts, winch and lanterns and the hoist hanging where its cage hangs, and the
// sunken ship's lantern. What a piece draws besides (a candle's flame, a lantern's post or beam, a rope up to the great
// wheel) is drawn as before; a piece with no pick, or one the pack lacks, is drawn as before whole.
import type { MeshBuilder } from '../models/model.ts';
import {
  type Cc0,
  cc0Back,
  cc0Fit,
  cc0Lay,
  cc0Module,
  cc0Pictures,
  cc0Point,
  cc0Ways,
  type Point,
} from './dungeonCc0.ts';
import type { ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { pointAt, seenOf } from './dungeonChamberShapes.ts';
import type { Box } from './dungeonLayout.ts';
import type { ModuleMesh } from './dungeonModules.ts';
import { sideWay } from './dungeonShapes.ts';

/** How high a lantern stands on its post's head, and how far one hangs under its hook (m), as the page's own lanterns
 *  stand and hang there (`digLantern`). */
const CC0_CHAMBER_LANTERN = { stands: 0.4, hangs: 0.55 } as const;
/** How high the covered well's axle runs over its foot (its own metres): the winch's rope leaves it. */
const CC0_CHAMBER_AXLE = 2.3;

/** A chamber piece's pick: its module, the part of the piece's box it fills (all of it where none is given), whether
 *  it hangs from that part's top, and the point of it (its own metres) the rest of the piece goes on from. */
interface ChamberPick {
  readonly module: string;
  readonly part?: (box: Box) => Box;
  readonly hang?: boolean;
  readonly from?: (module: ModuleMesh) => Point;
}

/** Each piece's pick, by its kind: the altar's candles stand on its top and the winch's rope leaves the well's front
 *  at its axle. The pews, the headframe and the hull wear none: whole in their boxes, their picks would not read as
 *  them. */
const CC0_CHAMBER_PICKS: Readonly<Record<string, ChamberPick>> = {
  altar: { module: 'cc0.chapel.altar', from: (module) => [0, 0, module.bounds[5]] },
  cart: { module: 'cc0.mine.cart' },
  winch: { module: 'cc0.mine.winch', from: (module) => [0, module.bounds[1], CC0_CHAMBER_AXLE] },
  cage: { module: 'cc0.mine.hoist', hang: true },
  post: {
    module: 'cc0.mine.lantern',
    part: ([minX, minY, maxX, maxY, , top]) => [minX, minY, maxX, maxY, top - CC0_CHAMBER_LANTERN.stands, top],
  },
  lantern: {
    module: 'cc0.mine.lantern',
    part: ([minX, minY, maxX, maxY, bottom]) => [minX, minY, maxX, maxY, bottom, bottom + CC0_CHAMBER_LANTERN.hangs],
    hang: true,
  },
};

/** A chamber's piece as its pick, its front to the side the piece faces, in `stone` (a set and its record) and the
 *  climate's timber; where the rest of the piece goes on from. Null, laying nothing, for a piece with no pick or a
 *  pack that lacks it. */
export function cc0ChamberPick(
  mesh: MeshBuilder,
  cc0: Cc0 | null,
  piece: ChamberPieceLaid,
  stone: readonly [number, number],
): Point | null {
  const pick = CC0_CHAMBER_PICKS[piece.kind];
  const module = cc0Module(cc0, pick?.module ?? '');
  if (!cc0 || !pick || !module) return null;
  const [east, south] = sideWay(piece.facing);
  const ways = cc0Ways(cc0Back([east, south, 0]));
  const laid = cc0Fit(module, pick.part?.(piece.box) ?? piece.box, ways, pick.hang ? { hang: true } : {});
  cc0Lay(mesh, module, laid, cc0Pictures(cc0, { set: stone[0], wall: stone[1] }));
  return cc0Point(laid, pick.from?.(module) ?? [0, 0, 0]);
}

/** The candlestick's three wicks' tips, its middle one the tallest (`cc0.candles`, its own metres). */
const CC0_CHAMBER_WICKS: readonly Point[] = [
  [-0.2, 0, 0.378],
  [0, 0, 0.517],
  [0.19, 0, 0.377],
];
/** The altar's candles' lights (crates/dungeon/src/chamber_pieces.rs): how far each end's stands from the altar's
 *  middle along it and over its box's top; and how far along the altar and across it a candlestick may reach (m). */
const CC0_CHAMBER_CANDLES = { side: 0.7, over: 0.15, along: 0.2, across: 0.3 } as const;

/** The chapel's altar's candles as a candlestick at each end (`cc0.candles`), standing on the altar's pick at `foot`,
 *  scaled whole so its tallest wick reaches its end's light, its front to the nave; where each wick's flame burns.
 *  Null, laying nothing, while the pack lacks it. */
export function cc0ChamberCandles(
  mesh: MeshBuilder,
  cc0: Cc0 | null,
  altar: ChamberPieceLaid,
  foot: number,
): Point[] | null {
  const module = cc0Module(cc0, 'cc0.candles');
  if (!cc0 || !module) return null;
  const seen = seenOf(altar);
  const { side, over, along, across } = CC0_CHAMBER_CANDLES;
  const ways = cc0Ways(cc0Back(seen.ahead));
  return [-side, side].flatMap((end) => {
    const [one, two] = [pointAt(seen, -across, end - along, 0), pointAt(seen, across, end + along, 0)];
    const box: Box = [
      Math.min(one[0], two[0]),
      Math.min(one[1], two[1]),
      Math.max(one[0], two[0]),
      Math.max(one[1], two[1]),
      foot,
      seen.top + over,
    ];
    const laid = cc0Fit(module, box, ways);
    cc0Lay(mesh, module, laid, cc0Pictures(cc0, { set: 0, wall: 0 }));
    return CC0_CHAMBER_WICKS.map((wick) => cc0Point(laid, wick));
  });
}
