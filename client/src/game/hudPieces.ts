// The heads-up display's pieces as nodes, each set against the view where it stands: the place's name, the warning
// and its count, death's words, the status line, the notices, the offers at the foot of the screen, and Manage's panel
// (the key strip is `keyStrip.ts`). Each answers its node for a frame, or nothing while it does not show; presses run
// what they are handed.
import { VITAL_SIZES } from '../plus/barFrame.ts';
import { compassWidth, phoneSide, vitalsDepth } from '../combat/hudLayout.ts';
import { PHONE_EDGE, promptOf, railOf, safeOf } from '../player/phoneLayout.ts';
import { letterSpacing, widthOf } from '../ui/text.ts';
import { PHONE } from '../player/phone.ts';
import { NOTICE_LOOK, type NoticeRow, slidIn } from '../plus/notices.ts';
import { TONES } from '../plus/tones.ts';
import type { Drawing, Node } from '../ui/node.ts';
import { scrim } from '../ui/scrim.ts';
import type { Interface } from '../ui/ui.ts';
import { noKey, withKey } from './controls.ts';
import { edged, paintBox } from '../combat/barDraw.ts';
import { BAR_TONES } from '../plus/barFrame.ts';
import type { BannerTone } from '../combat/banner.ts';
import { footer, header, hudPress, ruleUnder, said } from './hudParts.ts';
import { cardWords, noticeCard, PIPS, pipNode } from './noticeCard.ts';
import { onPlate, platePicture, plateTall } from './phonePlate.ts';
import { promptFloat } from './usePrompt.ts';
import type { ShipPanel } from './shipPanel.ts';
import type { Fallen } from './footRevive.ts';
import type { DeathShown } from './hudLaw.ts';

/** The view as the display lays itself against it: its size, whether its words take their larger step (1500 by 900
 *  or more) and stand doubled (2400 by 1300 or more), and what else holds the screen: the fight's display on foot and
 *  its boss's bar, the ships' plates and the sea fight's readout, the dialogue box while someone speaks, and the held
 *  map while it is up. */
export interface HudView {
  readonly width: number;
  readonly height: number;
  readonly big: boolean;
  readonly doubled: boolean;
  readonly fight: boolean;
  readonly bossed: boolean;
  readonly banner?: BannerTone | null;
  readonly plates: boolean;
  readonly seaFight: boolean;
  readonly speaking: boolean;
  readonly map: boolean;
}

export const DIM = 'rgba(242,239,230,0.68)';
const WARN = '#f0b545';
/** Death's word in bone white, and Respawn's face as its wait fills it: brass, the primary face showing through. */
const BONE = TONES.wordDim;
const WAIT_FILL = 'rgba(192,138,62,0.72)';
/** The rules either side of death's word: the longest, CSS pixels, and how tall their brass points stand. */
const RULE_MOST = 300;
const RULE_HIGH = 13;

/** The place's name and kind at the top left, clear of the compass; at the top right while the fight's display holds
 *  the left, and gone while a boss's bar, the ships' plates or the sea fight's readout hold the top, or a public
 *  event's banner does at a phone's width. While the held
 *  map is up its kind is set as the map's own words are: as written, a pixel apart, at the map's larger size where
 *  the words take their larger step. */
