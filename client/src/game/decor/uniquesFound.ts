// The unique pieces of furniture a player finds, told as each is found: "Found: Drowned Bell", a toast as each chapter
// of the lore is (`compendium/lore.ts`, which hears it with the lore). What is found is the rules' word, the gear the
// room sends again as a piece is found; the page judges nothing.
import type { GearState } from '../../network/gearMessages.ts';
import { cataloguePiece } from './catalogue.ts';

/** How long a piece found is toasted, milliseconds, as a chapter of the lore is. */
const TOAST_MS = 6000;

export class UniquesFound {
  /** The pieces found as last heard, and the account they were heard for: a piece new to them is toasted. */
  private heard: { readonly account: string | null; readonly found: readonly string[] } | null = null;
  private toasted: { readonly text: string; readonly until: number }[] = [];
  private readonly now: () => number;

  constructor(now: () => number) {
    this.now = now;
  }

  /** The room's word on the player's character: each piece found since the last word on the same account toasted;
   *  the first on an account toasts nothing, as what it holds was found before. */
  hear(gear: GearState, account: string | null): void {
    const now = this.now();
    this.toasted = this.toasted.filter((toast) => toast.until > now);
    const found = gear.uniques;
    if (!found || (this.heard?.found === found && this.heard.account === account)) return;
    const before = this.heard?.account === account ? new Set(this.heard.found) : null;
    this.heard = { account, found };
    if (!before) return;
    for (const id of found) {
      const name = before.has(id) ? undefined : cataloguePiece(id)?.name;
      if (name) this.toasted.push({ text: `Found: ${name}`, until: now + TOAST_MS });
    }
  }

  /** The toasts for the pieces found lately. */
  get toasts(): string[] {
    const now = this.now();
    return this.toasted.filter((toast) => toast.until > now).map((toast) => toast.text);
  }
}
