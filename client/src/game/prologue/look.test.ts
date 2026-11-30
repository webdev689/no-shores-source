import assert from 'node:assert/strict';
import { test } from 'node:test';
import { outfitLayers } from '../../forge/outfit.ts';
import { MADE_HAIR_COLOURS, hairRamp } from '../../forge/skins.ts';
import type { SeenPlayer } from '../../network/messages.ts';
import type { Cards } from '../../player/cards.ts';
import { figureOf } from '../../player/dressing.ts';
import type { Placed } from '../../player/figures.ts';
import { OtherPlayers } from '../../player/others.ts';
import type { Body } from '../../rules/movementRules.ts';
import {
  BEARDS,
  FIRST_LOOK,
  HAIR_COLOURS,
  type Look,
  armouredDress,
  hairStylesOf,
  keepLook,
  keptLook,
  plainDressOf,
  withBody,
  withHair,
  withRace,
  withTone,
} from './look.ts';

/** A stand-in for the browser's storage. */
function shelf(): Storage & { readonly held: Map<string, string> } {
  const held = new Map<string, string>();
  return {
    held,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
  } as unknown as Storage & { readonly held: Map<string, string> };
}

const felid: Look = {
  body: 'female',
  race: 'felid',
  tone: 0.3,
  hair: { style: 'braid', colour: 'auburn', beard: null },
};
const plain = { colour: 'red', beard: null } as const;

test('a kept look comes back as it was kept, under noshores.look', () => {
  const kept = shelf();
  keepLook(kept, felid);
  assert.ok(kept.held.has('noshores.look'));
  assert.deepEqual(keptLook(kept), felid);
  keepLook(kept, { ...FIRST_LOOK, race: 'anole', hair: null });
  assert.deepEqual(keptLook(kept), { ...FIRST_LOOK, race: 'anole', hair: null });
});

test('nothing kept, or anything malformed, is no look', () => {
  const kept = shelf();
  assert.equal(keptLook(kept), null);
  const refused: unknown[] = [
    'not json',
    null,
    [],
    { ...felid, body: 'horse' },
    { ...felid, race: 'orc' },
    { ...felid, race: 'toString' },
    { ...felid, tone: 2 },
    { ...felid, tone: Number.NaN },
    { ...felid, tone: '0.5' },
    { ...felid, hair: { ...felid.hair, style: 'crop' } },
    { ...felid, hair: { ...felid.hair, colour: 'purple' } },
    { ...felid, hair: { ...felid.hair, beard: 'full' } },
    { ...felid, body: 'male', hair: { ...felid.hair, style: 'crop', beard: 'goatee' } },
    { ...felid, hair: 'braid' },
    { ...felid, race: 'anole' },
    { ...felid, hair: null },
    { body: 'male', race: 'human', tone: 0.5 },
  ];
  for (const value of refused) {
    kept.held.set('noshores.look', typeof value === 'string' ? value : JSON.stringify(value));
    assert.equal(keptLook(kept), null, JSON.stringify(value));
  }
});

test('the first look is a human with hair the body can wear', () => {
  assert.equal(FIRST_LOOK.race, 'human');
  assert.ok(FIRST_LOOK.hair && hairStylesOf(FIRST_LOOK.body).includes(FIRST_LOOK.hair.style));
  assert.ok(FIRST_LOOK.hair && HAIR_COLOURS.includes(FIRST_LOOK.hair.colour));
});