export function placeNode(view: HudView, title: string, kind: string): Node | null {
  const bannered = view.width <= 600 && !!view.banner && view.banner !== 'next';
  if (view.bossed || bannered || view.plates || view.seaFight || (title === '' && kind === '')) return null;
  const zoom = view.doubled ? 2 : 1;
  // The kind's words at the view's zoom, and a step larger on the map at the larger view.
  const kindSize = view.map && view.big && !view.doubled ? 2 : zoom;
  const kindWords = view.map
    ? { words: kind, size: kindSize, tracking: 2 / kindSize }
    : { words: kind.toUpperCase(), size: kindSize, tracking: 3 };
  // A phone stands it in the column at the right (`phoneRail.ts`), clear of the vitals' buffs; laid for the left hand,
  // held upright it stands to the left (in the column at the left), and sideways at the top right under the top's
  // buttons, the column at the left taking the room under the vitals.
  const sideways = PHONE.on && view.width > view.height;
  // A right hand's phone stands it in the column at the right, whose edge it keeps however its words wrap.
  const right = PHONE.on ? !PHONE.left || sideways : view.fight;
  const align = right ? 'end' : 'start';
  const under = vitalsDepth(false) - VITAL_SIZES.base.buffs;
  // A phone's keeps inside the safe area (`PHONE.safe`).
  const [edge, top] = PHONE.on
    ? [
        phoneSide(),
        PHONE.left && sideways
          ? railOf(view.width, view.height).top
          : sideways && view.fight
            ? under
            : PHONE_EDGE + safeOf().top,
      ]
    : [28 * zoom, 22 * zoom];
  const most = PHONE.on
    ? (sideways ? (view.width - compassWidth(view.width, 1, view.height)) / 2 : view.width / 2) - PHONE_EDGE - edge
    : Math.max(0, view.width / 2 - Math.min(260 * zoom, 0.3 * view.width) - 40 * zoom);
  return {
    id: 'hud:place',
    direction: 'column',
    gap: PHONE.on ? 0 : 2 * zoom,
    through: true,
    alignX: align,
    maxWidth: most,
    float: {
      to: 'screen',
      at: [right ? 1 : 0, 0],
      anchor: [right ? 1 : 0, 0],
      x: right ? -edge : edge,
      y: top,
    },
    // A phone's on a soft dark backing, so its words read on grass, sand and sky; its kind's parts each a line, never
    // broken at the dot between them.
    ...(PHONE.on && { padding: [0, 8], picture: scrim(right ? 'left' : 'right') }),
    children: [
      { text: { words: title, size: 2 * zoom, colour: TONES.ink, edge: 'halo', align } },
      {
        direction: 'column',
        alignX: align,
        children: (PHONE.on ? kindWords.words.split(' · ') : [kindWords.words]).map((part): Node => ({
          text: { ...kindWords, words: part, colour: TONES.ink, edge: 'halo', align },
        })),
      },
    ],
  };
}

/** The warning to return to the area and its count, under the compass's column. */
export function warningNode(view: HudView, count: string): Node {
  return {
    direction: 'column',
    alignX: 'center',
    width: 'grow',
    through: true,
    float: { to: 'screen', y: Math.round(Math.max(0.18 * view.height, 180)) },
    children: [
      said('RETURN TO THE AREA', { size: 2, colour: WARN, tracking: 5 }),
      said(count, { size: 6, colour: WARN }),
    ],
  };
}

/** One of the long thin rules either side of death's word, in the bars' frame language: a stone line, lit over shaded
 *  on an outline, ending at each end in an outlined brass point, the outer one the larger; `left` has its outer end at
 *  the left. */
function ruleDrawn(left: boolean): Drawing {
  return (ui, box, scale, clip, fade) => {
    const pen = { ui, box, scale, clip, fade };
    const middle = box.y + Math.floor(box.height / scale / 2) * scale;
    // A diamond `size` CSS pixels across (odd), its middle `from` CSS pixels in from the rule's outer end, in `tone`
    // (its upper half lit, its lower shaded) or all in one colour.
    const point = (size: number, from: number, tone: { lit: string; shade: string } | string) => {
      const half = (size - 1) / 2;
      const centre = left ? box.x + from * scale : box.x + box.width - (from + 1) * scale;
      for (let row = -half; row <= half; row++) {
        const reach = half - Math.abs(row);
        const strip = {
          x: centre - reach * scale,
          y: middle + row * scale,
          width: (2 * reach + 1) * scale,
          height: scale,
        };
        paintBox(pen, strip, typeof tone === 'string' ? tone : row <= 0 ? tone.lit : tone.shade);
      }
    };
    const line = (y: number, colour: string) =>
      paintBox(
        pen,
        { x: box.x + 6 * scale, y: middle + y * scale, width: box.width - 12 * scale, height: scale },
        colour,
      );
    for (const [y, colour] of [
      [-2, TONES.outline],
      [-1, TONES.stoneHi],
      [0, TONES.stoneDim],
      [1, TONES.outline],
    ] as const)
      line(y, colour);
    const brass = { lit: BAR_TONES.stone.tip, shade: TONES.brass };
    for (const [size, from] of [
      [RULE_HIGH, (RULE_HIGH + 1) / 2],
      [7, box.width / scale - 5],
    ] as const) {
      point(size + 2, from, TONES.outline);
      point(size, from, brass);
    }
  };
}

