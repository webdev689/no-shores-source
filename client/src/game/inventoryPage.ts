// The inventory page, after Destiny's: Aurem and Shapes, the currencies, along its head, each named under its count;
// then the Vestiges carried, ten places in two rows of five as Destiny 2's engrams stand, an empty place a dark
// Vestige; then shelves to switch between the consumables, the materials and the life skills. The gear is on the
// Character page. The consumables and materials are grids as Destiny's are, what is held first and empty places to
// the end of its row of ten, the materials' to thirty; the skills are rows, each its words over a bar. A cell is its
// glyph in a well of its rarity, its count and pips at its foot, as Enhanced Plus's are; hovered or focused a cell or
// a row shows its card, a click does what a cell is for, a held one when held, a right press its other use.

import { PHONE } from '../player/phone.ts';
import { ASKS } from '../network/gearMessages.ts';
import { RARITIES, dismantlable } from '../player/gear.ts';
import type { Child, Node } from '../ui/node.ts';
import { gauge } from './bountyTiles.ts';
import { cardFrame, cardName, cardNode, rarityTone } from './gearCard.ts';
import { type Cell, type SkillShown, cardOf, inventoryPageOf, wornFor } from './gearCards.ts';
import { DISMANTLE_KEY, fillNode, quiver, washNode } from './gearHold.ts';
import {
  type Hint,
  INK,
  focusRing,
  glyphNode,
  itemIconNode,
  itemMarks,
  label,
  rarityRgb,
  svgNode,
  tileLabel,
  tileNode,
  words,
} from './gearNodes.ts';
import type { MenuContext } from './menuPage.ts';
import { shapesSvg } from './npc/npcMarks.ts';

/** A cell's tile and its picture box, in pixels, a shelf's tiles a row, and the places each shelf shows at least: the
 *  materials' three rows. */
const CELL_TILE = 64;
const CELL_PX = 48;
const SHELF_ROW = 10;
const SHELF_PLACES: Readonly<Record<string, number>> = { materials: 30 };

/** Whether a cell holds anything: an item, or a count above none. */
const holds = (cell: Cell): boolean => cell.item !== null || cell.glyph === 'vestige' || (cell.count ?? 0) > 0;

/** What a cell's presses do, in keycaps. */
function hintsOf(cell: Cell): Hint[] {
  return [
    ...(cell.press ? [[cell.press.held ? 'Hold' : 'Click', cell.press.label] as const] : []),
    ...(cell.other ? [['Right-click', cell.other.label] as const] : []),
  ];
}

/** A cell's plain card: its name, how many are held, its words and what its presses do. */
function cellCard(context: MenuContext, cell: Cell): Node {
  const { sizes } = context;
  const rarity = cell.glyph === 'vestige' ? cell.rarity : null;
  const meta = cell.count === null ? '' : `${cell.count.toLocaleString()} held`;
  return cardFrame(
    sizes,
    rarityTone(rarity),
    [cardName(cell.name, rarity), words(meta, sizes.label, INK.word)],
    [{ width: 'grow', text: { words: cell.words, size: sizes.label, colour: INK.faint } }],
    context.inspected ? [] : hintsOf(cell),
  );
}

/** An empty place, vacant: a Vestige's a dark Vestige, a shelf's bare. */
export function vacantNode(vestige = false): Node {
  return tileNode(CELL_TILE, null, 'rest', vestige ? [{ ...glyphNode('vestige'), opacity: 0.35 }] : [], {
    faded: vestige ? 1 : 0.55,
  });
}