test('the prologue dress is steel armour with no helm, the sword sheathed at the hip and the kite shield slung', () => {
  const dress = armouredDress(felid);
  assert.ok(!('helm' in dress.outfit.armour));
  assert.deepEqual(dress.outfit.armour, {
    pauldrons: 'steel',
    cuirass: 'steel',
    gauntlets: 'steel',
    greaves: 'steel',
    boots: 'steel',
  });
  assert.equal(dress.outfit.right, 'sword_steel');
  assert.equal(dress.outfit.left, 'shield_kite_steel');
  assert.equal(dress.outfit.drawn, false);
  // Every layer a forge body might draw: put away, the sword's sheath and the slung shield are worn, neither in hand.
  const everything = new Proxy({}, { get: () => ['idle'] }) as Record<string, readonly string[]>;
  const { gear } = outfitLayers(dress.outfit, everything, 'idle');
  assert.ok(gear.includes('sheath_sword') && gear.includes('slung_shield_kite_steel'), gear.join(' '));
  assert.ok(!gear.includes('sword_steel') && !gear.includes('shield_kite_steel'), 'nothing in hand');
  assert.deepEqual([dress.body, dress.race, dress.tone, dress.outfit.hair], ['female', 'felid', 0.3, felid.hair]);
});

test('the everyday dress is the plain one, in the look', () => {
  const dress = plainDressOf(felid);
  assert.deepEqual(dress.outfit.armour, {});
  assert.equal(dress.outfit.right, 'sword_iron');
  assert.equal(dress.outfit.drawn, false);
  assert.ok(dress.outfit.garments.includes('shirt_long_v'));
  assert.deepEqual([dress.body, dress.race, dress.tone, dress.outfit.hair], ['female', 'felid', 0.3, felid.hair]);
});

test('an Anole has no hair, and hair comes back on leaving it', () => {
  const anole = withRace(felid, 'anole');
  assert.equal(anole.hair, null);
  assert.equal(withHair(anole, { ...plain, style: 'braid' }), anole);
  const human = withRace(anole, 'human');
  assert.ok(human.hair && hairStylesOf('female').includes(human.hair.style));
  assert.deepEqual(withRace(felid, 'human').hair, felid.hair);
});

test('every race takes a tone, kept through a race change: a Felid and an Anole as the shade of their own', () => {
  assert.equal(withTone(felid, 0.9).tone, 0.9);
  assert.equal(withTone(withRace(felid, 'anole'), 0.1).tone, 0.1);
  assert.equal(withTone(felid, -1).tone, 0);
  const human = withTone(withRace(felid, 'human'), 0.9);
  assert.equal(human.tone, 0.9);
  assert.equal(withRace(withRace(human, 'anole'), 'human').tone, 0.9);
  assert.equal(withTone(human, 7).tone, 1);
});

test('a body change keeps the hair colour but takes a style that body has', () => {
  assert.equal(withBody(felid, 'female'), felid);
  const male = withBody(felid, 'male');
  assert.equal(male.body, 'male');
  assert.ok(male.hair && hairStylesOf('male').includes(male.hair.style));
  assert.equal(male.hair?.colour, 'auburn');
  assert.equal(withBody({ ...felid, race: 'anole', hair: null }, 'male').hair, null);
  assert.equal(withHair(male, { ...plain, style: 'braid' }), male);
});

test('a look kept before beards wears none', () => {
  const kept = shelf();
  const old = { body: 'male', race: 'human', tone: 0.5, hair: { style: 'tied', colour: 'grey' } };
  kept.held.set('noshores.look', JSON.stringify(old));
  assert.deepEqual(keptLook(kept)?.hair, { style: 'tied', colour: 'grey', beard: null });
});

test('a man chooses a beard, and a body change drops it', () => {
  const man = withBody(felid, 'male');
  assert.ok(man.hair);
  for (const beard of BEARDS) assert.equal(withHair(man, { ...man.hair, beard }).hair?.beard, beard);
  const bearded = withHair(man, { ...man.hair, style: 'bald', beard: 'full' });
  assert.deepEqual(bearded.hair, { style: 'bald', colour: 'auburn', beard: 'full' });
  assert.deepEqual(withBody(bearded, 'female').hair, { style: 'long', colour: 'auburn', beard: null });
  assert.equal(withHair(felid, { ...plain, style: 'braid', beard: 'full' }), felid);
  const kept = shelf();
  keepLook(kept, bearded);
  assert.deepEqual(keptLook(kept), bearded);
});

