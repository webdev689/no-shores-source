// The land map's table: one framed panel, as the sea's key is (mapKey.ts), headed by the land's name, guiding the
// player through what is met there: each glyph on the sheet beside what it is, the passages' ways where the sheet names
// them, the player's own arrow, and a bar of the ground's length at the map's zoom. The roads, walls and edges the
// sheet draws are not keyed.
import type { Rect, View } from './heldMapLaw.ts';
import { GLYPH_GROUPS, GLYPH_HALF, GLYPHS, type LandGlyph, paintGlyph } from './landGlyphs.ts';
import type { LandSheet, MapMarks } from './landSheet.ts';
import { FACE, INK, KEY_FONT, keyCorners, type KeyPlace } from './mapKey.ts';
import { LIGHT_INK, paintArrow, paintDot, type Painter, ROUTE } from './mapLetters.ts';

/** A row of the table: a glyph, a way the sheet names (a track, a footpath, a way inked or faint), the loss's red on a
 *  place's levels, the player's arrow or another player's dot (a company's green, else blue), what it is, and the
 *  group it is keyed in, a column never breaking one. */
export interface TableRow {
  readonly glyph: LandGlyph | Line | 'loss' | 'you' | 'company' | 'player';
  readonly word: string;
  readonly group: number;
}
type Line = 'track' | 'footpath' | 'inked' | 'faint';

/** The inks of the ways the sheet draws (landLetters.ts), and the table's sample of a named one: a track's casing and
 *  its way, a footpath, and the faint ways and the relief. */
export const CASING = 'rgba(58, 40, 22, 0.6)';
export const TRACK = 'rgb(226, 206, 164)';
export const FOOTPATH = 'rgba(92, 70, 49, 0.6)';
export const FAINT = 'rgba(92, 70, 49, 0.28)';

const PANEL = 'rgba(238, 222, 190, 0.94)';
const HEAD_FONT = `500 15px ${FACE}`;
/** The table's lengths, units: its padding, its head's line, a row, a glyph's room and the gap after it, the gap
 *  between its columns, the bar's line, the longest bar, and the most rows a column holds. */
const TABLE = { padding: 8, head: 22, row: 20, glyph: 2 * GLYPH_HALF, gap: 6, columnGap: 14, bar: 18, longest: 72 };
const ROWS_A_COLUMN = 7;
/** The most rows a column holds on a phone, whose table stands wider and shorter on its small parchment. */
export const PHONE_ROWS = 4;
/** The lengths the bar may stand for, metres. */
const BAR_LENGTHS = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];

/** The table's rows, group by group: each glyph the sheet holds, once, in `GLYPHS`' order, with what its first mark is
 *  called; the loss's red where a place is lettered in it; each way the sheet names (the passages' web names its
 *  ways), by its word; then the player's arrow and the other players. A way with no word of its own is not keyed. */
export function tableRows(
  sheet: Pick<LandSheet, 'marks'> & Partial<Pick<LandSheet, 'paths' | 'places'>>,
  others: MapMarks['others'] = [],
): TableRow[] {
  const groupOf = (glyph: LandGlyph) => GLYPH_GROUPS.findIndex((group) => group.includes(glyph));
  const [lossGroup, linesGroup, playersGroup] = [GLYPH_GROUPS.length, GLYPH_GROUPS.length + 1, GLYPH_GROUPS.length + 2];
  const rows = GLYPHS.flatMap((glyph): TableRow[] => {
    const mark = sheet.marks.find((each) => each.glyph === glyph);
    return mark ? [{ glyph, word: mark.word, group: groupOf(glyph) }] : [];
  });
  const loss: TableRow[] = sheet.places?.some((place) => place.loss)
    ? [{ glyph: 'loss', word: 'Foes too strong for you', group: lossGroup }]
    : [];
  const style = (path: NonNullable<LandSheet['paths']>[number]): Line =>
    path.faint ? 'faint' : path.inked ? 'inked' : path.track ? 'track' : 'footpath';
  const lines = (['track', 'footpath', 'inked', 'faint'] as const).flatMap((line) => {
    const words = (sheet.paths ?? []).filter((path) => style(path) === line).map((path) => path.word);
    return [...new Set(words)].flatMap((word): TableRow[] => (word ? [{ glyph: line, word, group: linesGroup }] : []));
  });
  const dots: TableRow[] = [
    ...(others.some((other) => other.company) ? [{ glyph: 'company' as const, word: 'Your company' }] : []),
    ...(others.some((other) => !other.company) ? [{ glyph: 'player' as const, word: 'Other players' }] : []),
  ].map((row) => ({ ...row, group: playersGroup }));
  return [...rows, ...loss, ...lines, { glyph: 'you', word: 'You', group: playersGroup }, ...dots];
}

