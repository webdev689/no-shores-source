import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SeenPlayer } from '../network/messages.ts';
import { ACTION_AT, STATUS_FLOATS, UNTRIMMED_FLOATS } from '../rules/fighters.ts';
import type { Body } from '../rules/movementRules.ts';
import type { Cards } from './cards.ts';
import { figureOf, plainDress } from './dressing.ts';
import type { Placed } from './figures.ts';
import { OtherPlayers, dressNow, moveOf, ridersOf, showOther } from './others.ts';

const body: Body = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  facing: 0,
  mode: 'ground',
  grounded: 1,
  over: null,
  lip: 0,
  moving: false,
};

test('another player plays the move their body is in: standing, walking, running, in the air or on a wall', () => {
  assert.equal(moveOf(body), 'idle');
  assert.equal(moveOf({ ...body, moving: true, vy: -4.43 }), 'walk');
  assert.equal(moveOf({ ...body, moving: true, vy: -7.59 }), 'run');
  assert.equal(moveOf({ ...body, mode: 'air' }), 'jump');
  assert.equal(moveOf({ ...body, mode: 'hang', moving: true }), 'shimmy');
  assert.equal(moveOf({ ...body, mode: 'vault' }), 'vault');
});

test('other players are placed in their own dress, moved as the room saw them, and taken away once it stops seeing them', () => {
  const shown: Placed[] = [];
  const others = new OtherPlayers({
    place: (dress, x, y, facing) => {
      const placed: Placed = {
        id: shown.length + 2,
        x,
        y,
        z: 0,
        facing,
        dress,
        anim: 'idle',
        frame: null,
        spin: false,
      };
      shown.push(placed);
      return placed;
    },
    remove: (placed) => shown.splice(shown.indexOf(placed), 1),
  });
  const forge = { draws: () => false } as unknown as Cards;
  const seen = (player: number, x: number): SeenPlayer => ({
    player,
    acknowledged: 0,
    body: { ...body, x },
    fighter: new Float64Array(),
    standing: { kind: 'inside' },
    anim: '',
    frame: 0,
    facing: 0,
  });
  const robed = plainDress('felid', 0.4);
  const named = { player: 7, name: 'Mariner', level: 20, menu: true, tag: 'SALT' };
  others.take({
    dressed: [
      { player: 7, dress: JSON.stringify(robed) },
      { player: 8, dress: '{ not a dress' },
    ],
    plates: [named],
  });
  assert.deepEqual(others.plateOf(7), named, "a player's plate is kept as the room sent it");
  assert.equal(others.plateOf(8), null, 'none before the room sends one');
  others.seen([seen(1, 0), seen(7, 3), seen(8, 5)], 1, forge);
  assert.deepEqual([...others.placed.keys()], [7, 8], 'all but their own');
  assert.deepEqual(others.placed.get(7)?.dress, robed, 'in the dress they sent');
  assert.equal(others.placed.get(8)?.dress.race, 'human', 'a broken dress keeps a plain one');
  others.seen([seen(1, 0), seen(7, 4)], 1, forge);
  assert.deepEqual(
    shown.map((placed) => placed.x),
    [4],
    'moved, and the one gone taken away',
  );
  // One the room no longer sees has left it: what it held of them goes too, so a long stay keeps nothing of the gone.
  others.seen([seen(1, 0)], 1, forge);
  assert.equal(others.plateOf(7), null, "a gone player's plate is let go");
  others.take({ dressed: [{ player: 7, dress: JSON.stringify(robed) }], plates: [named] });
  others.clear();
  assert.equal(shown.length, 0);
  assert.equal(others.plateOf(7), null, 'and every plate as the room is left');
});

