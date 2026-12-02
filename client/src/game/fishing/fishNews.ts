// How a line's end reaches the player: a fish landed as the obtained notice, its own picture in the ring, its size
// beneath and its record said; a weapon brought up or a fish lost as a toast.
import type { GearState } from '../../network/gearMessages.ts';
import { KINDS } from '../../player/gear.ts';
import { type Notice, OBTAINED } from '../obtained.ts';
import { fishSvg } from './fishGlyph.ts';
import type { FootFishing, LineTold } from './footFishing.ts';
import { weaponWords } from './fishWords.ts';

/** What a weapon from the water is first in the pack: the newest piece the water gave (`gear::Source::Fishing`). */
const FROM_THE_WATER = 7;

/** The word for the newest weapon brought up from the water ("sword"), "weapon" with none yet. */
export function waterWeapon(gear: GearState | null): string {
  const pieces = (gear?.items ?? []).filter((item) => item.source === FROM_THE_WATER);
  const newest = pieces.reduce<(typeof pieces)[number] | null>(
    (best, item) => (best && best.id > item.id ? best : item),
    null,
  );
  return (newest && KINDS[newest.kind]?.replaceAll('_', ' ')) || 'weapon';
}

/** The notice a fish landed brings. */
export function caughtNotice(said: LineTold): Notice {
  const line = said.record ? `${said.size ?? ''}. Your biggest yet.` : (said.size ?? '');
  return {
    title: said.words,
    line,
    icon: said.fish === null ? null : { key: `fish:${said.fish}`, svg: fishSvg(said.fish) },
  };
}

/** Tells the player how their line ended, once: a fish as a notice, anything else as a toast (`toast`). */
export function tellLine(
  fishing: FootFishing,
  gear: GearState | null,
  toast: (words: string) => void,
  notify: (notice: Notice) => void = (notice) => OBTAINED.notify(notice),
): LineTold | null {
  const said = fishing.takeTold(() => weaponWords(waterWeapon(gear)));
  if (said?.fish !== null && said?.fish !== undefined) notify(caughtNotice(said));
  else if (said) toast(said.words);
  return said;
}
