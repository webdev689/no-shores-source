// What the page reads of another player's fighter as the room sent it: its statuses and its action. A snapshot's
// fighter numbers never change once they have come, so each is read once, never again each frame.
import { type Action, type Statuses, glanceFrom, glanceView, statusesOf } from '../rules/fighters.ts';

const read = new WeakMap<Float64Array, { readonly statuses: Statuses; readonly action: Action }>();

/** Another player's statuses and action, as the room's last snapshot of them says. */
export function seenFighter(fighter: Float64Array): { readonly statuses: Statuses; readonly action: Action } {
  let seen = read.get(fighter);
  if (!seen) {
    seen = { statuses: statusesOf(fighter), action: glanceView(glanceFrom(fighter)).action };
    read.set(fighter, seen);
  }
  return seen;
}