/** The rows in each column: `most` at most to a column (`ROWS_A_COLUMN` unless said), a group begun in a column of its
 *  own where the column it would join could not hold it whole, and broken only where it is longer than a column. */
const columnsOf = (rows: readonly TableRow[], most = ROWS_A_COLUMN): TableRow[][] => {
  const columns: TableRow[][] = [[]];
  const groups: TableRow[][] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (last?.[0]?.group === row.group) last.push(row);
    else groups.push([row]);
  }
  for (const group of groups) {
    let current = columns.at(-1) ?? [];
    if (current.length && current.length + group.length > most) columns.push((current = []));
    for (const row of group) {
      if (current.length >= most) columns.push((current = []));
      current.push(row);
    }
  }
  return columns.filter((column) => column.length);
};

/** The table's width and height, units, as `painter` measures its words, at most `most` rows to a column. */
export function tableSize(
  painter: Painter,
  name: string,
  rows: readonly TableRow[],
  bar = true,
  most = ROWS_A_COLUMN,
): { width: number; height: number } {
  painter.font = KEY_FONT;
  const columns = columnsOf(rows, most).map((column) =>
    Math.max(...column.map((row) => TABLE.glyph + TABLE.gap + painter.measureText(row.word).width)),
  );
  const body = columns.reduce((sum, width) => sum + width, 0) + TABLE.columnGap * (columns.length - 1);
  painter.font = HEAD_FONT;
  const head = painter.measureText(name).width;
  const tallest = Math.max(...columnsOf(rows, most).map((column) => column.length));
  return {
    width: Math.ceil(TABLE.padding * 2 + Math.max(body, head, TABLE.longest + 40)),
    height: TABLE.padding * 2 + TABLE.head + tallest * TABLE.row + (bar ? TABLE.bar : 0),
  };
}

const overlaps = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;

/** Where the table stands, ink pixels: of the map's corners (the one it stands in first) those clear of the gauntlets
 *  (`covers`), the one over the fewest of the boxes `taken` by marks and names; the first corner if every one is under
 *  a hand. So it moves only when another corner is clearer, never back and forth while the map stands still. */
export function tablePlace(
  ink: { readonly width: number; readonly height: number },
  size: { readonly width: number; readonly height: number },
  scale: number,
  taken: readonly Rect[],
  covers: readonly Rect[],
  current: KeyPlace | null,
): KeyPlace {
  const corners = keyCorners(ink, size, scale, current);
  const clear = corners.filter((place) => !covers.some((cover) => overlaps(cover, place.box)));
  const under = (place: KeyPlace) => taken.filter((box) => overlaps(box, place.box)).length;
  const best = clear.reduce<KeyPlace | null>(
    (found, place) => (found && under(found) <= under(place) ? found : place),
    null,
  );
  return best ?? corners[0] ?? { corner: 'upper-right', box: { x: 0, y: 0, ...size } };
}

/** The longest of the bar's lengths no longer than `TABLE.longest` units at the map's zoom, and its length in units. */
export function barOf(view: View, scale: number): { metres: number; units: number } {
  const unitsOf = (metres: number) => (metres * view.scale) / scale;
  const metres = BAR_LENGTHS.filter((each) => unitsOf(each) <= TABLE.longest).at(-1) ?? BAR_LENGTHS[0] ?? 5;
  return { metres, units: unitsOf(metres) };
}

/** The table at `place`, `scale` times its units: framed by a double rule, the land's name over a rule, the rows in
 *  their columns, and the bar of `bar` metres under them. */
