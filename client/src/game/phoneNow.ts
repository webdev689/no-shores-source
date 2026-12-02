// What a phone's drawn controls show each frame (`phoneControls.ts`), read from the game as it plays: where the player
// is, the stick's thumb, what the arc's buttons wear, how the body stands, which of the top's buttons act, and the
// thing the use prompt offers.
import type { PhoneArms } from '../combat/hud.ts';
import type { Context } from '../player/binds.ts';
import type { Input } from '../player/input.ts';
import type { Walker } from '../player/walker.ts';
import type { Shot } from './camera.ts';
import type { Use } from './footGear.ts';
import type { Hud } from './hud.ts';
import type { PhoneNow } from './phoneControls.ts';

/** How high over the ground the point a tap uses is taken, metres: a thing's or a person's middle. */
const USED_AT_M = 1;

/** What a frame on foot found: whether the held map can be raised, and whether the leave is offered. */
export interface FootOffers {
  map: boolean;
  leave: boolean;
}

/** The phone's controls this frame: none while a window, the sheet or the chat stands over the game (`covered`), a
 *  line of the dialogue box waits, a cutscene holds the view or the veil is up; in the story only while it is played
 *  on foot or at sea. */
export function phoneNowOf(game: {
  readonly input: Pick<Input, 'context' | 'touchNow'>;
  readonly hud: Pick<Hud, 'veiled' | 'veilWaits' | 'quiet' | 'usePrompt' | 'leaving'>;
  readonly covered: boolean;
  /** Whether a line of the dialogue box waits for a tap, the box standing over the foot of the view. */
  readonly speaking: boolean;
  readonly story: { readonly playing: boolean } | null;
  readonly arms: PhoneArms | null;
  readonly walker: Pick<Walker, 'player'>;
  readonly offers: FootOffers;
  readonly follow: boolean;
  readonly using: Pick<Use, 'at'> | null;
  readonly shot: Shot | null;
  readonly groundAt: (x: number, y: number) => number | null;
}): PhoneNow {
  const { input, hud, walker } = game;
  const away = game.covered || game.speaking || hud.veiled || hud.quiet || (game.story !== null && !game.story.playing);
  const where: Context | null = away ? null : input.context;
  const { body, mounted } = walker.player;
  const spot = game.using?.at ?? [body.x, body.y];
  const ground = game.groundAt(spot[0], spot[1]) ?? body.z;
  return {
    where,
    ring: input.touchNow.ring,
    arms: game.arms,
    body: mounted ? 'mounted' : body.mode === 'hang' || body.mode === 'climb' ? body.mode : 'ground',
    top: {
      map: game.offers.map,
      chat: game.story === null,
      horse: game.story === null,
      leave: game.offers.leave ? hud.leaving.held : null,
    },
    follow: game.follow,
    retry: hud.veilWaits,
    use: hud.usePrompt.showing && game.shot ? { shot: game.shot, at: [spot[0], spot[1], ground + USED_AT_M] } : null,
  };
}