test("Skyrim's styles stand beside the first ones on each body", () => {
  assert.deepEqual(hairStylesOf('male'), ['crop', 'shoulder', 'tied', 'bald', 'topknot', 'warrior', 'crest']);
  assert.deepEqual(hairStylesOf('female'), [
    'long',
    'short',
    'braid',
    'tails',
    'crown',
    'bun',
    'sidebraid',
    'ponytail',
  ]);
});

test('a browser that keeps nothing still lets the look be chosen: keeping it never throws', () => {
  const full = {
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.doesNotThrow(() => keepLook(full, FIRST_LOOK));
});

test('the five made hair colours are chosen and kept; a look kept before them still reads', () => {
  for (const colour of ['raven', 'chestnut', 'copper', 'ash', 'platinum']) {
    const look = withHair(felid, { style: 'braid', colour, beard: null });
    assert.equal(look.hair?.colour, colour);
    const kept = new Map<string, string>();
    keepLook({ setItem: (key, value) => kept.set(key, value) }, look);
    assert.deepEqual(keptLook({ getItem: (key) => kept.get(key) ?? null }), look);
  }
  // A look as a browser keeps it, written out by hand.
  const old = '{"body":"male","race":"felid","tone":0.8,"hair":{"style":"crop","colour":"grey"}}';
  assert.deepEqual(keptLook({ getItem: () => old }), {
    body: 'male',
    race: 'felid',
    tone: 0.8,
    hair: { style: 'crop', colour: 'grey', beard: null },
  });
  assert.equal(HAIR_COLOURS.length, 12);
  assert.ok(
    MADE_HAIR_COLOURS.every((colour) => HAIR_COLOURS.includes(colour)),
    'each made colour is offered',
  );
});

test("another page draws a player's chosen shade and made hair colour from the dress their page wrote", () => {
  const placed: Placed[] = [];
  const others = new OtherPlayers({
    place: (dress, x, y, facing) => {
      const one: Placed = { id: 2, x, y, z: 0, facing, dress, anim: 'idle', frame: null, spin: false };
      placed.push(one);
      return one;
    },
    remove: () => undefined,
  });
  // The dress as the player's own page writes it for the room to pass on (walker.ts `lookDress`).
  const look = {
    body: 'male',
    race: 'felid',
    tone: 0.15,
    hair: { style: 'crop', colour: 'chestnut', beard: null },
  } as const;
  const written = JSON.stringify(plainDressOf(look));
  others.take({ dressed: [{ player: 7, dress: written }] });
  const forge = { draws: () => false } as unknown as Cards;
  others.seen([seenAt(7)], 1, forge);
  const dress = others.placed.get(7)?.dress;
  assert.ok(dress);
  const figure = figureOf(dress, { body_khajiit: ['idle'], hair_crop: ['idle'] }, 'idle');
  assert.equal(figure.tone, 0.15, 'the shade reaches their figure');
  assert.equal(figure.hair?.colour, 'chestnut');
  const ramp = (light: number) =>
    Array.from({ length: 16 }, (unused, step) => [light * step, light * step, 9] as const);
  const forgeHair = { bodies: { male: { '*': { brown: ramp(8), auburn: ramp(10) } } } };
  assert.equal(
    hairRamp(forgeHair, figure.body, figure.race, figure.hair?.colour ?? '')?.length,
    16,
    'drawn in its ramp',
  );
});

const seenAt = (player: number): SeenPlayer => ({
  player,
  acknowledged: 0,
  body: BODY,
  fighter: new Float64Array(),
  standing: { kind: 'inside' },
  anim: '',
  frame: 0,
  facing: 0,
});

const BODY: Body = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  facing: 0,
  mode: 'ground',
  crouched: false,
  crouch: 0,
  grounded: 1,
  over: null,
  lip: 0,
  moving: false,
};