export function paintTable(
  painter: Painter,
  place: KeyPlace,
  scale: number,
  ask: {
    readonly name: string;
    readonly rows: readonly TableRow[];
    readonly bar: { metres: number; units: number } | null;
    /** The most rows to a column. */
    readonly most?: number;
  },
): void {
  const { box } = place;
  painter.save();
  painter.translate(box.x, box.y);
  painter.scale(scale, scale);
  const [width, height] = [box.width / scale, box.height / scale];
  painter.fillStyle = PANEL;
  painter.fillRect(0, 0, width, height);
  painter.strokeStyle = INK;
  painter.lineWidth = 1;
  painter.strokeRect(0.5, 0.5, width - 1, height - 1);
  painter.strokeRect(2.5, 2.5, width - 5, height - 5);
  painter.textBaseline = 'middle';
  painter.textAlign = 'center';
  painter.font = HEAD_FONT;
  painter.fillStyle = INK;
  painter.fillText(ask.name, width / 2, TABLE.padding + TABLE.head / 2 - 1);
  painter.beginPath();
  painter.moveTo(TABLE.padding, TABLE.padding + TABLE.head - 2);
  painter.lineTo(width - TABLE.padding, TABLE.padding + TABLE.head - 2);
  painter.stroke();
  painter.font = KEY_FONT;
  painter.textAlign = 'left';
  let left = TABLE.padding;
  for (const column of columnsOf(ask.rows, ask.most)) {
    column.forEach((row, index) => {
      const y = TABLE.padding + TABLE.head + TABLE.row * (index + 0.5);
      painter.save();
      painter.translate(left + GLYPH_HALF, y);
      if (row.glyph === 'you') {
        painter.scale(0.75, 0.75);
        paintArrow(painter, 0);
      } else if (row.glyph === 'company' || row.glyph === 'player') paintDot(painter, row.glyph === 'company');
      else if (row.glyph === 'loss') {
        painter.fillStyle = ROUTE;
        painter.textAlign = 'center';
        painter.fillText('15', 0, 0);
        painter.textAlign = 'left';
      } else if (isLine(row.glyph)) paintLine(painter, row.glyph);
      else paintGlyph(painter, row.glyph);
      painter.restore();
      painter.fillStyle = INK;
      painter.fillText(row.word, left + TABLE.glyph + TABLE.gap, y);
    });
    painter.font = KEY_FONT;
    left +=
      Math.max(...column.map((row) => TABLE.glyph + TABLE.gap + painter.measureText(row.word).width)) + TABLE.columnGap;
  }
  if (ask.bar) paintBar(painter, TABLE.padding, height - TABLE.padding - TABLE.bar / 2, ask.bar);
  painter.restore();
}

const LINES: ReadonlySet<string> = new Set(['track', 'footpath', 'inked', 'faint']);
const isLine = (glyph: TableRow['glyph']): glyph is Line => LINES.has(glyph);

/** A sample of a way the sheet draws, a glyph's width across its middle, as the sheet draws it. */
function paintLine(painter: Painter, line: Line): void {
  const stroke = (ink: string, width: number, dash: readonly number[] = []) => {
    painter.setLineDash([...dash]);
    painter.beginPath();
    painter.moveTo(-GLYPH_HALF, 0);
    painter.lineTo(GLYPH_HALF, 0);
    painter.strokeStyle = ink;
    painter.lineWidth = width;
    painter.stroke();
    painter.setLineDash([]);
  };
  if (line === 'track') {
    stroke(CASING, 5.4);
    stroke(TRACK, 4);
  } else if (line === 'footpath') stroke(FOOTPATH, 2.4, [3, 2]);
  else if (line === 'inked') stroke(LIGHT_INK, 1.4);
  else stroke(FAINT, 1);
}

/** The bar from `x`, its middle at `y`: a rule in two halves, filled and open, its length in metres after it. */
function paintBar(painter: Painter, x: number, y: number, bar: { metres: number; units: number }): void {
  const half = bar.units / 2;
  painter.lineWidth = 1;
  painter.strokeStyle = INK;
  painter.fillStyle = INK;
  painter.fillRect(x, y - 2, half, 4);
  painter.strokeRect(x + half, y - 2, half, 4);
  painter.fillText(`${bar.metres} m`, x + bar.units + TABLE.gap, y);
}
