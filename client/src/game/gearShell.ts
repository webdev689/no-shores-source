// The menu's frame as the game draws it, around whatever page it shows: the top line of tabs (or a station's name) with
// the account's mark at its right, the player's banner under it, the body, and the footer of the room's answer, what
// the keys do and what may be done; and the world behind it dimmed. The menu (gearWindow.ts) says what fills them.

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
const PHONE_INSET: readonly [number, number] = [8, 8];
/** A view narrower or shorter than this is a phone's, its menu standing nearly to its edges. */
export const PHONE_VIEW = { width: 600, height: 480 } as const;
/** Under this wide, as on a phone, the banner's Aurem stands under its words, not beside them. */
const NARROW_BANNER = 560;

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
  const power = gear && `${named ? `${level} · ` : ''}Prestige ${gear.prestige} · Defense ${gear.defense}`;
  const shadow = { edge: 'shadow' as const };
  return {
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
  return {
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
}

/** The world dimmed behind the menu, taking the pointer, and the menu's window over it, holding the keys: `head`,
 *  `body` and `foot`. */
export function screenNode(
  view: { readonly width: number; readonly height: number },
  head: readonly Child[],
  body: Node,
  foot: Node,
): Node[] {
  const phone = view.width < PHONE_VIEW.width || view.height < PHONE_VIEW.height;
  const [across, down] = phone ? PHONE_INSET : INSET;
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
        { width: 'grow', direction: 'column', gap: 8, padding: [10, 0, 0, 0], children: head },
        body,
        { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' },
        foot,
      ],
    },
  ];
}

/** A station's name, where the tabs stand, in brass capitals spaced wide (on a phone's narrow view, less wide). */
export function stationHead(station: string, view: { readonly width: number }): Node {
  const tracking = view.width < PHONE_VIEW.width ? 1 : 3;
  return {
    width: 'grow',
    height: 48,
    alignX: 'center',
    alignY: 'center',
    children: [words(station.toUpperCase(), 2, INK.brassLit, { tracking })],
  };
}

/** How far the top line stands in from the menu's sides on a view `width` wide: less on a phone's narrow view, so the
 *  tabs' names keep their margins. */
export const topSide = (width: number): number => (width < PHONE_VIEW.width ? 8 : 18);

/** The top line on a view `width` wide: the tabs or a station's name, and the account's mark at its right. */
export function topNode(left: Node, mark: Node, width: number): Node {
  const side = topSide(width);
  return { id: 'gear-top', width: 'grow', padding: [0, side], gap: 12, alignY: 'center', children: [left, mark] };
}
