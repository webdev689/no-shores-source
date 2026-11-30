import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Doing } from '../player/playerMoves.ts';
import { foeDress } from '../player/foeDress.ts';
import type { FoeType } from '../rules/roster.ts';
import { BEASTS, beastAnims, beastMove, beastStature, isBeast } from './beasts.ts';
import { headShare, lockHeight } from './foePlate.ts';
import { HEAD_M, PLATE_OVER_M } from './plateSight.ts';
import { TELL_SHARE } from './lattice.ts';

const STILL: Doing = {
  mode: 'ground',
  moving: false,
  running: false,
  crouched: false,
  mounted: false,
  speed: 0,
  vz: 0,
  over: 0,
  drawn: true,
  right: null,
  left: null,
  blow: null,
  cast: null,
  act: null,
  fight: null,
};
const frames = (anim: string) => ({ rat_walk: 8, rat_attack: 6, rat_death: 4, bat_idle: 4 })[anim] ?? 1;
const move = (body: string, doing: Partial<Doing>) => beastMove(body, { ...STILL, ...doing }, frames);

test('each Wildlife type stands in its beast body, wearing and holding nothing', () => {
  for (const [type, body] of Object.entries(BEASTS)) {
    const dress = foeDress({ type: Number(type), right: '', left: '' } as FoeType);
    assert.ok(dress, body);
    assert.equal(dress.body, body);
    assert.deepEqual([dress.outfit.garments, dress.outfit.armour, dress.outfit.hair], [[], {}, null]);
    assert.ok(isBeast(body));
  }
  assert.equal(isBeast('male'), false);
  assert.equal(move('husk', {}), null, 'a body not a beast plays as it would');
});

test('a beast warms the five moves the forge draws it in', () => {
  assert.deepEqual(beastAnims('rat'), ['rat_idle', 'rat_walk', 'rat_attack', 'rat_hurt', 'rat_death']);
});

test('a beast idles, walks and scurries in its own moves, looping', () => {
  assert.deepEqual(move('bat', {}), { anim: 'bat_idle', frame: null, frameSeconds: 1 / 10 });
  assert.deepEqual(move('rat', { moving: true }), { anim: 'rat_walk', frame: null, frameSeconds: 1 / 14 });
  assert.deepEqual(move('rat', { moving: true, running: true }), {
    anim: 'rat_walk',
    frame: null,
    frameSeconds: 1 / 20,
  });
  assert.equal(move('rat', { fight: { kind: 'dodge', progress: 0.3 } })?.anim, 'rat_walk');
});

test('a beast bites through its attack, held in its first frames while a telegraphed blow is told', () => {
  assert.deepEqual(move('rat', { blow: { direction: 'right', second: false, progress: 0.5 } }), {
    anim: 'rat_attack',
    frame: 3,
    frameSeconds: 0,
  });
  const told = move('rat', { fight: { kind: 'windup', stroke: 'thrust', progress: 0.99 } });
  assert.equal(told?.anim, 'rat_attack');
  assert.ok((told?.frame ?? 99) <= Math.floor(TELL_SHARE * 6), `held in its tell: ${told?.frame}`);
  assert.deepEqual(move('rat', { fight: { kind: 'overreach', stroke: 'thrust', progress: 0 } })?.frame, 5);
});

test('a beast struck flinches, knocked down lies struck, and dying falls to its last frame and stays', () => {
  assert.equal(move('rat', { fight: { kind: 'struck', progress: 0.5 } })?.anim, 'rat_hurt');
  assert.equal(move('rat', { fight: { kind: 'down', progress: 0.5 } })?.anim, 'rat_hurt');
  const falls = [0, 0.3, 0.6, 1, 3].map((progress) => move('rat', { fight: { kind: 'dead', progress } })?.frame);
  assert.deepEqual(falls, [0, 1, 2, 3, 3]);
});

test("each beast's bar sits just over its drawn top, its lock mark on it; a man's stay where they were", () => {
  // Each beast's top as tools/beasts/ draws it, side on (the bat's body in flight, not its raised wings), metres.
  const DRAWN = { rat: 0.77, bat: 1.45, spider: 1.31, scorpion: 0.95 };
  for (const [type, body] of Object.entries(BEASTS)) {
    const stature = beastStature(Number(type));
    const top = DRAWN[body as keyof typeof DRAWN];
    assert.ok(stature !== undefined && Math.abs(stature * HEAD_M - top) < 0.1, `${body}: ${stature} for ${top} m`);
    const bar = PLATE_OVER_M * headShare({ rank: 1, stature });
    assert.ok(bar > top && bar < top + 0.3, `${body}: its bar ${bar.toFixed(2)} m just over its top ${top} m`);
    assert.ok(lockHeight({ stature }) < top, `${body}: its lock mark on it`);
  }
  assert.equal(beastStature(2), undefined, 'a Collector is a man');
  assert.equal(headShare({ rank: 1 }), 1);
  assert.equal(headShare({ rank: 5 }), 1.5, "a Boss's as its rank draws it");
  assert.equal(lockHeight({}), 1.1, "a man's lock mark at his chest, whatever his rank");
});
