// A patrol zone's landing zones, chosen on its map as its island tile opens it, in the tiles' place: the held map's
// own map of the zone on its parchment, with no table and none of its marks but the landing zones, each named; a
// click on one, or Enter on the one lit, lands there (the decisions "The Saltgrass Downs Plays as Destiny 2's EDZ,
// Its Three Landing Zones Spread Across It" and "The Landing Zones' Map Is the Held Map, and No Dungeon Stands on a
// Road").
import { PHONE } from '../player/phone.ts';
import {
  onParchment,
  paintZoneMap,
  PARCHMENT_WIDE,
  type SheetZone,
  zoneInk,
  zoneRing,
  zoneView,
} from '../heldmap/zoneMap.ts';
import type { LandSheet } from '../heldmap/landSheet.ts';
import { TONES } from '../plus/tones.ts';
import type { Node } from '../ui/node.ts';
import { safeSizeOf } from '../ui/safeArea.ts';
import type { Interface } from '../ui/ui.ts';
import { noKey, withKey } from './controls.ts';
import { DIM } from './hudPieces.ts';
import { hudPress, said } from './hudParts.ts';
import type { NodeInfo } from './worldData.ts';

/** Where the panel stands, as the tiles do (in from each side, under the place's name), the room it leaves under the
 *  map for its words and presses, and the parchment's widest, pixels. */
const ROOM = { side: 24, top: 104, foot: 190, widest: 960 } as const;
/** A landing zone's press across, pixels. */
const MARK_PX = 30;

/** What the landing zones' panel does: light a zone for Enter, land at one, and close it back to the tiles. */
export interface ZoneActs {
  readonly choose: (zone: number) => void;
  readonly land: (zone: number) => void;
  readonly close: () => void;
}

/** What the zone's map is painted from: the land's sheet of the zone, as the held map reads it, whether off the
 *  land's exact ground yet, and the held map's parchment once it has come. */
export interface ZoneArt {
  readonly sheet: LandSheet;
  readonly exact: boolean;
  readonly parchment: OffscreenCanvas | null;
}

/** Whether a node is landed at from its map, at one of its landing zones: a patrol zone with more than one. */
export const landsByMap = (node: Pick<NodeInfo, 'landings'> | undefined): boolean => (node?.landings?.length ?? 0) > 1;

/** The fonts' loading now, in the game's worker or a page, so the map is painted again once its face has come. */
const fontsNow = () => {
  const fonts = (globalThis as { fonts?: FontFaceSet }).fonts ?? globalThis.document?.fonts;
  return fonts?.status ?? 'loaded';
};

/** The parchment's size, pixels: as wide as the screen leaves room for, up to `ROOM.widest`, and short enough to
 *  leave room for its words and presses. */
function parchmentSize(ui: Interface): { readonly width: number; readonly height: number } {
  // Within a phone's safe area, where the choice is laid.
  const room = safeSizeOf(ui.size, ui.safe);
  const wide = Math.max(160, Math.min(ROOM.widest, room.width - 2 * ROOM.side - 40));
  const tall = Math.max(120, room.height - ROOM.top - ROOM.foot);
  const width = Math.min(wide, tall * PARCHMENT_WIDE);
  return { width: Math.round(width), height: Math.round(width / PARCHMENT_WIDE) };
}

/** The zone's map over the view: its name, the held map's map of it with a press at each landing zone and a ring
 *  round the one `lit`, and the presses to land there and to go back to the tiles. */
export function landingsNode(ui: Interface, node: NodeInfo, art: ZoneArt, lit: number, acts: ZoneActs): Node {
  const { sheet, exact, parchment } = art;
  const zones: SheetZone[] = (node.landings ?? []).map((zone) => ({
    name: zone.name,
    at: [zone.at[0] - sheet.origin[0], zone.at[1] - sheet.origin[1]],
  }));
  const { width, height } = parchmentSize(ui);
  const ink = zoneInk(width, height);
  const view = zoneView(sheet, ink);
  const keyed = ui.keyFocused && zones.some((_zone, number) => ui.focused(`landing-zone:${number}`));
  const presses = zones.map((zone, number): Node => {
    const id = `landing-zone:${number}`;
    if (ui.clicked(id) || (ui.focused(id) && !ui.keyFocused)) ui.focusOn(null);
    if (ui.clicked(id)) acts.land(number);
    if ((keyed ? ui.focused(id) : ui.hovered(id)) && number !== lit) acts.choose(number);
    const [x, y] = onParchment(view, ink, zone.at);
    return {
      id,
      press: true,
      label: `${zone.name}. Land here`,
      width: MARK_PX,
      height: MARK_PX,
      float: { to: 'parent', x: Math.round(x - MARK_PX / 2), y: Math.round(y - MARK_PX / 2) },
    };
  });
  const read = `${exact ? 'exact' : 'near'} ${parchment ? 'parchment' : 'paper'} ${fontsNow()}`;
  const key = `landing zones ${node.id} ${width}x${height} ${read}`;
  const draw = (context: OffscreenCanvasRenderingContext2D, across: number, down: number) =>
    paintZoneMap(context, { width: across, height: down }, { width, height }, [sheet, zones], parchment);
  // The lit zone's ring, under the presses, so the map is painted once whichever zone is lit.
  const ring = zoneRing(ink);
  const litAt = zones[lit] && onParchment(view, ink, zones[lit].at);
  const ringed: Node[] = litAt
    ? [
        {
          width: ring.side,
          height: ring.side,
          float: { to: 'parent', x: Math.round(litAt[0] - ring.side / 2), y: Math.round(litAt[1] - ring.side / 2) },
          picture: {
            key: `landing zone ring ${ring.side}`,
            source: { draw: (context, across) => ring.paint(context, across) },
          },
        },
      ]
    : [];
  return {
    id: 'landings-panel',
    solid: true,
    modal: true,
    label: `${node.name}. Choose where to land`,
    float: { to: 'safe', at: [0.5, 0], anchor: [0.5, 0], y: ROOM.top },
    direction: 'column',
    gap: 14,
    padding: 20,
    fill: 'rgba(10,14,22,0.94)',
    outline: { width: 1, colour: 'rgba(192,138,62,0.45)' },
    children: [
      said(node.name, { size: 2, colour: TONES.brass }),
      said('Choose where to land', { colour: DIM }),
      { width, height, children: [{ width, height, picture: { key, source: { draw } } }, ...ringed, ...presses] },
      {
        width: 'grow',
        gap: 14,
        alignY: 'center',
        children: [
          { width: 'grow' },
          hudPress(ui, 'landings-land', withKey('Land', 'confirm'), () => acts.land(lit)),
          hudPress(ui, 'landings-back', PHONE.on ? 'Back' : `Back  ${noKey()}`, acts.close),
        ],
      },
    ],
  };
}
