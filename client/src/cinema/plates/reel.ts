// A reel, the story's pictures: plate after plate of ink and wash, each panned and zoomed slowly from one framing to
// another, the next bleeding in as ink through wet paper, while one speaker's lines are typed and heard under them.
// This file is the reel's timing alone, a pure function of the seconds since it began: which plate shows, how far its
// pan has come, how far the next has bled in, which line is being typed, and the black it rises from and falls to. A
// plate is held past its own seconds until its lines are typed and heard. plateView.ts draws what this says.

/** Where a plate is seen from: the middle of the view as a share of the plate across and down, and the zoom, 1 the
 *  whole plate but its overscan. */
export type Framing = readonly [number, number, number];

export interface Plate {
  /** The drawer that draws it (pictures/pictures.ts). */
  readonly picture: string;
  readonly seed: number;
  /** How long it shows at least, seconds; longer while its lines are still being said. */
  readonly seconds: number;
  readonly from: Framing;
  readonly to: Framing;
  readonly lines: readonly string[];
}

export interface Reel {
  /** The speaker who tells it, a key of the cast. */
  readonly who: string;
  readonly plates: readonly Plate[];
  /** The scene it plays after, once that scene is said; and the scene said over it, its lines typed under its first
   *  plate in place of its own. */
  readonly after?: string;
  readonly over?: string;
}

/** How long one plate bleeds into the next, seconds. */
export const BLEED_S = 2.6;
/** How long the first plate takes to rise out of the black, and the last to fall back into it. */
export const FADE_S = 2;
/** The quiet on a plate once it has come before its first line is typed. */
export const LEAD_S = 0.7;
/** How long a typed line stands, heard, before the next is typed: one breath. */
export const LINE_GAP_S = 1.3;
/** How far past the view each plate is drawn, so the pan and the pen's boil never show its edge. */
export const OVERSCAN = 1.2;

