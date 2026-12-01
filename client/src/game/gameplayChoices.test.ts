import assert from 'node:assert/strict';
import { test } from 'node:test';
import { item, state } from '../network/gearForTests.ts';
import type { Cards } from '../player/cards.ts';
import { plainDress } from '../player/dressing.ts';
import { Walker } from '../player/walker.ts';
import { type Dressed, dressInGear } from './footFigures.ts';
import { HELMET, helmetShown } from './gameplayChoices.ts';

const sets = ['leather', 'chain', 'iron', 'steel', 'knights'];
const wardrobe = {
  sets: { helm: sets, pauldrons: sets, cuirass: sets, gauntlets: sets, greaves: sets, boots: sets },
  garments: [],
  right: ['sword_iron'],
  left: [],
  hairStyles: ['crop'],
};

test('with the helmet hidden the figure is dressed without its helm, the rest kept; shown again, it is back', () => {
  const walker = Object.assign(Object.create(Walker.prototype) as Walker, {
    player: { mounted: false, loadout: 0 },
    you: { dress: plainDress('human', 0.3) },
  });
  const forge = { wardrobe: () => wardrobe } as unknown as Cards;
  const dressed: Dressed = { gear: null, loadout: 0 };
  const gear = state({
    items: [
      item({ id: 1, kind: 2, at: 2 }),
      item({ id: 2, kind: 13, rarity: 2, at: 4 }),
      item({ id: 3, kind: 14, rarity: 2, at: 5 }),
    ],
  });
  assert.equal(helmetShown(), true, 'shown unless chosen otherwise');
  try {
    dressInGear(walker, forge, gear, dressed);
    const helm = walker.you.dress.outfit.armour.helm;
    assert.ok(helm, 'the helm worn');
    HELMET.set('hidden');
    dressInGear(walker, forge, gear, dressed);
    assert.equal(walker.you.dress.outfit.armour.helm, undefined, 'the head bare, the gear unchanged');
    assert.ok(walker.you.dress.outfit.armour.cuirass, 'the rest of the armour kept');
    assert.equal(walker.you.dress.outfit.right, 'sword_iron');
    HELMET.set('shown');
    dressInGear(walker, forge, gear, dressed);
    assert.equal(walker.you.dress.outfit.armour.helm, helm, 'dressed again with it once shown');
  } finally {
    HELMET.set('shown');
  }
});
