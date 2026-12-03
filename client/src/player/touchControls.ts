// The phone's touches as the controls the game hears, where the player is. On foot the stick walks and,
// leant to its rim, runs; a tap swings (with a bow or a gun drawn, fires), or uses the thing tapped; a hold guards
// (draws the bow), its start the guard's press that times the parry; a finger held down on a thing that can be used
// holds Use instead (a gather, a chest's opening); a swipe dodges its way. At the helm the stick steers and sails. In a
// sea fight the stick steers and sets the sails, and the gesture finger held brings the guns to bear, dragged turns
// their aim, and lifted fires. A tap also moves a waiting line of the dialogue on.
import type { BindId, Context } from './binds.ts';
import { LEAN } from './pad.ts';
import type { Spot, TouchRead, Way } from './touch.ts';

/** What the touches do this frame: the controls held, how far each is pressed (a lean), the controls pressed for this
 *  frame alone (a tap's), and how far the view is turned by a drag, CSS pixels. */
export interface TouchActs {
  readonly held: ReadonlySet<BindId>;
  readonly amounts: ReadonlyMap<BindId, number>;
  readonly taps: ReadonlySet<BindId>;
  readonly look: Way;
}

export const NO_ACTS: TouchActs = { held: new Set(), amounts: new Map(), taps: new Set(), look: { x: 0, y: 0 } };

/** The four ways a stick leans, as the controls `[up, down, left, right]` hear them where the player is. */
const STICK_WAYS: Partial<Record<Context, readonly [BindId, BindId, BindId, BindId]>> = {
  foot: ['forward', 'back', 'left', 'right'],
  helm: ['sailOn', 'heaveTo', 'steerLeft', 'steerRight'],
  fight: ['sailsUp', 'sailsDown', 'fightLeft', 'fightRight'],
};

/** Where the stick's ways press only once leant as far as the pad's stick must be (`LEAN`): at the helm a press of
 *  up sets sail and down heaves to, and in a sea fight each steps the sails and either way puts the helm hard over, so
 *  a thumb steering a little off straight neither sets sail nor heaves to. Their lean is heard however small. */
const LEANT_TO_PRESS: ReadonlySet<Context> = new Set(['helm', 'fight']);

/** The touches `read` as controls in `context`: with a ranged weapon drawn on foot (`ranged`), a tap is the guard's,
 *  which fires it, and a hold aims it and its lift fires; a tap on a thing `usable` says can be used uses it, and a
 *  hold begun on one holds Use. */
export function touchActs(
  read: TouchRead,
  context: Context,
  ranged: boolean,
  usable: (spot: Spot) => boolean = () => false,
  holdUses: boolean | null = null,
): TouchActs {
  if (context === 'menu') return NO_ACTS;
  const held = new Set<BindId>();
  const amounts = new Map<BindId, number>();
  const taps = new Set<BindId>();
  const ways = STICK_WAYS[context];
  if (ways) {
    const [up, down, left, right] = ways;
    // A swipe's way walks for the dodge on foot alone: at the helm and in a sea fight only the thumb leans the stick.
    const stick = context === 'foot' ? read.stick : (read.thumb ?? read.stick);
    const leans: readonly (readonly [BindId, number])[] = [
      [up, stick.y],
      [down, -stick.y],
      [left, -stick.x],
      [right, stick.x],
    ];
    const least = LEANT_TO_PRESS.has(context) ? LEAN : Number.MIN_VALUE;
    for (const [id, lean] of leans)
      if (lean > 0) {
        if (lean >= least) held.add(id);
        amounts.set(id, Math.min(1, lean));
      }
  }
  if (read.tap) taps.add('continue');
  let look: Way = { x: 0, y: 0 };
  if (context === 'foot') {
    if (read.running) held.add('run');
    if (read.tap) taps.add(usable(read.tap) ? 'use' : ranged ? 'guard' : 'swing');
    // Whether a hold uses is `holdUses` where its caller judged it as the finger went down, so a prompt gone mid-hold
    // (a chest opened) never turns it into a guard.
    const uses = holdUses ?? (!!read.from && usable(read.from));
    // With a ranged weapon a hold aims it (the swing's control, drawing a bow), held through the frame it lifts, whose
    // guard looses it, as the sea fight's aim fires; a hold a pinch or a swipe ended looses nothing.
    const hold: BindId = uses ? 'use' : ranged ? 'swing' : 'guard';
    const loosed = hold === 'swing' && read.holdEnded && !!read.lifted && !read.swipe;
    if (read.holding || loosed) held.add(hold);
    if (loosed) taps.add('guard');
    // A hold begun and ended between two frames still presses the guard (or Use), for that frame.
    else if (!read.holding && read.holdBegan) taps.add(hold);
    if (read.swipe) taps.add('dodge');
  } else if (context === 'fight') {
    // The aim stays held through the frame its finger lifts, so the fire comes while it is aimed; the next frame lets
    // it go, as the pad's trigger let go does, which holds fire only where nothing fired.
    if (read.pressing || read.lifted) held.add('aim');
    if (read.lifted) taps.add('fire');
    look = read.drag;
  }
  return { held, amounts, taps, look };
}