/** Death's words over the middle of the view: its word between two long rules, what struck the last blow where the
 *  page knows it, the line of the wait or who stands the player again, and Respawn, its face filling as the wait runs
 *  out and pressable once full (`still`, with motion reduced, it stands unfilled until then); none at all where no
 *  Respawn comes (`offered` false: a darkness zone, an ally reviving the player, a place that stands its fallen). */
export function deathNode(ui: Interface, shown: DeathShown, respawn: () => void, still: boolean): Node {
  const rule = Math.round(Math.min(RULE_MOST, ui.size.width * 0.2));
  // A phone's view too narrow for a rule of some length either side of the word drops both, so the word stands whole
  // in its middle.
  const room = ui.size.width - ui.safe.left - ui.safe.right - 2 * PHONE_EDGE;
  const bare = PHONE.on && widthOf(ui.renderer.face, shown.title, 4, 10) + 2 * (22 + RULE_HIGH * 2) > room;
  // Respawn's face fills left to right as its wait runs out; still, it stands as it is.
  const filling = !still && !shown.canRespawn && shown.waited > 0;
  const fill: Drawing = (renderer, box, scale, clip, fade) =>
    paintBox({ ui: renderer, box, scale, clip, fade }, { ...box, width: box.width * shown.waited }, WAIT_FILL);
  return {
    width: 'grow',
    height: 'grow',
    direction: 'column',
    alignX: 'center',
    alignY: 'center',
    gap: 10,
    float: { to: 'safe' },
    children: [
      // The rules give way to the word in a narrow view.
      {
        direction: 'row',
        width: 'grow',
        alignX: 'center',
        alignY: 'center',
        gap: 22,
        through: true,
        // On a phone, its ornaments a margin in from the safe area's sides.
        padding: [0, PHONE.on ? PHONE_EDGE : 0],
        children: [
          !bare && { id: 'death-rule-left', width: 'grow', maxWidth: rule, height: RULE_HIGH, draw: ruleDrawn(true) },
          {
            ...said(shown.title, { size: 4, colour: BONE, tracking: 10, edge: 'halo' }),
            // The space after its last letter matched before its first, so its letters stand in the middle.
            ...(PHONE.on && { padding: [0, 0, 0, letterSpacing(4, 10)] }),
          },
          !bare && { id: 'death-rule-right', width: 'grow', maxWidth: rule, height: RULE_HIGH, draw: ruleDrawn(false) },
        ],
      },
      shown.cause !== null && { through: true, children: [said(shown.cause, { colour: BONE, edge: 'halo' })] },
      shown.line !== '' && {
        padding: [0, 0, 10, 0],
        through: true,
        children: [said(shown.line, { colour: DIM, edge: 'halo' })],
      },
      shown.offered &&
        hudPress(ui, 'hud:respawn', 'Respawn', respawn, {
          role: 'primary',
          disabled: !shown.canRespawn,
          ...(filling && { draw: fill }),
        }),
    ],
  };
}

/** A fall in the fight over the middle of the view: death's words over the line `fallen` tells, and Respawn where
 *  it is offered. */
export function fallenNode(ui: Interface, fallen: Fallen, respawn: () => void, still: boolean): Node {
  const { offered, canRespawn, line, cause = null } = fallen;
  const waited = fallen.waited ?? (canRespawn ? 1 : 0);
  return deathNode(ui, { title: 'FALLEN', cause, line, offered, canRespawn, waited }, respawn, still);
}

