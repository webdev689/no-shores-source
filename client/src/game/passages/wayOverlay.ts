// What the way between places lays over the view while it plays, drawn by the game: the letterbox closing in with a
// brass hairline at its edges; over the island every place of the web a small diamond (a lamp's a larger brass one),
// the way come as a pale stitched track, the leg being taken in gold with a glow behind it and a bright spark at its
// head, the place gone to ringed and, once reached, sending out ripples while the place comes; its name low in the
// view, coming up into place, over a passage zone's depth on the dive's track; and the dip to black between the
// island and the place. With motion reduced nothing pulses, ripples or slides.
import type { Point2, Vec3 } from '../../overworld/ground.ts';
import { motionReduced } from '../../plus/kit.ts';
import type { Child, Node } from '../../ui/node.ts';
import { INK, sizesOf } from '../gearNodes.ts';
import { depthTrack, Pen, ruleNode, type Spot } from './passageMarks.ts';
import { BARS_SHARE, dotsOnScreen, LEG_DOTS, TITLE_OVER_PX, type WayFrame } from './passageWay.ts';

/** A place on the island the way marks: where it stands, and whether it is a lamp's. */
export interface WayMark {
  readonly at: Point2;
  readonly lamp: boolean;
}

/** The place gone to as the way names it: a short line over its name ("Depth 7"), or none, and its name; and for a
 *  passage zone, its depth in the dive and the lamps lit this week, drawn as the dive's track under the name. */
export interface WayTitle {
  readonly kicker: string | null;
  readonly name: string;
  readonly depth?: { readonly at: number; readonly lit: readonly number[] };
}

/** What the way's overlay is drawn from besides its frame: the places it marks, the place gone to's name, and where on
 *  the island the leg ends. */
export interface WayShown {
  readonly marks: readonly WayMark[];
  readonly title: WayTitle | null;
  readonly goal?: Vec3;
}

/** How often the place gone to sends out a ripple once the leg reaches it, how far out it runs and how long the
 *  head's spark takes to breathe, seconds and CSS pixels. */
const RIPPLE_S = 1.1;
const RIPPLE_PX = 22;
const BREATH_S = 0.9;
/** The title's rise into place, CSS pixels, and how wide its rule stands at most. */
const TITLE_RISE_PX = 10;
const RULE_PX = 360;

const INKS = {
  bar: '#030405',
  hairline: 'rgba(192,138,62,0.45)',
  shade: 'rgba(5,6,8,0.6)',
  place: 'rgba(239,232,214,0.62)',
  lamp: INK.brass,
  track: 'rgba(239,232,214,0.85)',
  glow: 'rgba(243,207,134,0.2)',
  leg: INK.brassLit,
  spark: '#fff4d8',
  name: '#f6e6c0',
  nameEdge: '#0b0906',
} as const;

/** The places of the web, the tracks and the leg's spark over the island, in the frame's shot. */
function islandDrawing(frame: WayFrame, view: { readonly width: number; readonly height: number }, shown: WayShown) {
  const still = motionReduced();
  const onView = (points: readonly Vec3[]): Spot[] =>
    dotsOnScreen(
      frame.shot,
      view,
      points.map((point) => ({ at: point, taking: false })),
    ).map(({ x, y }) => [x, y] as const);
  const marks = shown.marks.map((mark) => ({ ...mark, spot: onView([[mark.at[0], mark.at[1], 0]])[0] }));
  const come = onView(frame.dots.filter((dot) => !dot.taking).map((dot) => dot.at));
  // The leg as drawn: from the place left through each dot already passed to the spark at its head.
  const passed = frame.dots.filter((dot, index, all) => {
    if (!dot.taking) return false;
    const taken = index - all.findIndex((each) => each.taking) + 1;
    return taken / LEG_DOTS <= frame.drawn + 1e-9;
  });
  const leg = onView([...passed.map((dot) => dot.at), ...(frame.head ? [frame.head] : [])]);
  const start = come.at(-1);
  const legLine = start ? [start, ...leg] : leg;
  const [goal] = shown.goal ? onView([shown.goal]) : [];
  return (pen: Pen): void => {
    for (const { lamp, spot } of marks) {
      if (!spot) continue;
      pen.diamond(spot, lamp ? 11 : 8, INKS.shade);
      pen.diamond(spot, lamp ? 8 : 5, lamp ? INKS.lamp : INKS.place);
    }
    // The way come, stitched: a dash between each two of its dots, over a shade so it reads on any ground.
    come.forEach((spot, index) => {
      const next = come[index + 1];
      if (!next) return;
      const dash = (share: number): Spot => [
        spot[0] + (next[0] - spot[0]) * share,
        spot[1] + (next[1] - spot[1]) * share,
      ];
      pen.line(dash(0.2), dash(0.8), 4, INKS.shade);
      pen.line(dash(0.2), dash(0.8), 2, INKS.track);
    });
    legLine.forEach((spot, index) => {
      const next = legLine[index + 1];
      if (next) pen.line(spot, next, 9, INKS.glow);
    });
    legLine.forEach((spot, index) => {
      const next = legLine[index + 1];
      if (!next) return;
      pen.line(spot, next, 4, INKS.shade);
      pen.line(spot, next, 2, INKS.leg);
    });
    if (goal) {
      const breath = still ? 0 : 0.5 + 0.5 * Math.sin((frame.over / BREATH_S) * Math.PI * 2);
      pen.ringed(goal, 16 + 2 * breath, 4, INKS.shade);
      pen.ringed(goal, 16 + 2 * breath, 2, INKS.leg);
      // Once the leg has reached it, ripples run out from it while the place comes.
      if (!still && frame.drawn >= 1)
        for (const lag of [0, 0.5]) {
          const age = (((frame.over / RIPPLE_S + lag) % 1) + 1) % 1;
          pen.ringed(goal, 16 + RIPPLE_PX * age, 1.5, INKS.leg, 0.7 * (1 - age));
        }
    }
    const head = leg.at(-1);
    if (head && frame.head && frame.drawn < 1) {
      const breath = still ? 1 : 0.75 + 0.25 * Math.sin((frame.over / BREATH_S) * Math.PI * 2);
      pen.diamond(head, 18 * breath, INKS.glow);
      pen.diamond(head, 9, INKS.shade);
      pen.diamond(head, 6, INKS.spark);
    }
  };
}