test('another player drinking has their weapon put away at once, from the snapshot, and back in hand after', () => {
  const armed = { ...plainDress('human', 0.6), outfit: { ...plainDress('human', 0.6).outfit, drawn: true } };
  const doing = (kind: number) => Object.assign(new Float64Array(UNTRIMMED_FLOATS), { [ACTION_AT]: kind });
  assert.equal(dressNow(armed, doing(13)).outfit.drawn, false, 'drinking: put away');
  assert.equal(dressNow(armed, doing(0)), armed, 'at rest: as they dress');
  assert.equal(dressNow(armed, doing(0), 'horsegallop').outfit.drawn, false, 'riding: put away');
  assert.equal(dressNow(armed, doing(0), 'whistle').outfit.drawn, false, 'whistling: put away');
  assert.equal(dressNow(armed, null), armed, 'no fighter: as they dress');
  const placed: Placed[] = [];
  const others = new OtherPlayers({
    place: (dress, x, y, facing) => {
      const one: Placed = { id: 2, x, y, z: 0, facing, dress, anim: 'idle', frame: null, spin: false };
      placed.push(one);
      return one;
    },
    remove: () => undefined,
  });
  others.take({ dressed: [{ player: 7, dress: JSON.stringify(armed) }] });
  const forge = { draws: () => false } as unknown as Cards;
  const seen = (kind: number): SeenPlayer => ({
    player: 7,
    acknowledged: 0,
    body,
    fighter: doing(kind),
    standing: { kind: 'inside' },
    anim: '',
    frame: 0,
    facing: 0,
  });
  others.seen([seen(13)], 1, forge);
  assert.equal(others.placed.get(7)?.dress.outfit.drawn, false);
  others.seen([seen(0)], 1, forge);
  assert.equal(others.placed.get(7)?.dress.outfit.drawn, true);
  // Their page's quaff shows where this page's forge draws it; else they stand as their body does.
  const quaffing = { ...seen(13), anim: 'quaff', frame: 2 };
  others.seen([quaffing], 1, { draws: (body: string, anim: string) => !!body && anim === 'quaff' } as unknown as Cards);
  assert.deepEqual([others.placed.get(7)?.anim, others.placed.get(7)?.frame], ['quaff', 2]);
  others.seen([quaffing], 1, forge);
  assert.deepEqual([others.placed.get(7)?.anim, others.placed.get(7)?.frame], ['idle', null]);
});

test('other players ride as they are drawn, each boosted as the room last stepped their body', () => {
  const figure = (id: number, anim: string): Placed => {
    const dress = plainDress('human', 0.5);
    return { id, x: id, y: 2, z: 0.5, facing: 1, dress, anim, frame: null, spin: false };
  };
  const placed = new Map([
    [7, figure(7, 'horsegallop')],
    [8, figure(8, 'walk')],
    [9, figure(9, 'horseidle')],
  ]);
  const seen = (player: number, boosting: number): SeenPlayer => ({
    player,
    acknowledged: 0,
    body: { ...body, boosting },
    fighter: null,
    standing: { kind: 'inside' },
    anim: '',
    frame: 0,
    facing: 0,
  });
  const riders = ridersOf(
    placed,
    new Map([
      [7, seen(7, 2.5)],
      [8, seen(8, 0)],
    ]),
  );
  assert.deepEqual(riders, [
    { id: 7, feet: [7, 2, 0.5], facing: 1, mounted: true, boosting: 2.5 },
    { id: 8, feet: [8, 2, 0.5], facing: 1, mounted: false, boosting: 0 },
    { id: 9, feet: [9, 2, 0.5], facing: 1, mounted: true, boosting: 0 },
  ]);
});

test('another player an Anima holds has their weapon put away, and aloft faces their aim as the rules hold them', () => {
  const armed = { ...plainDress('human', 0.6), outfit: { ...plainDress('human', 0.6).outfit, drawn: true } };
  const holding = (status: number) =>
    Object.assign(new Float64Array(UNTRIMMED_FLOATS), { [UNTRIMMED_FLOATS - STATUS_FLOATS + status]: 300 });
  assert.equal(dressNow(armed, holding(7)).outfit.drawn, false, 'holding the Lashes: put away');
  assert.equal(dressNow(armed, holding(6)).outfit.drawn, false, 'aloft: put away');
  assert.equal(dressNow(armed, null, 'lashrwalk').outfit.drawn, false, "in an Anima's move: put away");
  const placed: Placed = { id: 2, x: 0, y: 0, z: 0, facing: 0, dress: armed, anim: 'idle', frame: null, spin: false };
  const seen = { player: 2, body: { ...body, facing: 1.5 }, anim: 'cast', frame: 2, facing: 0.2 };
  showOther(placed, { ...seen, fighter: holding(6) } as unknown as SeenPlayer, () => true);
  assert.equal(placed.facing, 1.5, 'aloft, as the rules face their body: along the aim');
  showOther(placed, { ...seen, fighter: holding(7) } as unknown as SeenPlayer, () => true);
  assert.equal(placed.facing, 0.2, 'on foot, as their own screen faced');
});