/** The line of what is happening: under the compass at sea, under the place's name at the top right on foot, and in
 *  the top right corner in a sea fight, off the sky the aim looks at. */
export function statusNode(view: HudView, text: string): Node | null {
  if (text === '') return null;
  if (view.seaFight)
    return {
      role: 'chip',
      through: true,
      padding: [8, 16],
      float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: -28, y: 22 },
      children: [said(text, { wrap: false })],
    };
  if (view.fight) {
    const size = view.big ? 2 : 1;
    const top = view.doubled ? (view.bossed ? 232 : 140) : view.bossed ? 128 : 84;
    const most = view.width / 2 - Math.min(view.doubled ? 520 : 260, 0.3 * view.width) - 60;
    return {
      role: 'chip',
      through: true,
      padding: [7, 12],
      maxWidth: Math.max(0, most) + 24,
      float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: -28, y: top },
      children: [said(text, { size, align: 'end' })],
    };
  }
  return {
    role: 'chip',
    through: true,
    padding: [8, 16],
    float: { to: 'screen', at: [0.5, 0], anchor: [0.5, 0], y: view.plates ? 114 : 56 },
    children: [said(text, { wrap: false })],
  };
}

/** An offer over the foot of the screen, in brass: to take the helm, or go through a gate. */
export function offerNode(ui: Interface, id: string, words: string, take: () => void, rise = 0): Node {
  // A phone's is a plate where the use prompt stands, by the thumb and off the stick (`promptFloat`), `rise` over it
  // where the use prompt stands there too; lit, as the one thing offered.
  if (PHONE.on) {
    const float = promptFloat(ui.size);
    const plate = hudPress(ui, id, words, take, { padding: [6, 18], minHeight: plateTall(), alignX: 'center' });
    const said = {
      text: { words, size: 1, edge: 'shadow', edgeColour: '#000', balance: true, align: 'center' },
    } as const;
    const placed: Node = {
      ...plate,
      role: undefined,
      maxWidth: promptOf(ui.size.width, ui.size.height).most,
      float: { ...float, y: (float.y ?? 0) - rise },
      children: [said],
    };
    return onPlate(placed, platePicture(true));
  }
  return {
    float: { to: 'screen', at: [0.5, 1], anchor: [0.5, 1], y: -94 },
    children: [hudPress(ui, id, words, take, { role: 'primary', padding: [12, 20] })],
  };
}

/** Manage's panel over its deck at the right: its name, and each part of it, with the way back at its foot. */
export function shipPanelNode(ui: Interface, panel: ShipPanel, back: () => void): Node {
  return {
    role: 'window',
    direction: 'column',
    // 300 px of room for its words, and its padding and border besides.
    width: 340,
    padding: 2,
    solid: true,
    float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: -28, y: 84 },
    children: [
      {
        width: 'grow',
        padding: [12, 18, 10, 18],
        ...header(),
        children: [said(panel.title, { size: 2 })],
      },
      { height: 4 },
      ...panel.parts.map((part): Node => ({
        width: 'grow',
        direction: 'column',
        padding: [8, 18, 4, 18],
        children: [
          {
            width: 'grow',
            padding: [0, 0, 5, 0],
            draw: ruleUnder(),
            children: [said(part.heading.toUpperCase(), { colour: DIM, tracking: 3 })],
          },
          { height: 6 },
          ...part.rows.map(([label, value]): Node => ({
            width: 'grow',
            gap: 12,
            padding: [2, 0],
            children: [
              { width: 'grow', children: [said(label, { colour: DIM })] },
              said(value, { align: 'end', wrap: false }),
            ],
          })),
        ],
      })),
      { height: 10 },
      {
        width: 'grow',
        padding: [10, 18, 12, 18],
        ...footer(),
        children: [
          hudPress(ui, 'ship:back', withKey('Back to the sea', 'manage'), back, { width: 'grow', alignX: 'center' }),
        ],
      },
    ],
  };
}