/** A cell's tile: its picture in a well of its rarity, its count and pips, its card, and its presses. */
export function cellNode(context: MenuContext, cell: Cell): Node {
  const { ui, holds: held, sizes } = context;
  if (cell.glyph === 'empty') return vacantNode();
  const id = `cell-${cell.key}`;
  const item = cell.item;
  const rarity = cell.glyph === 'vestige' || item ? cell.rarity : null;
  const rgb = rarityRgb(rarity);
  // A piece carried is dismantled by holding F over it, wherever its tile stands; never a horse. Gear seen and not
  // held (`inspected`, at sea) takes no press.
  const carried = !context.inspected && !!item && dismantlable(item);
  const press = context.inspected ? null : cell.press;
  let charged = 0;
  if (item && carried)
    charged = held.dismantle(ui, id, item.rarity, rgb, () => context.ask({ kind: ASKS.dismantle, item: item.id }));
  if (press?.held)
    charged = Math.max(
      charged,
      held.press(ui, id, () => context.ask(press.ask), { burst: press.burst ?? null, rgb }),
    );
  else if (press && ui.clicked(id)) context.ask(press.ask);
  if (ui.rightClicked(id)) {
    if (item) context.inspect(item);
    else if (cell.other) context.ask(cell.other.ask);
  }
  if (item) context.details(id, item);
  const hints: Hint[] = [
    ...(press ? [[press.held ? 'Hold' : 'Click', press.label] as const] : []),
    ...(context.inspected ? [] : [['Right-click / details', 'Details'] as const]),
    ...(carried ? [[DISMANTLE_KEY, 'Hold to dismantle'] as const] : []),
  ];
  context.card(id, () =>
    item
      ? cardNode(cardOf(item, wornFor(context.gear, item)), context.picture(item), hints, sizes)
      : cellCard(context, cell),
  );
  const icon = item
    ? itemIconNode(context.picture(item), cell.name, CELL_PX, sizes, cell.rarity)
    : glyphNode(cell.glyph === 'item' ? 'empty' : cell.glyph, undefined, cell.rarity, cell.tint);
  const shaken = quiver(charged);
  const { marks, gilded } = item ? itemMarks(item) : { marks: [], gilded: false };
  const pips = rarity !== null ? (RARITIES[rarity]?.pips ?? '') : '';
  const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
  const corner = (anchor: readonly [number, number], x: number): Node['float'] => ({
    to: 'parent',
    clipped: true,
    anchor,
    at: anchor,
    x,
    y: -5,
  });
  const extra: Child[] = [
    ...marks,
    cell.count !== null && {
      text: { words: cell.count.toLocaleString(), colour: INK.word, edge: 'halo', edgeColour: INK.outline },
      float: corner([1, 1], -4),
    },
    pips !== '' && {
      text: { words: pips, colour: RARITIES[rarity ?? 0]?.colour ?? INK.word, edge: 'shadow' },
      float: corner([0, 1], 4),
    },
    washNode(charged, rgb),
    press?.held ? fillNode(held.share(id)) : null,
    ui.focused(id) && ui.keyFocused && focusRing(CELL_TILE, CELL_TILE),
  ];
  const what = cell.count === null ? '' : `${cell.count.toLocaleString()} held`;
  return tileNode(CELL_TILE, rarity, lit ? 'lit' : 'rest', [shaken ? { ...icon, offset: shaken } : icon], {
    id,
    // A cell a press does nothing to (a stack, a Vestige away from the Mage) still takes the focus for its card.
    ...(press || cell.other || item ? { press: true } : { focusable: true }),
    label: tileLabel(cell.name, item ? cell.rarity : null, what),
    gilded,
    marks: extra,
    faded: holds(cell) ? 1 : 0.6,
  });
}

/** A grid of tiles `across` a row, 6 px apart; on a phone, filling `room` across, the room the tiles leave shared
 *  out between them. */
function gridNode(tiles: readonly Node[], across: number, room: number): Node {
  const gap = PHONE.on && across > 1 ? Math.max(6, Math.floor((room - across * CELL_TILE) / (across - 1))) : 6;
  const rows: Node[] = [];
  for (let start = 0; start < tiles.length; start += across)
    rows.push({ gap, children: tiles.slice(start, start + across) });
  return { direction: 'column', gap: 6, children: rows };
}

