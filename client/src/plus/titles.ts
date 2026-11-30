import catalogue from '../../../content/gear/triumphs.json' with { type: 'json' };
import type { Emblem } from './emblemArt.ts';

/**
 * The titles as `content/gear/triumphs.json` holds them, after Destiny 2's seals: each a title and its triumphs, its
 * seal drawn as an emblem's sign from its own art. The gear message numbers a title by its place in the file and lays
 * every title's triumphs' progress end to end in the file's order, so a triumph's place in that list is its title's
 * triumphs before it plus its own.
 */

/** A triumph: its id, name and words, and the count that completes it. */
export interface Triumph {
  readonly id: string;
  readonly name: string;
  readonly words: string;
  readonly target: number;
}

/** A title: its id, the title worn, its seal's name, its words, its seal's art and its triumphs. */
export interface Title {
  readonly id: string;
  readonly title: string;
  readonly seal: string;
  readonly words: string;
  readonly art: Emblem['art'];
  readonly triumphs: readonly Triumph[];
}

/** Every title, numbered by its place, as the gear message numbers them. */
export const TITLES: readonly Title[] = catalogue.titles;

/** A title by its number or id; none for none, or for one the catalogue no longer holds. */
export function titleOf(which: number | string | null | undefined): Title | null {
  if (which === null || which === undefined || which === '') return null;
  return (typeof which === 'number' ? TITLES[which] : TITLES.find((each) => each.id === which)) ?? null;
}

/** Each triumph with its title's number and its place in the progress the gear message lays end to end. */
export const TRIUMPHS: readonly { readonly title: number; readonly place: number; readonly triumph: Triumph }[] =
  TITLES.flatMap((title, number) => title.triumphs.map((triumph) => ({ title: number, triumph }))).map(
    (each, place) => ({ ...each, place }),
  );

/** A title's triumphs with their progress from the gear's list (none heard: none done), each held to its target. */
export function progressOf(
  number: number,
  triumphs: readonly number[] = [],
): { readonly triumph: Triumph; readonly count: number; readonly done: boolean }[] {
  return TRIUMPHS.filter((each) => each.title === number).map(({ triumph, place }) => {
    const count = Math.min(triumph.target, triumphs[place] ?? 0);
    return { triumph, count, done: count >= triumph.target };
  });
}

/** The colour a title's name is written in: its seal's accent, lightened a third toward white so it reads on a dark
 *  banner or the dusk over a head. */
export function titleInk(title: Title): string {
  const value = Number.parseInt(title.art.accent.slice(1), 16);
  const lit = [16, 8, 0].map((shift) => Math.round(((value >> shift) & 255) + (255 - ((value >> shift) & 255)) / 3));
  return `#${lit.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** A title's seal as an emblem, so it is drawn as an emblem's sign is (`emblemPixels`). */
export function sealEmblem(title: Title): Emblem {
  return {
    id: `seal-${title.id}`,
    name: title.seal,
    rarity: 'legendary',
    words: title.words,
    source: { kind: 'seal' },
    art: title.art,
  };
}