/** The notices at the top right under the status line, the newest last (`NOTICE_LOOK`): each a panel hugging its words,
 *  its left edge in yellow, sliding in from the right as it comes, its words at the face's 11 px. */
export function noticesNode(
  ui: Interface,
  view: HudView,
  rows: readonly NoticeRow[],
  clock: number,
  still: boolean,
): Node | null {
  if (rows.length === 0) return null;
  // A phone's stand in its column (`phoneRail.ts`), each on the notices' one card, a gain's pip at its left.
  if (PHONE.on)
    return {
      direction: 'column',
      alignX: 'end',
      gap: 8,
      through: true,
      children: rows.map((row, index) =>
        noticeCard(
          `notice:${index}:${row.text}`,
          pipNode(PIPS.gain),
          [cardWords(row.text)],
          slidIn(row.since, clock, still),
          Math.min(NOTICE_LOOK.most, NOTICE_LOOK.mostShare * view.width),
        ),
      ),
    };
  const look = NOTICE_LOOK;
  const [top, right, bottom, left] = look.edge;
  const inside = look.padding;
  return {
    direction: 'column',
    alignX: 'end',
    gap: look.gap,
    through: true,
    float: { to: 'screen', at: [1, 0], anchor: [1, 0], x: -look.right, y: look.top },
    children: rows.map((row, index): Node => {
      const id = `notice:${index}:${row.text}`;
      const come = slidIn(row.since, clock, still);
      // Slid from 110% of its own width to the right (on a phone laid for the left hand, the left, where its rail
      // stands), as last laid, and faded in with it.
      const width = ui.boxOf(id)?.width ?? 0;
      const from = PHONE.on && PHONE.left ? -1 : 1;
      return {
        id,
        role: 'panel',
        bevel: 0,
        maxWidth: Math.min(look.most, look.mostShare * view.width),
        padding: [top + inside[0], right + inside[1], bottom + inside[2], left + inside[3]],
        draw: edged([TONES.stoneLit, '', TONES.stoneDark, look.edgeColour], [top, 0, bottom, left]),
        offset: [from * Math.round((1 - come) * 1.1 * width), 0],
        opacity: come,
        children: [said(row.text, { colour: look.colour, edge: 'halo' })],
      };
    }),
  };
}

/** A question asked over the view, a little above its middle and clear of the ship's console under it, as the dock's
 *  landing asks it (`landingAskNode`) and a hub town's Pathway Gate its mission (`pathwayGate.ts`): the question in
 *  brass, what yes does in dim ink, and its two presses, `no` with Escape and `yes` with Enter, ids `<id>-no` and
 *  `<id>-yes`; with `also`, more presses between them, ids `<id>-also-0` on, each answered by `chose` with its
 *  place. */
export function askNode(
  ui: Interface,
  id: string,
  words: {
    readonly title: string;
    readonly line: string;
    readonly no: string;
    readonly yes: string;
    readonly also?: readonly string[];
  },
  answer: (yes: boolean) => void,
  chose: (which: number) => void = () => undefined,
): Node {
  return {
    id,
    role: 'window',
    unfolds: true,
    direction: 'column',
    // A phone narrower than the question has it across the view, inset as its buttons are.
    width: PHONE.on ? Math.min(420, ui.size.width - 24) : 420,
    padding: 2,
    solid: true,
    label: `${words.title} ${words.line}`,
    float: { to: 'safe', at: [0.5, 0.42], anchor: [0.5, 0.5] },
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
        // Presses run on into a second line where the window is too narrow for them all.
        wrap: true,
        padding: [10, 18, 12, 18],
        ...footer(),
        children: [
          hudPress(ui, `${id}-no`, `${words.no}  ${noKey()}`, () => answer(false)),
          ...(words.also ?? []).map((also, which) => hudPress(ui, `${id}-also-${which}`, also, () => chose(which))),
          hudPress(ui, `${id}-yes`, withKey(words.yes, 'confirm'), () => answer(true), { role: 'primary' }),
        ],
      },
    ],
  };
}