/** A heading with its count at its end, over a rule. */
function countedHeading(said: string, count: string, size: number, width: number): Node {
  return {
    width,
    direction: 'column',
    gap: 4,
    padding: [4, 0, 6, 0],
    children: [
      { width: 'grow', children: [{ width: 'grow', children: [label(said, size)] }, words(count, size, INK.faint)] },
      { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' },
    ],
  };
}

/** A currency's chip: its glyph, its count, and its name under it. */
function currencyNode(glyph: Node, count: number, name: string, size: number): Node {
  return {
    role: 'chip',
    padding: [5, 12, 5, 8],
    gap: 8,
    alignY: 'center',
    children: [
      glyph,
      {
        direction: 'column',
        gap: 2,
        children: [words(count.toLocaleString(), size, INK.word), words(name, 1, INK.faint)],
      },
    ],
  };
}

/** The shelves to switch between, as the inventory's and the ship tab's parts stand in a well: each its name in
 *  capitals and its count beside it where it has one, dimmed while it holds nothing, the one shown lit in brass over
 *  a brass line; press `prefix`-id. */
export function shelvesNode(
  { ui, sizes }: Pick<MenuContext, 'ui' | 'sizes'>,
  shelves: readonly { readonly id: string; readonly name: string; readonly held?: number }[],
  shown: string,
  choose: (shelf: string) => void,
  prefix = 'shelf',
): Node {
  return {
    role: 'well',
    // Its 2 px frame, then 2 by 6 px of room round the words.
    padding: [4, 8],
    gap: 2,
    wrap: true,
    children: shelves.map((each): Node => {
      const id = `${prefix}-${each.id}`;
      if (ui.clicked(id)) choose(each.id);
      const chosen = each.id === shown;
      const lit = chosen || ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
      const colour = lit ? INK.brassLit : each.held === 0 ? INK.faint : INK.word;
      const big = sizes.name > 1;
      return {
        id,
        press: true,
        // Its name and count are read apart, not run together as one word.
        label: each.held === undefined ? each.name : `${each.name}, ${each.held}`,
        // On a phone's narrow view a little closer, so the inventory's three stand in one line at 360 px.
        padding: big ? [11, 22] : sizes.narrow ? [7, 9] : [7, 12],
        gap: 8,
        alignY: 'center',
        children: [
          words(each.name.toUpperCase(), big ? 2 : 1, colour),
          each.held !== undefined && words(String(each.held), sizes.label, INK.faint),
          chosen && {
            width: 'grow',
            height: 2,
            fill: INK.brassLit,
            float: { to: 'parent', clipped: true, anchor: [0, 1], at: [0, 1] },
          },
        ],
      };
    }),
  };
}

/** A life skill's card: its name, its level and rank, what it works and gives, and what its level does. */
function skillCard({ sizes }: Pick<MenuContext, 'sizes'>, skill: SkillShown): Node {
  const line = (said: string, colour: string): Node => ({
    width: 'grow',
    text: { words: said, size: sizes.label, colour },
  });
  return cardFrame(
    sizes,
    rarityTone(null),
    [cardName(skill.name, null), words(`Level ${skill.level} · ${skill.rank}`, sizes.label, INK.word)],
    [
      ...skill.about.map((said) => line(said, INK.faint)),
      { width: 'grow', padding: [4, 0], children: [{ width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' }] },
      ...skill.helps.map((said) => line(said, INK.word)),
    ],
  );
}

/** A life skill's row, `width` wide: its name, level and rank with the XP to its next level beside them (under the bar
 *  on a phone held upright), over a bar of it, the name lit while pointed at or focused; its card beside it. */
function skillRow(context: MenuContext, skill: SkillShown, place: number, width: number): Node {
  const { ui, sizes } = context;
  const id = `skill-${place}`;
  context.card(id, () => skillCard(context, skill));
  const lit = ui.hovered(id) || (ui.focused(id) && ui.keyFocused);
  const title = words(skill.title, sizes.name, lit ? INK.brassLit : INK.word);
  const toNext = words(skill.toNextWords, sizes.label, INK.faint);
  const bar = gauge(skill.toNext, 1, 12, INK.brass);
  return {
    id,
    focusable: true,
    label: `${skill.title}, ${skill.toNextWords}`,
    role: 'panel',
    width,
    direction: 'column',
    gap: 8,
    padding: [10, 14, 12, 14],
    children: sizes.narrow
      ? [title, bar, toNext]
      : [{ width: 'grow', alignY: 'end', children: [{ width: 'grow', children: [title] }, toNext] }, bar],
  };
}

/** The Skills shelf: a row for each life skill, `width` wide. */
function skillsNode(context: MenuContext, skills: readonly SkillShown[], width: number): Node {
  return {
    direction: 'column',
    gap: 6,
    children: skills.map((skill, place) => skillRow(context, skill, place, width)),
  };
}

/** The inventory page, `shelf` the one shown; `choose` shows another. */
export function inventoryPage(context: MenuContext, shelf: string, choose: (shelf: string) => void): Node {
  const { gear, sizes, room } = context;
  // As many cells across as the room holds, on a phone's narrow view fewer than a row's ten or the vestiges' five.
  const fits = Math.max(1, Math.floor((room.width + 6) / (CELL_TILE + 6)));
  const across = Math.min(SHELF_ROW, fits);
  const inventory = inventoryPageOf(gear);
  const currencies: Node[] = [
    ...inventory.currencies.map((each) =>
      currencyNode(glyphNode(each.glyph === 'item' ? 'empty' : each.glyph, 24), each.count, each.name, sizes.name),
    ),
    // Shapes, Shape's own currency, gathered all week and spent only while he is here.
    currencyNode(svgNode('shapes', shapesSvg(), 24), gear.shapes ?? 0, 'Shapes', sizes.name),
  ];
  const vestiges = inventory.vestiges;
  const shelves = inventory.tabs.map((each) => ({ ...each, held: each.cells.filter(holds).length }));
  // The skills count nothing held, so their shelf has no count and is never dimmed.
  const tabs = shelvesNode(context, [...shelves, { id: 'skills', name: 'Skills' }], shelf, choose);
  const cells = shelves.find((each) => each.id === shelf)?.cells ?? [];
  const places = Math.max(SHELF_PLACES[shelf] ?? SHELF_ROW, Math.ceil(cells.length / SHELF_ROW) * SHELF_ROW);
  const shown = [
    ...cells.map((cell) => cellNode(context, cell)),
    ...Array.from({ length: places - cells.length }, () => vacantNode()),
  ];
  // The rows stand as wide as a shelf's row of cells; on a phone, whose cells fill it, the whole room.
  const rowWidth = PHONE.on ? room.width : Math.min(room.width, across * (CELL_TILE + 6) - 6);
  return {
    width: 'grow',
    direction: 'column',
    gap: 14,
    children: [
      { gap: 8, wrap: true, children: currencies },
      {
        direction: 'column',
        children: [
          countedHeading(
            'Vestiges',
            `${vestiges.held}/${vestiges.most}`,
            sizes.name,
            PHONE.on ? room.width : Math.min(344, room.width),
          ),
          gridNode(
            vestiges.cells.map((cell) => (cell.glyph === 'empty' ? vacantNode(true) : cellNode(context, cell))),
            // On a phone as many across as fit, so the row fills its width.
            PHONE.on ? fits : Math.min(5, fits),
            room.width,
          ),
        ],
      },
      tabs,
      shelf === 'skills' ? skillsNode(context, inventory.skills, rowWidth) : gridNode(shown, across, room.width),
    ],
  };
}
