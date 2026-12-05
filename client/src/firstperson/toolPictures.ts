// The life skills' tools in the right hand, as the forge draws them in first person (`fptools.py`): each tool's rest,
// and its blow, a record of frames sharing one canvas. The axe's and the pick's blow run as a weapon's strike does,
// landing on the hit frame; the sickle's reap runs once through its frames over each plant. While a blow is under way
// the tool is moved onto the point it was aimed at, so it works the thing itself. The rod shows the frame its line's
// state names (`rodFrames.ts`).
import type { FrameSource, Picture } from './fpFrames.ts';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from './fpMotion.ts';
import { atOwnPlace } from './fpPlaces.ts';
import type { Wanted } from './fpWanted.ts';
import { HIT_FRAME, STRIKE_PACE, pacedStep } from './weaponMachine.ts';

export type Tool = 'woodaxe' | 'pickaxe' | 'sickle' | 'rod';

/** Where a blow was aimed, as the look sees it: how far right of the look and up, over how far ahead it is. */
export type ToolMark = readonly [number, number];

/** A tool in the right hand this frame: how far through a blow or a reap it is (0 to 1; null at rest), how far a
 *  landed blow dips the hands (design pixels), where the blow under way was aimed (none at rest), and the record and
 *  frame it shows where its act names one (the rod's line) rather than a blow's. */
export interface ToolHeld {
  readonly tool: Tool;
  readonly strike: number | null;
  readonly dip: number;
  readonly mark: ToolMark | null;
  readonly pose?: { readonly record: string; readonly frame: number };
}

/** The view the tool is seen through: its vertical field (radians; 0 for none known) and its width over its height. */
export interface ToolLens {
  readonly fov: number;
  readonly aspect: number;
}

/**
 * Each tool's records as the forge publishes them (`@art/tools/<tool>/<record>-<frame>.png`): its frames, and where
 * the record's canvas lies on the 320 by 200 design screen. The Wood-Axe's and the Pick-Axe's lie where their frames'
 * texels best cover the battleaxe's and the warhammer's of the same pose, which the forge fits them to; the Sickle's
 * where its handle's foot meets the grip the forge keys. The Rod's records run off the screen's foot as far as the
 * forge draws past it (64 texels), and lie across where each frame's grip meets the hand it keys (specs/ROD-fit.json
 * `base`): every frame of a record lands within a texel of that one place.
 */
// shortcut: placed by matching the published frames, since the forge's tools frames.json is not published; read
// its `rect`s instead once it is.
export const TOOL_RECORDS: Readonly<
  Record<Tool, Readonly<Record<string, { readonly frames: number; readonly at: readonly [number, number] }>>>
> = {
  woodaxe: { Idle: { frames: 1, at: [250, 68] }, StrikeDownRight: { frames: 5, at: [-53, 50] } },
  pickaxe: { Idle: { frames: 1, at: [-24, 59] }, StrikeDown: { frames: 5, at: [162, -64] } },
  sickle: { Idle: { frames: 1, at: [180, 52] }, Reap: { frames: 5, at: [150, 64] } },
  rod: {
    Idle: { frames: 1, at: [202, 23] },
    Wind: { frames: 4, at: [235, -40] },
    Fly: { frames: 4, at: [155, -20] },
    Wait: { frames: 2, at: [150, 88] },
    Tug: { frames: 3, at: [110, 119] },
    Haul: { frames: 4, at: [99, 78] },
  },
};

/** The record each tool's blow plays. */
const BLOWS: Partial<Record<Tool, string>> = { woodaxe: 'StrikeDownRight', pickaxe: 'StrikeDown', sickle: 'Reap' };
const BLOW_FRAMES = 5;
/** A strike's frames step by this share of its swing: paced as a weapon's strike, its last frame ending the swing. */
const STRIKE_TICK = 1 / (HIT_FRAME * (1 + STRIKE_PACE.recover));
/** How far through a tool's blow it lands: on the hit frame, as a weapon's does. */
export const TOOL_LANDS = HIT_FRAME * STRIKE_TICK;
/** How far a tool is moved onto its mark, design pixels each way: the forge draws its frames that far past the
 *  screen's edges, so a moved frame never shows a cut edge. */