const objectOf = (value: unknown, what: string): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${what} is not an object`);
  return value as Record<string, unknown>;
};

function framingOf(value: unknown, where: string): Framing {
  if (!Array.isArray(value) || value.length !== 3 || !value.every((part) => Number.isFinite(part)))
    throw new Error(`${where} is not [x, y, zoom]`);
  const [x, y, zoom] = value as [number, number, number];
  if (zoom <= 0) throw new Error(`${where}: its zoom is not above zero`);
  return [x, y, zoom];
}

function plateOf(value: unknown, where: string, pictures: ReadonlySet<string>): Plate {
  const { picture, seed, seconds, from, to, lines } = objectOf(value, where);
  if (typeof picture !== 'string' || !pictures.has(picture))
    throw new Error(`${where}: no drawer draws "${String(picture)}"`);
  if (!Number.isInteger(seed)) throw new Error(`${where} has no whole seed`);
  if (typeof seconds !== 'number' || !(seconds > 0)) throw new Error(`${where} lasts no seconds`);
  if (lines !== undefined && (!Array.isArray(lines) || !lines.every((line) => typeof line === 'string' && line)))
    throw new Error(`${where}: its lines are not words`);
  return {
    picture,
    seed: seed as number,
    seconds,
    from: framingOf(from, `${where}, from`),
    to: framingOf(to, `${where}, to`),
    lines: (lines as string[] | undefined) ?? [],
  };
}

/** The reels of a story file, `{ reels: { key: { who, plates } } }`, each plate's picture one of `pictures`; none
 *  where the file holds no reels. The dialogue check (crates/xtask) holds their lines to the rule. */
export function reelsOf(json: unknown, pictures: ReadonlySet<string>): Record<string, Reel> {
  const reels: Record<string, Reel> = {};
  const listed = objectOf(json, 'the story file').reels;
  for (const [key, value] of Object.entries(listed === undefined ? {} : objectOf(listed, 'the reels'))) {
    const { who, plates, after, over } = objectOf(value, `reel "${key}"`);
    if (typeof who !== 'string' || !who) throw new Error(`reel "${key}" is told by no one`);
    if (!Array.isArray(plates) || plates.length === 0) throw new Error(`reel "${key}" shows no plates`);
    for (const [name, scene] of Object.entries({ after, over }))
      if (scene !== undefined && (typeof scene !== 'string' || !scene))
        throw new Error(`reel "${key}": its "${name}" names no scene`);
    reels[key] = {
      who,
      plates: plates.map((plate, place) => plateOf(plate, `reel "${key}" plate ${place + 1}`, pictures)),
      ...(typeof after === 'string' && { after }),
      ...(typeof over === 'string' && { over }),
    };
  }
  return reels;
}

export interface TimedLine {
  readonly text: string;
  /** When it begins to be typed and when it is typed whole, seconds into the reel. */
  readonly start: number;
  readonly end: number;
}

export interface TimedPlate {
  /** When it begins to show (bleeding in, or rising from the black) and when it has bled away, seconds. */
  readonly open: number;
  readonly close: number;
  readonly lines: readonly TimedLine[];
}

export interface TimedReel {
  readonly plates: readonly TimedPlate[];
  readonly total: number;
}

/** Each plate's time and its lines': a plate opens as the bleed into it begins, its lines wait until it has come,
 *  each typed for `typed(line)` seconds (the dialogue's pace), and it is held until its lines are heard and its
 *  seconds are past, then bleeds into the next; the last is held `hold` seconds more before its fall, its drift
 *  spread over the whole, so it never halts mid-move. */
export function timeReel(reel: Reel, typed: (line: string) => number, hold = 0): TimedReel {
  const plates: TimedPlate[] = [];
  let open = 0;
  for (const [index, plate] of reel.plates.entries()) {
    const last = index === reel.plates.length - 1;
    let cursor = open + (index === 0 ? FADE_S : BLEED_S) + LEAD_S;
    const lines = plate.lines.map((text): TimedLine => {
      const start = cursor;
      const end = start + typed(text);
      cursor = end + LINE_GAP_S;
      return { text, start, end };
    });
    const heard = lines.length > 0 ? cursor : open;
    // Never shorter than coming in and bleeding out, so one bleed is over before the next begins.
    const close =
      Math.max(open + plate.seconds, heard + (last ? FADE_S : BLEED_S), open + 2 * BLEED_S) + (last ? hold : 0);
    plates.push({ open, close, lines });
    open = close - BLEED_S;
  }
  return { plates, total: plates.at(-1)?.close ?? 0 };
}

/** What a reel shows at a moment. */
export interface ReelMoment {
  /** The plate shown, and the one bleeding into it, or null. */
  readonly plate: number;
  readonly next: number | null;
  /** How far the next has bled in, 0 to 1. */
  readonly bleed: number;
  /** How far each has come from its first framing to its last, eased, 0 to 1. */
  readonly pan: number;
  readonly nextPan: number;
  /** The line being typed or standing typed, and how long since it began. */
  readonly line: { readonly text: string; readonly start: number; readonly seconds: number } | null;
  /** How black the view is: rising from it at the start, falling into it at the end. */
  readonly black: number;
  readonly done: boolean;
}

const clamped = (share: number) => Math.min(1, Math.max(0, share));
/** Slow out of rest and slow into it. */
const eased = (share: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamped(share));
const panOf = (plate: TimedPlate, time: number) => eased((time - plate.open) / (plate.close - plate.open));

/** What `timed` shows `time` seconds in. */
export function reelAt(timed: TimedReel, time: number): ReelMoment {
  const { plates, total } = timed;
  const index = Math.max(
    0,
    plates.findLastIndex((plate, place) => place === 0 || time >= plate.open + BLEED_S),
  );
  const plate = plates[index];
  const following = plates[index + 1];
  const bleeding = following !== undefined && time >= following.open;
  const line = plate?.lines.find((each) => time >= each.start && time < each.end + LINE_GAP_S);
  const black = Math.max(1 - eased(time / FADE_S), eased((time - (total - FADE_S)) / FADE_S));
  return {
    plate: index,
    next: bleeding ? index + 1 : null,
    bleed: bleeding && following ? clamped((time - following.open) / BLEED_S) : 0,
    pan: plate ? panOf(plate, time) : 0,
    nextPan: bleeding && following ? panOf(following, time) : 0,
    line: line ? { text: line.text, start: line.start, seconds: time - line.start } : null,
    black,
    done: time >= total,
  };
}

/** The part of a plate the view shows, as shares of it, `[left, top, width, height]`: the view's own shape at
 *  `framing`'s zoom, its middle at the framing's, held inside the plate. `overscan` is how far past the view the plate
 *  is drawn; `plateShape` and `viewShape` are each width over height. */
export function viewRect(
  framing: Framing,
  overscan: number,
  plateShape: number,
  viewShape: number,
): readonly [number, number, number, number] {
  const [x, y, zoom] = framing;
  const [fitWide, fitTall] = viewShape >= plateShape ? [1, plateShape / viewShape] : [viewShape / plateShape, 1];
  const shrink = Math.max(1, overscan * zoom);
  const [wide, tall] = [fitWide / shrink, fitTall / shrink];
  const left = Math.min(1 - wide, Math.max(0, x - wide / 2));
  const top = Math.min(1 - tall, Math.max(0, y - tall / 2));
  return [left, top, wide, tall];
}

/** Between two framings, `share` of the way. */
export const framingAt = (plate: Plate, share: number): Framing => [
  plate.from[0] + (plate.to[0] - plate.from[0]) * share,
  plate.from[1] + (plate.to[1] - plate.from[1]) * share,
  plate.from[2] + (plate.to[2] - plate.from[2]) * share,
];

/** A reel's clock: stepped by each frame, or skipped to its end. */
export class ReelClock {
  private readonly timed: TimedReel;
  private time = 0;

  constructor(timed: TimedReel) {
    this.timed = timed;
  }

  step(seconds: number): void {
    this.time = Math.min(this.timed.total, this.time + Math.max(0, seconds));
  }

  skip(): void {
    this.time = this.timed.total;
  }

  get now(): ReelMoment {
    return reelAt(this.timed, this.time);
  }

  /** The moment `seconds` on from now, the clock left where it is. */
  ahead(seconds: number): ReelMoment {
    return reelAt(this.timed, Math.min(this.timed.total, this.time + Math.max(0, seconds)));
  }

  get done(): boolean {
    return this.time >= this.timed.total;
  }
}