/** The letterbox's bars, closed `share` of the way, each with a brass hairline along its inner edge. */
function barNodes(share: number, view: { readonly width: number; readonly height: number }): Child[] {
  const tall = Math.round(view.height * BARS_SHARE * share);
  if (tall <= 0) return [];
  const bar = (top: boolean): Node => ({
    width: view.width,
    height: tall,
    fill: INKS.bar,
    direction: 'column',
    alignY: top ? 'end' : 'start',
    float: { to: 'screen', at: [0, top ? 0 : 1], anchor: [0, top ? 0 : 1], z: 1 },
    children: [{ width: 'grow', height: 1, fill: INKS.hairline }],
  });
  return [bar(true), bar(false)];
}

/** The place gone to's name low in the view, over the lower bar and the dip: its short line in brass, its name in
 *  pale gold capitals spaced wide, a rule under them; rising in as it comes, and fading where it stands as it goes
 *  (`going`). */
function titleNode(
  title: WayTitle,
  titled: number,
  view: { readonly width: number; readonly height: number },
  going: boolean,
): Node {
  const size = sizesOf(view.width, view.height, 1).label;
  const named = size + 1;
  const rise = motionReduced() || going ? 0 : (1 - titled) * TITLE_RISE_PX;
  const over = Math.round(view.height * BARS_SHARE) + TITLE_OVER_PX;
  return {
    id: 'way-title',
    label: title.kicker ? `${title.kicker}. ${title.name}` : title.name,
    direction: 'column',
    alignX: 'center',
    gap: 6,
    maxWidth: view.width - 32,
    opacity: titled,
    offset: [0, rise],
    float: { to: 'screen', at: [0.5, 1], anchor: [0.5, 1], y: -over, z: 4 },
    children: [
      title.kicker
        ? { text: { words: title.kicker.toUpperCase(), size, colour: INK.brass, tracking: 4, wrap: false } }
        : null,
      {
        text: {
          words: title.name.toUpperCase(),
          size: named,
          colour: INKS.name,
          edge: 'halo',
          edgeColour: INKS.nameEdge,
          tracking: 3,
          align: 'center',
          balance: true,
        },
      },
      ruleNode(Math.min(RULE_PX, view.width - 64)),
      title.depth && depthTrack(title.depth.at, title.depth.lit, Math.min(RULE_PX, view.width - 64)),
    ],
  };
}

/** The way's overlay at one moment of it, on a view `view` CSS pixels. */
export function wayNode(
  frame: WayFrame,
  view: { readonly width: number; readonly height: number },
  shown: WayShown,
): Node {
  const island = frame.inPlace ? null : islandDrawing(frame, view, shown);
  return {
    width: 'grow',
    height: 'grow',
    through: true,
    children: [
      island && {
        width: view.width,
        height: view.height,
        float: { to: 'screen', z: 0 },
        draw: (ui, box, scale, clip, fade) => island(new Pen(ui, box, scale, clip, fade)),
      },
      ...barNodes(frame.bars, view),
      shown.title && frame.titled > 0 && titleNode(shown.title, frame.titled, view, frame.inPlace),
      frame.dark > 0 && {
        width: view.width,
        height: view.height,
        fill: `rgba(0,0,0,${frame.dark.toFixed(3)})`,
        float: { to: 'screen', z: 3 },
      },
    ],
  };
}
