import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeRenderer } from '../combat/nodes.test.ts';
import type { SeaFightModel } from '../plus/seaFight.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { PHONE } from '../player/phone.ts';
import type { FightVessel } from '../rules/fightRules.ts';
import { shipAbilities } from '../ships/shipAbilities.ts';
import type { Box } from '../ui/quads.ts';
import { Interface } from '../ui/ui.ts';
import { Hud } from './hud.ts';

/** The own ship's guns as the story's first fight stands them (`shipAbilities`, the game's own). */
const VESSEL: FightVessel = {
  ship: [0, 0, 0, 0, 0, 0, 0, 2],
  pose: [0, 0, 0, 0],
  hull: 60,
  max_hull: 60,
  sail: 40,
  max_sail: 40,
  crew: 10,
  max_crew: 10,
  state: 'afloat',
  fires: 0,
  guns: { left: [3, 0, 0, 0], progress: [0.5, 1, 1, 1], load: 'round', braced: false, barrels: 4 },
  boost: [0, 1],
};

/** A sea fight as the story's first shows it: the own ship's guns, burst, brace and load, a hostile sloop's card. */
const FIGHT: SeaFightModel = {
  ship: {
    name: 'Your Sloop',
    hull: 1,
    sail: 1,
    crew: 1,
    fire: false,
    helm: 'Sail 100%',
    abilities: shipAbilities(VESSEL, null),
  },
  card: {
    name: 'Tithe Sloop',
    sub: 'Sloop - 701 m',
    hull: 1,
    sail: 1,
    state: 'afloat',
    hostile: true,
    boardKey: null,
    faction: 1,
    band: 'orange',
  },
  tally: null,
  warn: null,
};

const meets = (one: Box, two: Box) =>
  one.x < two.x + two.width && two.x < one.x + one.width && one.y < two.y + two.height && two.y < one.y + one.height;

test("on a phone at sea the tracker's column stands under the hostile ship's card and the guns' row", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [360, 780],
      [844, 390],
    ] as const) {
      Object.assign(PHONE, { width, height, upright: height >= width });
      const [ui, hud] = [new Interface(fakeRenderer()), new Hud()];
      hud.veil(null);
      hud.seaFight(FIGHT);
      hud.tasks.show({
        name: 'Prologue',
        task: 'Defeat their crews',
        steps: [
          { text: 'Ships left', count: '3' },
          { text: 'Their men', count: '30' },
        ],
      });
      // The rail stands under what last stood, so a few frames lay it as the game's do.
      for (let frame = 0; frame < 4; frame++) {
        ui.frame({ width, height, scale: 1 }, [], 1 / 60, true);
        ui.draw(hud.node(ui));
      }
      const [rail, card, guns] = ['hud:rail', 'fight-card', 'fight-ship'].map((id) => ui.boxOf(id));
      // Sideways the rail would cross the card (the target's plate stands over its column): it gives way there.
      assert.ok(card && guns && (rail || width > height), `${width}x${height}: all laid`);
      if (!rail) continue;
      for (const [name, box] of [
        ['card', card],
        ['guns', guns],
      ] as const)
        assert.ok(
          !meets(rail, box),
          `${width}x${height}: the rail ${JSON.stringify(rail)} on the ${name} ${JSON.stringify(box)}`,
        );
    }
  }));
