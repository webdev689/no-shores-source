// The life skills' tools in the right hand, as the forge draws them in first person (`fptools.py`): each tool's rest,
// and its blow or its work, a record of frames sharing one canvas. A blow's frames run as a weapon's strike does,
// landing on the hit frame; the sickle's reap runs there and back while it is held.
import type { FrameSource, Picture } from './fpFrames.ts';
import { atOwnPlace } from './fpPlaces.ts';
import type { Wanted } from './fpWanted.ts';
import { HIT_FRAME, STRIKE_PACE, pacedStep } from './weaponMachine.ts';

export type Tool = 'woodaxe' | 'pickaxe' | 'sickle' | 'rod';

/** A tool in the right hand this frame: how far through a blow it is (0 to 1; null at rest), how long the sickle has
 *  reaped (seconds; null while it does not), and how far a landed blow dips the hands, design pixels. */
export interface ToolHeld {
  readonly tool: Tool;
  readonly strike: number | null;
  readonly reaping: number | null;
  readonly dip: number;
}

/**
 * Each tool's records as the forge publishes them (`@art/tools/<tool>/<record>-<frame>.png`): its frames, and where
 * the record's canvas lies on the 320 by 200 design screen. The Wood-Axe's and the Pick-Axe's lie where their frames'
 * texels best cover the battleaxe's and the warhammer's of the same pose, which the forge fits them to; the Sickle's
 * where its handle's foot meets the grip the forge keys, and the Rod's where its tip meets the tip it keys.
 */
// shortcut: placed by matching the published frames, since the forge's tools frames.json is not published; read
// its `rect`s instead once it is.
export const TOOL_RECORDS: Readonly<
  Record<Tool, Readonly<Record<string, { readonly frames: number; readonly at: readonly [number, number] }>>>
> = {
  woodaxe: { Idle: { frames: 1, at: [250, 68] }, StrikeDownRight: { frames: 5, at: [-53, 50] } },
  pickaxe: { Idle: { frames: 1, at: [-24, 59] }, StrikeDown: { frames: 5, at: [162, -64] } },
  sickle: { Idle: { frames: 1, at: [180, 52] }, Reap: { frames: 5, at: [150, 64] } },
  rod: { Idle: { frames: 1, at: [210, 20] } },
};

/** The record each striking tool's blow plays. */
const STRIKES: Partial<Record<Tool, string>> = { woodaxe: 'StrikeDownRight', pickaxe: 'StrikeDown' };
const STRIKE_FRAMES = 5;
/** A blow's frames step by this share of its swing: paced as a weapon's strike, its last frame ending the swing. */
const STRIKE_TICK = 1 / (HIT_FRAME * (1 + STRIKE_PACE.recover));
/** How far through a tool's blow it lands: on the hit frame, as a weapon's does. */
export const TOOL_LANDS = HIT_FRAME * STRIKE_TICK;
/** The sickle's reap steps a frame this often, out and back. */
const REAP_STEP = 0.08;
const REAP_FRAMES = 5;

/** A tool's frame by its record and number. */
export const toolPath = (tool: Tool, record: string, frame: number) => `@art/tools/${tool}/${record}-${frame}.png`;

/** The record and frame a tool shows: its blow's while one runs, the reap's while the sickle reaps, else its rest. */
export function toolFrame(held: ToolHeld): { readonly record: string; readonly frame: number } {
  const strike = STRIKES[held.tool];
  const step = strike && held.strike !== null ? pacedStep(held.strike, STRIKE_TICK, STRIKE_FRAMES) : null;
  if (strike && step !== null) return { record: strike, frame: step };
  if (held.tool === 'sickle' && held.reaping !== null) {
    const beat = Math.floor(held.reaping / REAP_STEP) % (2 * REAP_FRAMES - 2);
    return { record: 'Reap', frame: beat < REAP_FRAMES ? beat : 2 * REAP_FRAMES - 2 - beat };
  }
  return { record: 'Idle', frame: 0 };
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

/** A tool's frame as wanted on the screen, dropped `drop` design pixels and dipped by its blow. */
function wantedAt(source: FrameSource, tool: Tool, record: string, frame: number, drop: number): Wanted {
  return {
    key: `tool|${tool}|${record}-${frame}`,
    ask: () => toolPicture(source, tool, record, frame),
    place: atOwnPlace(false, drop),
  };
}

/** The tool in hand as the first person shows it now. */
export function toolWanted(source: FrameSource, held: ToolHeld, drop: number): Wanted {
  const { record, frame } = toolFrame(held);
  return wantedAt(source, held.tool, record, frame, drop + held.dip);
}

/** Every frame a tool shows, asked for ahead so its first blow shows from its first frame. */
export function toolAhead(source: FrameSource, tool: Tool): Wanted[] {
  return Object.entries(TOOL_RECORDS[tool]).flatMap(([record, { frames }]) =>
    Array.from({ length: frames }, (_unused, frame) => wantedAt(source, tool, record, frame, 0)),
  );
}
