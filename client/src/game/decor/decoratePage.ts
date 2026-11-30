// The menu's Decorate page, opened in a home or a cabin of the player's own: the visit's draft (why it may not go
// through, if it may not), Confirm and Discard; the furniture the player holds, each ordinary piece with how many of
// it are left to place and each unique piece found, its hover card saying more, a piece chosen held before the player
// in the room (its ghost the live preview) and kept first on the hotbar; who else may come in; and a home's sale,
// pressed twice. Anyone else's page names whose it is.
import type { Node } from '../../ui/node.ts';
import type { MenuContext } from '../menuPage.ts';
import { INK, label, pressNode, words } from '../gearNodes.ts';
import { openGearWindow } from '../gearScreen.ts';
import { CATALOGUE, type CataloguePiece, UNIQUE } from './catalogue.ts';
import { keepOnHotbar } from './decorHotbar.ts';
import { type DwellingHere, dwellingNow } from './dwellingHere.ts';
import { ENTRIES, ENTRY_WORDS, dwellingIn, saleBack } from './dwellings.ts';

/** The presses' ids. */
export const DECORATE_IDS = {
  confirm: 'decor-confirm',
  discard: 'decor-discard',
  sell: 'decor-sell',
  piece: (id: string) => `decor-piece-${id}`,
  entry: (entry: string) => `decor-entry-${entry}`,
} as const;
/** The page's title, where the menu's tabs stand. */
export const DECORATE_TITLE = 'Decorate';

/** How fine a piece is, as its card says it. */
const RANKS = ['Plain', 'Fine', 'Grand'];
const aurem = (amount: number) => `${amount.toLocaleString('en-GB')} Aurem`;
const metres = (value: number) => `${value.toFixed(1)} m`;

/** When a first press of Sell was made, so a second within a while sells. */
let sellArmed = 0;
const SELL_WITHIN_MS = 6_000;

/** A piece's press's words: its name, and how many of an ordinary one are left to place. */
function pieceWords(here: DwellingHere, piece: CataloguePiece): string {
  return piece.source !== undefined ? `${piece.name} · unique` : `${piece.name} ×${here.ownedLeft(piece.id)}`;
}

/** The pieces the player may decorate with: the ordinary ones they hold, then the unique ones they have found. */
function heldPieces(here: DwellingHere): CataloguePiece[] {
  const purse = here.view?.purse;
  const held = CATALOGUE.filter((piece) => (purse?.furniture[piece.id] ?? 0) > 0);
  return [...held, ...UNIQUE.filter((piece) => purse?.uniques?.includes(piece.id))];
}

/** A piece's hover card: its name, how fine, its size, whether it hangs, and what placing it takes. */
function pieceCard(here: DwellingHere, piece: CataloguePiece, size: number): Node {
  const [across, deep, high] = piece.size;
  const unique = piece.source !== undefined;
  return {
    direction: 'column',
    gap: 4,
    padding: [10, 12],
    children: [
      words(piece.name, size, INK.word),
      words(
        `${unique ? 'Unique' : (RANKS[piece.rank] ?? '')} · ${metres(across)} × ${metres(deep)} × ${metres(high)}`,
        size,
        INK.faint,
      ),
      words(piece.hangs ? 'Hangs on a wall.' : 'Stands on the floor.', size, INK.faint),
      words(unique ? 'Found: placed as often as you like.' : `${here.ownedLeft(piece.id)} left to place.`, size),
      words(unique ? (piece.source ?? '') : 'Taken down, it comes back to you.', size, INK.faint),
    ],
  };
}

/** The Decorate page for the dwelling the player stands in. */
export function decoratePage(context: Pick<MenuContext, 'ui' | 'sizes' | 'card'>): Node {
  const { ui } = context;
  const size = context.sizes.label;
  const here = dwellingNow();
  const view = here?.view ?? null;
  if (!here || !view) return { direction: 'column', children: [words('Decorate in your home or your cabin.', size)] };
  if (!view.mine)
    return {
      direction: 'column',
      gap: 8,
      children: [words(view.owner ? `This is ${view.owner}'s home.` : 'No one owns this home yet.', size)],
    };
  const space = dwellingIn(here.into.kind).space;
  const settled = here.draft.settled(space);
  const refused = settled && 'refusal' in settled ? settled.refusal : null;
  if (ui.clicked(DECORATE_IDS.confirm) && settled && !refused) here.confirm();
  if (ui.clicked(DECORATE_IDS.discard)) here.draft.discard();
  const pieces = heldPieces(here);
  for (const piece of pieces) {
    if (!ui.clicked(DECORATE_IDS.piece(piece.id))) continue;
    keepOnHotbar(piece.id);
    here.hold(piece.id);
    openGearWindow({ view: 'decorate', toggle: true });
  }
  for (const entry of ENTRIES) if (ui.clicked(DECORATE_IDS.entry(entry))) here.ask({ entry });
  const sale = saleBack(view.price);
  if (ui.clicked(DECORATE_IDS.sell)) {
    if (Date.now() - sellArmed < SELL_WITHIN_MS) {
      sellArmed = 0;
      here.ask({ sell: true });
    } else sellArmed = Date.now();
  }
  const purse = view.purse;
  const line = !settled ? 'No changes yet.' : 'refusal' in settled ? settled.refusal : 'Confirm to keep your changes.';
  for (const piece of pieces) context.card(DECORATE_IDS.piece(piece.id), () => pieceCard(here, piece, size));
  const selling = Date.now() - sellArmed < SELL_WITHIN_MS;
  return {
    width: 'grow',
    direction: 'column',
    gap: 10,
    children: [
      label('Decorate', size),
      words(`${here.draft.pieces.length} of ${space.cap} pieces · ${aurem(purse?.aurem ?? 0)} held`, size, INK.faint),
      words(here.said ?? line, size, refused || here.said ? INK.brass : INK.word),
      {
        gap: 6,
        children: [
          pressNode(DECORATE_IDS.confirm, 'Confirm', 'primary', '', size, {
            disabled: !settled || refused !== null || here.asking,
          }),
          pressNode(DECORATE_IDS.discard, 'Discard', 'warn', '', size, { disabled: !settled }),
        ],
      },
      label('Furniture', size),
      words(
        pieces.length > 0
          ? 'Choose a piece to hold it before you in the room.'
          : 'You hold no furniture. The Cabinetmaker in Overlook sells it.',
        size,
        INK.faint,
      ),
      {
        gap: 6,
        wrap: true,
        children: pieces.map((piece) =>
          pressNode(DECORATE_IDS.piece(piece.id), pieceWords(here, piece), 'button', '', size),
        ),
      },
      label('Who may come in', size),
      {
        gap: 6,
        wrap: true,
        children: ENTRIES.map((entry) =>
          pressNode(
            DECORATE_IDS.entry(entry),
            ENTRY_WORDS[entry],
            view.entry === entry ? 'primary' : 'button',
            '',
            size,
          ),
        ),
      },
      ...(here.into.kind === 'home'
        ? [
            label('Sell', size),
            pressNode(
              DECORATE_IDS.sell,
              selling ? `Press again to sell for ${aurem(sale)}` : `Sell this home · ${aurem(sale)}`,
              'warn',
              '',
              size,
              { disabled: view.pieces.length > 0 },
            ),
            ...(view.pieces.length > 0 ? [words('Take your furniture down first.', size, INK.faint)] : []),
          ]
        : []),
    ],
  };
}