test('while Tempest or the Lashes are out the worn weapons are not drawn on the figure, and come back as it ends', () => {
  const worn = plainDress('human', 0.6);
  const holding = (status: number) =>
    Object.assign(new Float64Array(UNTRIMMED_FLOATS), { [UNTRIMMED_FLOATS - STATUS_FLOATS + status]: 300 });
  const layers = { body: ['idle'], sword_iron: ['idle'], sheath_sword: ['idle'], scabbard_sword: ['idle'] };
  const gear = (fighter: Float64Array | null, anim = 'idle') =>
    figureOf(dressNow(worn, fighter, anim), layers, anim).gear;
  assert.ok(gear(null).includes('sheath_sword'), 'at the hip on foot');
  assert.ok(!gear(holding(6)).some((layer) => /sword/.test(layer)), 'aloft: none');
  assert.ok(!gear(holding(7)).some((layer) => /sword/.test(layer)), 'holding the Lashes: none');
  assert.ok(gear(new Float64Array(UNTRIMMED_FLOATS)).includes('sheath_sword'), 'back as it ends');
  // A page that sent its dress while the Anima held is drawn armed again once the room's snapshot says it ended.
  const sent = dressNow(worn, holding(6));
  assert.ok(figureOf(dressNow(sent, null), layers, 'idle').gear.includes('sheath_sword'));
});

test("another player working a life skill shows the page's move for it, the weapon put away", () => {
  const placed: Placed[] = [];
  const asked: number[] = [];
  const others = new OtherPlayers({
    place: (dress, x, y, facing) => {
      const figure: Placed = { id: 2, x, y, z: 0, facing, dress, anim: 'idle', frame: null, spin: false };
      placed.push(figure);
      return figure;
    },
    remove: () => undefined,
    working: (work, seconds) => {
      asked.push(seconds);
      return work === 0 ? { move: 'fell', frame: 0 } : null;
    },
  });
  const forge = { draws: () => false } as unknown as Cards;
  const armed = { ...plainDress('human', 0.6), outfit: { ...plainDress('human', 0.6).outfit, drawn: true } };
  others.take({ dressed: [{ player: 7, dress: JSON.stringify(armed) }] });
  const seen = (work?: number): SeenPlayer => ({
    player: 7,
    acknowledged: 0,
    body,
    fighter: new Float64Array(),
    standing: { kind: 'inside' },
    anim: '',
    frame: 0,
    facing: 0,
    ...(work === undefined ? {} : { work }),
  });
  others.seen([seen(0)], 1, forge);
  assert.deepEqual([placed[0]?.anim, placed[0]?.frame], ['fell', 0], 'felling: its first frame');
  assert.equal(placed[0]?.dress.outfit.drawn, false, 'the weapon put away');
  assert.equal(asked[0], 0, 'its work just begun');
  assert.ok((others.workedFor(7) ?? -1) >= 0, "the page's clock on its work");
  others.seen([seen(1)], 1, forge);
  assert.equal(placed[0]?.anim, 'idle', 'a move the page shows none for: the figure stands as it is');
  assert.ok((asked[1] ?? -1) >= 0, 'as long into it as it has gone on');
  others.seen([seen()], 1, forge);
  assert.deepEqual([placed[0]?.anim, placed[0]?.dress.outfit.drawn], ['idle', true], 'done, the weapon in hand');
  assert.equal(others.workedFor(7), null, 'and no work to time');
});