export const TOOL_REACH = 64;

/** A tool's frame by its record and number. */
export const toolPath = (tool: Tool, record: string, frame: number) => `@art/tools/${tool}/${record}-${frame}.png`;

/** The record and frame a tool shows: the one its act names, else its blow's while one runs (the sickle's reap once
 *  through), else its rest. */
export function toolFrame(held: ToolHeld): { readonly record: string; readonly frame: number } {
  if (held.pose) return held.pose;
  const blow = BLOWS[held.tool];
  if (!blow || held.strike === null) return { record: 'Idle', frame: 0 };
  if (held.tool === 'sickle')
    return { record: blow, frame: Math.min(BLOW_FRAMES - 1, Math.floor(held.strike * BLOW_FRAMES)) };
  const step = pacedStep(held.strike, STRIKE_TICK, BLOW_FRAMES);
  return step === null ? { record: 'Idle', frame: 0 } : { record: blow, frame: step };
}

/**
 * How far the tool is moved this frame, design pixels right and down: by how far its mark stands off the crosshair
 * through `lens`, at most TOOL_REACH each way, while a blow is under way; none at rest or with no lens known.
 */
// shortcut: the published frames carry no working points, so a blow is taken to land where a weapon's of the same
// pose does, on the crosshair, and is moved by its mark's offset; read each frame's point once frames.json is out.
export function toolShift(held: ToolHeld, lens: ToolLens): readonly [number, number] {
  if (!held.mark || held.strike === null || !(lens.fov > 0)) return [0, 0];
  const tall = Math.tan(lens.fov / 2);
  const reach = (offset: number) => Math.max(-TOOL_REACH, Math.min(TOOL_REACH, offset)) + 0;
  return [
    reach((held.mark[0] / (tall * lens.aspect)) * (DESIGN_WIDTH / 2)),
    reach((-held.mark[1] / tall) * (DESIGN_HEIGHT / 2)),
  ];
}

/** A tool's frame on Daggerfall's colours, at its record's place; null where the forge has not published it. */
export async function toolPicture(
  source: FrameSource,
  tool: Tool,
  record: string,
  frame: number,
): Promise<Picture | null> {
  const place = TOOL_RECORDS[tool][record]?.at;
  const strip = place ? await source.strip(toolPath(tool, record, frame)) : null;
  if (!place || !strip) return null;
  return { width: strip.width, height: strip.height, pixels: source.painter.paint(strip, null), at: place };
}

/** A tool's frame as wanted on the screen, dropped `drop` design pixels and moved `across`. */
function wantedAt(source: FrameSource, tool: Tool, record: string, frame: number, drop: number, across = 0): Wanted {
  return {
    key: `tool|${tool}|${record}-${frame}`,
    ask: () => toolPicture(source, tool, record, frame),
    place: atOwnPlace(false, drop, 0, across),
  };
}

/** The tool in hand as the first person shows it now through `lens`: dipped by its blow and moved onto its mark. */
export function toolWanted(source: FrameSource, held: ToolHeld, drop: number, lens: ToolLens): Wanted {
  const { record, frame } = toolFrame(held);
  const [across, down] = toolShift(held, lens);
  return wantedAt(source, held.tool, record, frame, drop + held.dip + down, across);
}

/** Every frame a tool shows, asked for ahead so its first blow shows from its first frame. */
export function toolAhead(source: FrameSource, tool: Tool): Wanted[] {
  return Object.entries(TOOL_RECORDS[tool]).flatMap(([record, { frames }]) =>
    Array.from({ length: frames }, (_unused, frame) => wantedAt(source, tool, record, frame, 0)),
  );
}
