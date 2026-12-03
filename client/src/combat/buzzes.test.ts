import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AttackFeel } from './attackFeel.ts';
import { BUZZ } from './buzzes.ts';
import { EVENT, HOW } from './cues.ts';
import { Foresight } from './foresight.ts';
import type { FightEvent } from '../network/messages.ts';
import { onPhone } from '../player/fingersForTests.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import type { FighterView } from '../rules/fighters.ts';
import { sendBuzzFrom } from '../ui/page.ts';

const BODY = { action: { kind: 'idle' } } as unknown as FighterView;

/** The buzzes the page is asked for while `run` runs, as a worker's are sent to it. */
function buzzed(run: () => void): (readonly number[])[] {
  const sent: (readonly number[])[] = [];
  sendBuzzFrom((pattern) => void sent.push(pattern));
  try {
    run();
  } finally {
    sendBuzzFrom(null as never);
  }
  return sent;
}

/** The room's word on the player 1's swing hitting fighter 7 with stroke 2 at room tick `tick`. */
const told = (tick: number, amount = 30): FightEvent => ({
  tick: BigInt(tick),
  kind: EVENT.hit,
  how: HOW.swing,
  striker: 1,
  defender: 7,
  amount,
  stroke: 2,
  crit: false,
});

test("on a phone the player's own blow buzzes as its hit is foreseen, with the hit-stop, and once", () =>
  onPhone(() => {
    const foresight = new Foresight();
    const feel = new AttackFeel({} as CombatRules, 1 / 60);
    const frame = (events: readonly FightEvent[]) => feel.frame(events, BODY, 1, 1 / 60, new Set(), foresight.take());
    foresight.foresee([{ defender: 7, damage: 24, stroke: 2, crit: false }], 1, 100);
    const landing = buzzed(() => frame([]));
    assert.deepEqual(landing, [BUZZ.landed], 'the frame the blow is foreseen');
    // Its hit-stop struck on that frame holds the player from the next, as made (`HitStops`).
    assert.deepEqual(
      buzzed(() => frame([])),
      [],
    );
    assert.equal(feel.shownSeconds(1, 1 / 60), 0, 'the hit-stop holds the player from the next frame');
    // The room's word comes a round trip later, its hit felt already.
    const word = buzzed(() => frame([foresight.felt(told(104), 1, { tick: 104n, spells: [] })]));
    assert.deepEqual(word, [], 'never again at the room word');
  }));

test("a hit the page did not foresee (another's view of it, a shot) still buzzes at the room's word", () =>
  onPhone(() => {
    const foresight = new Foresight();
    const feel = new AttackFeel({} as CombatRules, 1 / 60);
    const sent = buzzed(() =>
      feel.frame(
        [foresight.felt(told(104), 1, { tick: 104n, spells: [] })],
        BODY,
        1,
        1 / 60,
        new Set(),
        foresight.take(),
      ),
    );
    assert.deepEqual(sent, [BUZZ.landed]);
  }));
