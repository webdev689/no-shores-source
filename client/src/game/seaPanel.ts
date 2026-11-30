// A sea fight as the tracker reads it: DFO's messages now, and the fight's task, which counts the ships still afloat
// and their men, and names the shot loaded and what it does, beside the keys that lay the guns and change it. The
// player's ship, the card and the broadside's warning are the drawn readout's (`combat/seaReadout.ts`), and DFO's
// messages are the HUD's toasts.
import { BINDS } from '../player/input.ts';
import type { FightView, ShotName } from '../rules/fightRules.ts';
import { keysOf } from './hints.ts';
import type { Quest } from './tasks.ts';

/** What each load does to the ship it strikes, as the rules weigh it against round shot (crates/naval/src/guns.rs). */
const SHOT_DOES: Readonly<Record<ShotName, string>> = {
  round: 'Round shot: holes their hull',
  grape: 'Grapeshot: cuts down their crew',
  chain: 'Chain shot: tears their sails, slowing them',
  heated: 'Heated shot: sets them alight',
};

/** A fight's frame as the HUD shows it: DFO's messages now, how many captains are still afloat, how many men they
 *  have between them, and the player's guns' load. */
export interface FightReadout {
  readonly said: readonly string[];
  readonly left: number;
  readonly men: number;
  readonly load: ShotName;
}

/** What the HUD shows of fight `view`, with the messages `said` now. */
export function readoutOf(view: FightView, said: readonly string[]): FightReadout {
  const captains = [view.captain, ...(view.others ?? [])];
  // Only hostile ships are theirs to beat: a friendly ship fighting beside them in a clash they joined is not.
  const afloat = captains.filter((each) => each.state === 'afloat' && each.hostile);
  const men = afloat.reduce((sum, each) => sum + Math.ceil(each.crew), 0);
  return { said, left: afloat.length, men, load: view.player.guns.load };
}

/** The task of a sea fight, under quest `name`, with `left` ships afloat and their `men`: by the naval rules a
 *  captain strikes once its men are gone (or its hull is beaten low), and a struck ship is beaten without sinking.
 *  Under it, the keys that change the shot, as bound now, and what the `load` in the guns does. */
export function seaFightQuest(name: string, { left, men, load }: Pick<FightReadout, 'left' | 'men' | 'load'>): Quest {
  // The wheel changes the shot only while the guns are laid (out of the aim it zooms), so the step names the aim too.
  const keys = keysOf('aim / Wheel|shotBack / Wheel|shotNext', BINDS.device, BINDS.now, true);
  return {
    name,
    task: 'Defeat their crews',
    steps: [
      { text: 'Ships left', count: left },
      { text: 'Their men', count: men },
      { text: 'No need to sink them' },
      { text: 'Aim, then change shot', note: SHOT_DOES[load], ...(keys.length > 0 && { keys }) },
    ],
  };
}
