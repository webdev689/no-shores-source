// The menu's frame as the game draws it, around whatever page it shows: the top line of tabs (or a station's name) with
// the account's mark at its right, the player's banner under it, the body, and the footer of the room's answer, what
// the keys do and what may be done; and the world behind it dimmed. The menu (gearWindow.ts) says what fills them.

import { betaMark } from './phoneBeta.ts';
import { titleBand } from '../ui/titleBand.ts';
import type { GearState } from '../network/gearMessages.ts';
import type { Child, Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { type Emblem, SIGN_CELLS } from '../plus/emblemArt.ts';
import { type Hint, INK, emblemNode, focusRing, glyphNode, hintsNode, keycap, words, type Sizes } from './gearNodes.ts';
import { boundCap } from './controls.ts';
import { TABS, type Tab, characterOf } from './gearScreen.ts';
import { NEW_PIXELS, NEW_SVG } from './compendium/loreArt.ts';
import { pixelNode } from './journalIcons.ts';
import { padCap } from './hudParts.ts';
import { PHONE } from '../player/phone.ts';
import { safeOf } from '../player/phoneLayout.ts';
import { PHONE_INSET } from '../ui/safeArea.ts';
import { scrollFades, turnStrip } from './scrollFades.ts';

/** A phone's menu's scrim, which nothing of the world shows through. */
export const SCRIM_WHOLE = 'rgb(5,7,10)';

/** Each tab's name, the control that opens it, and, for one still to come, what it will hold. */
export const TAB_PRESSES: Readonly<
  Record<Tab, { readonly label: string; readonly opens?: 'character' | 'inventory'; readonly later?: string }>
> = {
  character: { label: 'Character', opens: 'character' },
  inventory: { label: 'Inventory', opens: 'inventory' },
  journal: { label: 'Journal' },
  compendium: { label: 'Compendium' },
  ship: { label: 'Ship' },
  social: { label: 'Social' },
  guild: { label: 'Guild' },
  settings: { label: 'Settings' },
};
/** How many pixels each of the banner's small cells takes: four, so it stands 96 px tall in its fine drawing, 48 cells
 *  at two pixels each. */
const BANNER_SCALE = 4;
export const BANNER_HEIGHT = SIGN_CELLS * BANNER_SCALE;
/** The tabs' height, and the room the account's mark and the top line's gaps take beside them. */
const TAB_HEIGHT = 48;
/** The room the account's mark and its gap take beside the tabs on the top line. */
const MARK_ROOM = 60;
/** How far the menu stands in from the screen's edges, and on a phone's narrow or short view. */
const INSET: readonly [number, number] = [32, 24];
/** On a phone, how far in from the window's frame its header, tabs, banner and page all start: one left edge. */
export const PHONE_SIDE = 12;
/** A view narrower or shorter than this is a phone's, its menu standing nearly to its edges. */
export const PHONE_VIEW = { width: 600, height: 480 } as const;
/** Under this wide, as on a phone, the banner's Aurem stands under its words, not beside them. */
const NARROW_BANNER = 560;

/** The room the phone's strip of tabs is given, and the gap between its tabs. */
export const STRIP_ROOM = 'gear-tabs-room';
const STRIP_GAP = 4;

/** The id of a tab's press. */
export const tabId = (tab: Tab): string => `tab-${tab}`;

/** The tabs filling the top line `top` pixels wide beside the account's mark, each a whole number of pixels wide; the
 *  chosen one a lit brass press, and one `marked` wearing Destiny's small diamond for what is new on it. Keycaps show
 *  where the menu is wide enough; narrower, a tab to come says so under its name, narrower still its words step down,
 *  and on a phone the tabs stand in two rows (held sideways, where a name would not keep its tab's inner margin in
 *  one), or three where it would not in two. */
export function tabsNode(
  ui: Interface,
  chosen: string,
  top: number,
  view: { readonly width: number; readonly height: number },
  capSize = 1,
  marked: (tab: Tab) => boolean = () => false,
): Node {
  if (PHONE.on) return stripNode(ui, chosen, marked);
  // The top line's room less its sides and the account's mark beside the tabs.
  const width = top - 2 * topSide(view.width) - MARK_ROOM;
  const across = (rows: number) => Math.ceil(TABS.length / rows);
  const eachOf = (rows: number) =>
    rows === 1 ? Math.floor((width - 36) / TABS.length) : Math.floor((width - 3 * (across(rows) - 1)) / across(rows));
  const named = (each: number) =>
    TABS.every((tab) => ui.renderer.measure(TAB_PRESSES[tab].label.toUpperCase(), 1) + 16 <= each);
  // A phone's wide view stands them in two rows too where a name would not keep its margin in one.
  const rows = view.width >= PHONE_VIEW.width && (!PHONE.on || named(eachOf(1))) ? 1 : named(eachOf(2)) ? 2 : 3;
  const [perRow, each] = [across(rows), eachOf(rows)];
  const keys = view.width >= 1500 && !(view.width >= 2400 && view.height >= 1300);
  // The names step down together under 1100 px, or where one would not fit its tab, its keycap beside it.
  const cap = (opens?: 'character' | 'inventory') =>
    keys && opens ? 8 + Math.max(18, ui.renderer.measure(boundCap(opens), capSize) + 10) : 0;
  const fits = TABS.every(
    (tab) => ui.renderer.measure(TAB_PRESSES[tab].label.toUpperCase(), 2) + cap(TAB_PRESSES[tab].opens) + 16 <= each,
  );
  const size = view.width < 1100 || !fits ? 1 : 2;
  // On a narrow view a name at 1x that would run past its tab sits closer to its edges, its letters tight.
  const tight =
    size === 1 && TABS.some((tab) => ui.renderer.measure(TAB_PRESSES[tab].label.toUpperCase(), 1) + 16 > each);
  const step = perRow > 1 ? Math.floor((width - each * perRow) / (perRow - 1)) : 0;
  // A last row of fewer tabs shares the row's whole width among them, so none stands half empty.
  const eachAt = (index: number): number => {
    const many = Math.min(perRow, TABS.length - Math.floor(index / perRow) * perRow);
    return many === perRow ? each : Math.floor((width - step * (many - 1)) / many);
  };
  const tabs = TABS.map((tab, index): Node => {
    const wide = eachAt(index);
    const { label, opens, later } = TAB_PRESSES[tab];
    const key = opens ? boundCap(opens) : '';
    const id = tabId(tab);
    const picked = tab === chosen;
    const name = words(label.toUpperCase(), size, picked ? INK.brassLit : later ? INK.faint : undefined, {
      ...(tight && { tracking: 0 }),
    });
    const soon = later !== undefined && words('Later', 1, INK.brass);
    return {
      id,
      press: true,
      role: picked ? 'primary' : 'button',
      label: `${label}${later ? ', later' : ''}${marked(tab) ? ', new' : ''}`,
      keys: ['ArrowLeft', 'ArrowRight'],
      width: wide,
      height: TAB_HEIGHT,
      padding: [0, tight ? 2 : 8],
      alignX: 'center',
      alignY: 'center',
      direction: keys ? 'row' : 'column',
      gap: keys ? 8 : 0,
      children: [
        name,
        keys &&
          key !== '' &&
          (key.startsWith('pad:') ? padCap(key.slice('pad:'.length), capSize) : keycap(key, capSize)),
        soon,
        picked && {
          width: 'grow',
          height: 2,
          fill: INK.brassLit,
          float: { to: 'parent', anchor: [0, 1], at: [0, 1], x: 0, y: -2 },
        },
        ui.focused(id) && ui.keyFocused && focusRing(wide, TAB_HEIGHT),
        marked(tab) && {
          float: { to: 'parent', anchor: [1, 0], at: [1, 0], x: -6, y: 6 },
          children: [pixelNode('lore new', NEW_SVG, NEW_PIXELS, 10)],
        },
      ],
    };
  });
  const row = (children: Node[]): Node => ({ width: 'grow', gap: step, children });
  if (rows === 1) return row(tabs);
  return {
    width: 'grow',
    direction: 'column',
    gap: 3,
    children: Array.from({ length: rows }, (_unused, index) => row(tabs.slice(index * perRow, (index + 1) * perRow))),
  };
}

/** A phone's tabs: one row that a finger scrolls across, every tab as wide as the widest name asks, the chosen one
 *  brought into view as it is chosen, and a fade at an end where more tabs run on. */
function stripNode(ui: Interface, chosen: string, marked: (tab: Tab) => boolean): Node {
  const each = Math.max(
    44,
    ...TABS.map((tab) => Math.ceil(ui.renderer.measure(TAB_PRESSES[tab].label.toUpperCase(), 1)) + 2 * PHONE_SIDE),
  );
  turnStrip(ui, 'gear-tabs', TABS.includes(chosen as Tab) ? tabId(chosen as Tab) : null);
  // The strip ends on a whole tab within the room the top line leaves it (as last laid), so no tab's name is cut at
  // its end, under the BETA mark or the account's.
  const room = ui.boxOf(STRIP_ROOM)?.width;
  const whole = room === undefined ? TABS.length : Math.max(1, Math.floor((room + STRIP_GAP) / (each + STRIP_GAP)));
  const strip: Node = {
    id: 'gear-tabs',
    width: whole >= TABS.length ? 'grow' : whole * (each + STRIP_GAP) - STRIP_GAP,
    scroll: 'across',
    gap: STRIP_GAP,
    children: [
      ...TABS.map((tab): Node => {
        const { label, later } = TAB_PRESSES[tab];
        const id = tabId(tab);
        const lit = tab === chosen;
        return {
          id,
          press: true,
          role: lit ? 'primary' : 'button',
          label: `${label}${later ? ', later' : ''}${marked(tab) ? ', new' : ''}`,
          width: each,
          height: TAB_HEIGHT,
          alignX: 'center',
          alignY: 'center',
          children: [
            words(label.toUpperCase(), 1, lit ? INK.brassLit : later ? INK.faint : undefined),
            lit && {
              width: 'grow',
              height: 2,
              fill: INK.brassLit,
              float: { to: 'parent', anchor: [0, 1], at: [0, 1], y: -2 },
            },
            marked(tab) && {
              float: { to: 'parent', anchor: [1, 0], at: [1, 0], x: -6, y: 6 },
              children: [pixelNode('lore new', NEW_SVG, NEW_PIXELS, 10)],
            },
          ],
        };
      }),
      ...scrollFades(ui, 'gear-tabs', [tabId(TABS[0] as Tab), tabId(TABS[TABS.length - 1] as Tab)], true),
    ],
  };
  return { id: STRIP_ROOM, width: 'grow', children: [strip] };
}

/** The player's banner, after Destiny's: their emblem drawn to its width at four times its small cells, their name, the
 *  title they wear, their level and power over it, and their Aurem at its end, left blank where the inventory shows
 *  it. */
export function bannerNode(
  ui: Interface,
  emblem: Emblem,
  named: string | null,
  known: GearState | null,
  gear: GearState | null,
  purse: boolean,
  sizes: Sizes,
): Node {
  const room = ui.boxOf('gear-banner')?.width ?? 0;
  const cells = Math.floor(room / BANNER_SCALE);
  const narrow = room > 0 && room < NARROW_BANNER;
  const level = known ? `Level ${characterOf(known).level}` : '';
  // A phone's own banner (its purse shown) stands over the Character tab alone, whose plaques say these.
  const power =
    gear && !(PHONE.on && purse) && `${named ? `${level} · ` : ''}Prestige ${gear.prestige} · Defense ${gear.defense}`;
  const shadow = { edge: 'shadow' as const };
  const banner: Node = {
    id: 'gear-banner',
    width: 'grow',
    height: BANNER_HEIGHT,
    // Its emblem is as wide as the banner was last laid: clipped, the banner can narrow (a phone's inspect window)
    // and the emblem follows it the next frame.
    clip: true,
    children: [
      {
        ...(cells >= SIGN_CELLS
          ? emblemNode(emblem, 'banner', cells, cells * BANNER_SCALE, BANNER_HEIGHT)
          : { width: 'grow', height: BANNER_HEIGHT }),
        // The emblem fills the banner; its words stand clear of the emblem's sign.
        children: [
          {
            width: 'grow',
            height: 'grow',
            padding: narrow ? [0, 12, 0, 96] : [0, 40, 0, 108],
            alignY: 'center',
            // On a phone the Aurem stands under the words, where the banner's width holds it.
            direction: narrow ? 'column' : 'row',
            gap: narrow ? 4 : 0,
            children: [
              {
                width: 'grow',
                direction: 'column',
                gap: 4,
                children: [
                  words(named ?? level, 2, INK.word, shadow),
                  // The title worn stands under the name, as Destiny 2's banner holds it.
                  titleBand(known?.title, 1, { id: 'menu-title', ui }),
                  power ? words(power, sizes.label, 'rgba(242,239,230,0.8)', shadow) : null,
                ],
              },
              gear && {
                gap: 6,
                alignY: 'center',
                opacity: purse ? 1 : 0,
                children: [
                  glyphNode('aurem', 24),
                  words(gear.aurem.toLocaleString(), 2, INK.word, shadow),
                  words('Aurem', 1, INK.faint, shadow),
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  // On a phone, on the window's one left edge.
  return PHONE.on ? { width: 'grow', padding: [0, PHONE_SIDE], children: [banner] } : banner;
}

/** How far the page stands in from the body's sides: on a phone, on the window's one left edge. */
export const pageSide = (): number => (PHONE.on ? PHONE_SIDE : 20);

/** Whether the banner stands over the page `shown`: on a phone, over the Character tab alone, so the others have the
 *  room. */
export const bannerOn = (shown: string): boolean => !PHONE.on || shown === 'character';

/** The page's body: a column, as only a column's children scroll up and down in it, scrolling where `scrolls`; on a
 *  phone, on the window's one left edge, and faded at its foot (and head, once scrolled) where the page runs on. */
export function pageBody(ui: Interface, scrolls: boolean, bleed: boolean, children: readonly Child[]): Node {
  const side = pageSide();
  // Its page held in one column, so where it runs on is known (`scrollFades`).
  const faded = PHONE.on && scrolls;
  return {
    id: 'gear-body',
    width: 'grow',
    height: 'grow',
    direction: 'column',
    scroll: scrolls,
    padding: bleed ? 0 : [10, side, 14, side],
    children: faded
      ? [
          { id: 'gear-held', width: 'grow', direction: 'column', children },
          ...scrollFades(ui, 'gear-body', ['gear-held']),
        ]
      : children,
  };
}

/** The most a hint stands across on a phone's narrow view, its words wrapping, so the presses keep beside it. */
const HINT_MOST = 170;
const narrowHint = (hint: Child): Child =>
  hint && {
    ...hint,
    maxWidth: HINT_MOST,
    children: hint.children?.map((part) =>
      part && part.text ? { ...part, text: { ...part.text, wrap: true } } : part,
    ),
  };

/** The footer: the room's answer to the last press in its colour, what the presses and keys do, and at its right what
 *  may be done. */
export function footerNode(
  answer: string,
  colour: string,
  hints: readonly Hint[],
  actions: readonly Child[],
  sizes: Sizes,
): Node {
  const said = (hintsNode(hints, sizes.label).children ?? []).filter(Boolean);
  const pressed = actions.filter(Boolean);
  const [only] = pressed;
  const foot: Node = {
    id: 'gear-foot',
    width: 'grow',
    padding: [8, 16],
    gap: 16,
    alignY: 'center',
    children: [
      {
        width: 'grow',
        gap: 18,
        alignY: 'center',
        wrap: true,
        // Each hint a child of this row itself: a wrapping row inside a wrapping one would hold its one-line width, so
        // on a phone the hints would run past the window's edge rather than wrap.
        children: [
          answer !== '' && words(answer, 1, colour),
          ...(hintsNode(hints, sizes.label).children ?? []).map((hint) => (sizes.narrow ? narrowHint(hint) : hint)),
        ],
      },
      // Too many to stand on one line (an item's page on a narrow screen), the presses wrap.
      { gap: 8, alignY: 'center', alignX: 'end', wrap: true, children: actions },
    ],
  };
  if (answer === '' && said.length === 0 && pressed.length === 1 && only) bare.set(foot, only);
  return foot;
}

/** Each footer that holds one press and nothing else, by that press: on a phone held sideways the press stands on the
 *  top line instead, and the footer's room goes to the page. */
const bare = new WeakMap<Node, Child>();

/** The world dimmed behind the menu, taking the pointer, and the menu's window over it, holding the keys: `head`,
 *  `body` and `foot`. */
export function screenNode(
  view: { readonly width: number; readonly height: number },
  head: readonly Child[],
  body: Node,
  foot: Node,
): Node[] {
  const phone = view.width < PHONE_VIEW.width || view.height < PHONE_VIEW.height;
  const lifted = PHONE.on && !PHONE.upright ? bare.get(foot) : undefined;
  const top = head[0];
  const heading = lifted && top ? [{ ...top, children: [...(top.children ?? []), lifted] }, ...head.slice(1)] : head;
  // A phone's frame stands its inset in CSS px from the safe area, at any interface size.
  const inset = PHONE.on ? PHONE_INSET * PHONE.inward : PHONE_INSET;
  const [across, down] = phone ? [inset, inset] : INSET;
  // A phone's stands inside the screen's safe area, its scrim over the whole screen.
  const safe = safeOf();
  return [
    {
      id: 'gear-scrim',
      width: view.width,
      height: view.height,
      solid: true,
      // A phone's is whole: the world behind it is not drawn once the menu has come in (`gameFrame.ts`).
      fill: PHONE.on ? SCRIM_WHOLE : 'rgba(5,7,10,0.6)',
      float: { to: 'screen', z: 19 },
    },
    {
      id: 'gear-screen',
      role: 'window',
      label: 'Menu',
      solid: true,
      // The keys and the pad are the menu's while it is open: nothing under it takes the focus or a press.
      modal: true,
      direction: 'column',
      width: view.width - 2 * across - safe.left - safe.right,
      height: view.height - 2 * down - safe.top - safe.bottom,
      padding: 2,
      float: { to: 'screen', x: across + safe.left, y: down + safe.top, z: 20 },
      children: [
        { width: 'grow', direction: 'column', gap: 8, padding: [10, 0, 0, 0], children: heading },
        body,
        !lifted && { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' },
        !lifted && foot,
      ],
    },
  ];
}

/** A station's name, where the tabs stand, in brass capitals spaced wide (on a phone's narrow view, less wide). */
export function stationHead(station: string, view: { readonly width: number }, ui?: Interface): Node {
  const tracking = view.width < PHONE_VIEW.width ? 1 : 3;
  // On a phone a step smaller where the line between the mark's two rooms would not hold it.
  const room = view.width - 2 * (PHONE_INSET * PHONE.inward + 2 + PHONE_SIDE + MARK_ROOM);
  const size = PHONE.on && ui && ui.renderer.measure(station.toUpperCase(), 2) > room ? 1 : 2;
  return {
    width: 'grow',
    height: 48,
    // On a phone centred on the window, the account mark's room matched at its left.
    padding: [0, 0, 0, PHONE.on ? MARK_ROOM : 0],
    alignX: 'center',
    alignY: 'center',
    children: [words(station.toUpperCase(), size, INK.brassLit, { tracking })],
  };
}

/** How far the top line stands in from the menu's sides on a view `width` wide: less on a phone's narrow view, so the
 *  tabs' names keep their margins. */
export const topSide = (width: number): number => (PHONE.on ? PHONE_SIDE : width < PHONE_VIEW.width ? 8 : 18);

/** The top line on a view `width` wide: the tabs or a station's name, and the account's mark at its right; on a phone,
 *  where `beta`, the BETA mark before it. */
export function topNode(left: Node, mark: Node, width: number, beta = false): Node {
  const side = topSide(width);
  const marked = PHONE.on && beta && betaMark();
  return {
    id: 'gear-top',
    width: 'grow',
    padding: [0, side],
    gap: 12,
    alignY: 'center',
    children: [left, marked, mark],
  };
}
