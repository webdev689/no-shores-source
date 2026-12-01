// The decorator's hotbar, as DFO's was: ten pieces of the catalogue, the last chosen first, kept on this device, never
// on the account. While a piece is held its keys 1 to 0 hold another from it.
import { cataloguePiece } from './catalogue.ts';

export const HOTBAR_SLOTS = 10;
const KEY = 'decor-hotbar';

/** The ten pieces kept, by their catalogue ids, empty slots left out; none a store that does not answer. */
export function hotbar(storage: Pick<Storage, 'getItem'> | null = globalThis.localStorage ?? null): string[] {
  try {
    const kept: unknown = JSON.parse(storage?.getItem(KEY) ?? '[]');
    return Array.isArray(kept)
      ? kept.filter((id): id is string => typeof id === 'string' && !!cataloguePiece(id)).slice(0, HOTBAR_SLOTS)
      : [];
  } catch {
    return [];
  }
}

/** Puts a piece first on the hotbar, once, the last of eleven let go; whether the store took it. */
export function keepOnHotbar(
  id: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = globalThis.localStorage ?? null,
): boolean {
  if (!cataloguePiece(id)) return false;
  const kept = [id, ...hotbar(storage).filter((each) => each !== id)].slice(0, HOTBAR_SLOTS);
  try {
    storage?.setItem(KEY, JSON.stringify(kept));
    return storage !== null;
  } catch {
    return false;
  }
}
