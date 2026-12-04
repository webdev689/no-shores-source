import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import type { SeenPlayer, Standing } from '../network/messages.ts';
import type { FighterView, Statuses } from '../rules/fighters.ts';
import { SpellEffects } from './spellEffects.ts';
import { SpellSounds } from './spellSounds.ts';
import type { HeardFight } from './worldSounds.ts';

const PLAYER = 1;
const OTHER = 2;
const END = 'anima.storm.end';
const INSIDE: Standing = { kind: 'inside' };
const DEAD: Standing = { kind: 'dead', ticks: 0, fell: false };

/** A Tempest's storm of `caster`, `age` ticks into its 480. */
const storm = (id: number, caster: number, age: number): SeenSpell => ({
  id,
  kind: SPELLS.tempest,
  caster,
  art: 1,
  at: [0, 0, 2],
  heads: null,
  seeks: null,
  age,
  life: 480,
  radius: 0,
});

/** A fight's frame as the sound hears it: these spells, the player's own Tempest `tempest` ticks left as the page
 *  predicts it, the room it is in (`joins`), and the other player standing as `other` says. */
function fightOf(
  spells: readonly SeenSpell[],
  {
    tempest = 0,
    lashes = 0,
    joins = 0,
    other = INSIDE,
  }: { tempest?: number; lashes?: number; joins?: number; other?: Standing } = {},
): HeardFight {
  const kept = new SpellEffects();
  kept.take(spells);
  const statuses = { tempest, lashes } as Statuses;
  const own = { x: 0, y: 0, z: 0, statuses, action: { kind: 'idle' } } as unknown as FighterView;
  const seen = { player: OTHER, fighter: null, standing: other } as unknown as SeenPlayer;
  return {
    player: PLAYER,
    own,
    others: new Map([[OTHER, seen]]),
    foes: new Map(),
    spells: kept,
    shots: [],
    castSent: null,
    standing: INSIDE,
    joins,
  };
}

/** The Anima end cues heard over these frames, by frame. */
function endsHeard(frames: readonly HeardFight[]): number[] {
  const sounds = new SpellSounds();
  const heard: number[] = [];
  frames.forEach((fight, frame) =>
    sounds.frame(fight, frame / 60, (cue) => {
      if (cue === END) heard.push(frame);
    }),
  );
  return heard;
}

test("another's Tempest is heard ending as its time runs out, not when it merely leaves the list", () => {
  assert.deepEqual(endsHeard([fightOf([storm(5, OTHER, 478)]), fightOf([])]), [1], 'its time run out');
  assert.deepEqual(endsHeard([fightOf([storm(5, OTHER, 100)]), fightOf([])]), [], 'gone mid-life, caster standing');
});

test('a rejoin and a recast end no Anima, and a caster struck dead ends theirs', () => {
  // Each near its end, which alone would be heard.
  const rejoined = [fightOf([storm(5, OTHER, 478)]), fightOf([], { joins: 1 })];
  assert.deepEqual(endsHeard(rejoined), [], 'another room: nothing of the last one ends');
  const recast = [fightOf([storm(5, OTHER, 478)]), fightOf([storm(6, OTHER, 1)])];
  assert.deepEqual(endsHeard(recast), [], 'a horde recast replaces it');
  const killed = [fightOf([storm(5, OTHER, 100)]), fightOf([], { other: DEAD })];
  assert.deepEqual(endsHeard(killed), [1], 'its caster dead');
});

test("the player's own Tempest is heard ending as the page ends it, and the room's word adds nothing", () => {
  const frames = [
    fightOf([storm(5, PLAYER, 470)], { tempest: 2 }),
    fightOf([storm(5, PLAYER, 471)], { tempest: 0 }),
    fightOf([storm(5, PLAYER, 478)], { tempest: 0 }),
    fightOf([], { tempest: 0 }),
  ];
  assert.deepEqual(endsHeard(frames), [1], 'heard once, as the page ends it');
  // One the room never held (a cast it refused) ends unheard as the page lets its foresight go.
  assert.deepEqual(endsHeard([fightOf([], { tempest: 5 }), fightOf([], { tempest: 0 })]), []);
});

test("another's Tempest last heard before a stall is still heard ending, its age run on through the stall", () => {
  // Its last word 10 ticks short of its end, then the room silent a sixth of a second, then gone.
  const stalled = [
    fightOf([storm(5, OTHER, 470)]),
    ...Array.from({ length: 10 }, () => fightOf([storm(5, OTHER, 470)])),
  ];
  assert.deepEqual(endsHeard([...stalled, fightOf([])]), [11]);
});

test("the player's own Lashes kept longer by a kill after the page ended them are heard ending once", () => {
  const lashes = (age: number): SeenSpell => ({ ...storm(5, PLAYER, age), kind: SPELLS.shadowLashes });
  const frames = [
    fightOf([lashes(590)], { lashes: 2 }),
    fightOf([lashes(591)], { lashes: 0 }),
    fightOf([lashes(592)], { lashes: 60 }),
    fightOf([lashes(650)], { lashes: 0 }),
    fightOf([], { lashes: 0 }),
  ];
  const heard: number[] = [];
  const sounds = new SpellSounds();
  frames.forEach((fight, frame) =>
    sounds.frame(fight, frame / 60, (cue) => {
      if (cue === 'anima.shadow.end') heard.push(frame);
    }),
  );
  assert.deepEqual(heard, [1]);
});

test('Dusk Daggers whirl at each strike while out, and cut where a strike finds a living enemy in their ring', () => {
  const ring = (age: number): SeenSpell => ({
    ...storm(7, PLAYER, age),
    kind: SPELLS.duskDaggers,
    life: 300,
    radius: 4,
  });
  const foe = (x: number, kind = 'idle') => ({ id: 9, arrival: false, view: { x, y: 0, z: 2, action: { kind } } });
  const heardAt = (ages: readonly number[], x: number, kind?: string): string[][] => {
    const sounds = new SpellSounds();
    return ages.map((age, index) => {
      const heard: string[] = [];
      const fight = { ...fightOf([ring(age)]), foes: new Map([[9, foe(x, kind)]]) } as unknown as HeardFight;
      sounds.frame(fight, index, (cue) => {
        if (cue?.startsWith('spell.daggers.')) heard.push(cue);
      });
      return heard;
    });
  };
  const both = ['spell.daggers.whirl', 'spell.daggers.hit'];
  assert.deepEqual(heardAt([0, 10, 30, 31, 60], 3), [both, [], both, [], both], 'each strike once, a foe 3 m in');
  assert.deepEqual(heardAt([0, 30], 5), [['spell.daggers.whirl'], ['spell.daggers.whirl']], 'a foe past the ring');
  assert.deepEqual(heardAt([0], 3, 'dead'), [['spell.daggers.whirl']], 'the dead are not cut');
  assert.deepEqual(heardAt([45, 50, 60], 3), [[], [], both], 'first seen mid-strike: heard from the next');
  assert.deepEqual(heardAt([33, 60], 3), [both, both], "first seen within a strike's first ticks: heard at once");
});
