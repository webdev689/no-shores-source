import assert from 'node:assert/strict';
import type { Child } from '../ui/node.ts';
import { test } from 'node:test';
import { AbilityBar, ANIMA_ROWS, abilityBarOf, spentBetween, tenetShown, UNBOUNDED_GLOW } from './abilityBar.ts';
import { USED_SECONDS } from './ringSlot.ts';
import { allOf, wordsIn } from './nodes.test.ts';

/** A slot's label, or none for a slot not shown. */
const labelOf = (slot: Child): string | undefined => (slot ? slot.label : undefined);

const STORM = 1;
const SHADOW = 3;

test('just cast, everything is dark: the Anima unlit and each Tenet’s wedge whole, its seconds too many to count', () => {
  const shown = abilityBarOf({ art: STORM, animaShare: 0, tenets: [0, 0] });
  assert.equal(shown.animaRows, 0);
  assert.equal(shown.animaFull, false);
  for (const tenet of shown.tenets) assert.deepEqual(tenet, { sweep: 360, seconds: '', ready: false });
});

test('half way, the Anima is lit half way up and each wedge has swept half way round', () => {
  const shown = abilityBarOf({ art: STORM, animaShare: 0.5, tenets: [0.5, 0.5] });
  assert.equal(shown.animaRows, ANIMA_ROWS / 2);
  assert.equal(shown.animaFull, false);
  // Quicken has 45.5 s left and Arc Lash 52.5 s: neither is under ten.
  for (const tenet of shown.tenets) assert.deepEqual(tenet, { sweep: 180, seconds: '', ready: false });
});

test('full, the Anima glows whole and each Tenet is ready, with no wedge and no number', () => {
  const shown = abilityBarOf({ art: STORM, animaShare: 1, tenets: [1, 1] });
  assert.equal(shown.animaRows, ANIMA_ROWS);
  assert.equal(shown.animaFull, true);
  for (const tenet of shown.tenets) assert.deepEqual(tenet, { sweep: 0, seconds: '', ready: true });
});

test('a Tenet counts its last seconds, rounded up so it never reads 0 before it is ready', () => {
  // Vanish recharges over 38 s: nine tenths of the way, 3.8 s are left.
  const vanish = abilityBarOf({ art: SHADOW, animaShare: 0, tenets: [0, 0.9] }).tenets[1];
  assert.deepEqual(vanish, { sweep: 36, seconds: '4', ready: false });
  assert.equal(tenetShown(0.75, 38).seconds, '', '9.5 s left is still counted as ten');
  // Under a run's Trickle a recharge takes half again as long, and the seconds left count that out.
  const trickled = abilityBarOf({ art: SHADOW, animaShare: 0, tenets: [0, 0.9], recharge: 1.5 }).tenets[1];
  assert.equal(trickled.seconds, String(Math.ceil(0.1 * 38 * 1.5)));
  assert.equal(tenetShown(0.999, 38).seconds, '1');
  assert.equal(tenetShown(0.999, 38).sweep, 6, 'a sliver left still shows one step of the wedge');
});

test("under a run's Trickle the bar's spoken words count the longer recharge", () => {
  const bar = new AbilityBar(() => null);
  // Vanish recharges over 38 s; half way, 19 s are left, and half again as long under Trickle: 28.5, said as 29.
  bar.update({ art: SHADOW, animaShare: 0, tenets: [1, 0.5], recharge: 1.5 });
  assert.equal(bar.words()[2], 'Vanish (G), 29 s to recharge');
  bar.update({ art: SHADOW, animaShare: 0, tenets: [1, 0.5] });
  assert.equal(bar.words()[2], 'Vanish (G), 19 s to recharge');
});

test("the bar's keycaps and its spoken words name the keys bound now, and the pad's buttons drawn on their caps", () => {
  const faces: string[] = [];
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const bar = new AbilityBar(pictures, (key) => (key.startsWith('pad:') ? (faces.push(key), { width: 1 }) : null));
  bar.update({ art: STORM, animaShare: 1, tenets: [1, 1] }, 0, false, ['R', 'E', 'G']);
  assert.equal(bar.words()[1], 'Quicken (E), ready');
  assert.ok(wordsIn(bar.node(false)).includes('E'), 'E on its keycap');
  bar.update({ art: STORM, animaShare: 1, tenets: [1, 1] }, 0, false, ['pad:LB+RB', 'pad:LB', 'pad:RB']);
  assert.equal(bar.words()[1], 'Quicken (LB), ready');
  bar.node(false);
  assert.deepEqual(faces, ['pad:LB+RB', 'pad:LB', 'pad:RB'], "each pad button drawn on its cap, as the ship bar's");
});

test('shares out of range or unknown are held to the bar', () => {
  const shown = abilityBarOf({ art: STORM, animaShare: 1.4, tenets: [-1, Number.NaN] });
  assert.equal(shown.animaRows, ANIMA_ROWS);
  assert.equal(shown.tenets[0].sweep, 360);
  assert.equal(shown.tenets[1].sweep, 360);
});

test('an ability is spent when it falls from full; one changing Art, or merely charging, is not', () => {
  const full = { art: STORM, animaShare: 1, tenets: [1, 0.4] as const };
  assert.deepEqual(spentBetween(full, { art: STORM, animaShare: 0, tenets: [1, 0.41] }), [true, false, false]);
  assert.deepEqual(spentBetween(full, { art: STORM, animaShare: 1, tenets: [0, 0.41] }), [false, true, false]);
  assert.deepEqual(spentBetween(full, { art: SHADOW, animaShare: 0, tenets: [0, 0] }), [false, false, false]);
  assert.deepEqual(spentBetween(null, full), [false, false, false]);
});

test('on the display a spell just cast flashes, a Tenet counting its last seconds steps back, and none can be cast while unable', () => {
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const bar = new AbilityBar(pictures);
  const slots = () => bar.node(false)?.children ?? [];
  const keys = (slot: number) => allOf(slots()[slot]).flatMap((node) => node.picture?.key ?? []);
  bar.update({ art: STORM, animaShare: 1, tenets: [0.96, 1] }, 1 / 60);
  assert.equal(slots().length, 3);
  assert.ok(
    allOf(slots()[0]).some((node) => node.opacity === 0.45),
    'the Anima full, glowing',
  );
  assert.deepEqual(wordsIn(slots()[1]), ['4', 'Q'], 'Quicken has 4 s left');
  assert.ok(
    keys(1).some((key) => key.startsWith('ring sweep')),
    'its wedge still dark',
  );
  assert.equal(
    keys(2).some((key) => key.startsWith('ring sweep')),
    false,
    'Arc Lash ready',
  );
  assert.equal(labelOf(slots()[2]), 'Arc Lash (G), ready');
  bar.update({ art: STORM, animaShare: 0, tenets: [0.97, 1] }, 1 / 60);
  assert.ok(keys(0).includes(`art ${STORM} diamond 0.45 3`), 'the Tempest just cast: its frame flashes white');
  assert.equal(labelOf(slots()[0]), 'Tempest (R), charging, 0%');
  bar.update({ art: STORM, animaShare: 0, tenets: [0.98, 1] }, USED_SECONDS);
  assert.equal(keys(0).includes(`art ${STORM} diamond 0.45 3`), false, 'its flash over');
  bar.update({ art: STORM, animaShare: 0, tenets: [0.98, 1] }, 1 / 60, true);
  assert.ok(keys(2).includes('unable hatch'), 'hatched');
  assert.ok(
    keys(2).every((key) => key === 'unable hatch' || / 0 [\d.]+$/.test(key)),
    'every picture grey',
  );
  assert.equal(labelOf(slots()[2]), 'Arc Lash (G), cannot be cast now');
  bar.hide();
  assert.equal(bar.node(false), null, 'hidden with no state');
});

test('a Tenet its quest has not earned stands dark under a padlock, saying which quest earns it', () => {
  assert.deepEqual(abilityBarOf({ art: STORM, animaShare: 1, tenets: [1, 1], earned: 0b011 }).locked, [
    false,
    false,
    true,
  ]);
  assert.deepEqual(abilityBarOf({ art: STORM, animaShare: 1, tenets: [1, 1] }).locked, [false, false, false], 'unsaid');
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const bar = new AbilityBar(pictures);
  bar.update({ art: STORM, animaShare: 1, tenets: [1, 0.97], earned: 0b001 }, 1 / 60);
  const slots = bar.node(false)?.children ?? [];
  const keys = (slot: number) => allOf(slots[slot]).flatMap((node) => node.picture?.key ?? []);
  assert.equal(labelOf(slots[1]), "Quicken (Q), earned on the Stormcallers' quest");
  assert.equal(labelOf(slots[2]), "Arc Lash (G), earned on the Stormcallers' quest");
  assert.equal(labelOf(slots[0]), 'Tempest (R), ready', 'the Art itself, earned');
  assert.ok(
    keys(2).some((key) => key.startsWith('ability lock')),
    'a padlock over it',
  );
  assert.equal(
    keys(0).some((key) => key.startsWith('ability lock')),
    false,
  );
  assert.equal(
    keys(2).some((key) => key.startsWith('ring sweep')),
    false,
    'no wedge on one not to be had',
  );
  assert.deepEqual(wordsIn(slots[2]), ['G'], 'nor its seconds');
});

test("while the room holds the Art unbounded, each ability glows in the Art's colour under a mark that it costs nothing, gone the frame it is bound again", () => {
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const bar = new AbilityBar(pictures);
  const slots = () => bar.node(false)?.children ?? [];
  const keys = (slot: number) => allOf(slots()[slot]).flatMap((node) => node.picture?.key ?? []);
  const glows = (slot: number) => allOf(slots()[slot]).filter((node) => node.opacity === UNBOUNDED_GLOW);
  const whole = { art: STORM, animaShare: 1, tenets: [1, 1] as const };
  assert.equal(abilityBarOf(whole).unbounded, false, 'unsaid, bound');
  assert.equal(abilityBarOf({ ...whole, unbounded: true }).unbounded, true);
  bar.update({ ...whole, unbounded: true }, 1 / 60);
  for (const slot of [0, 1, 2]) {
    assert.ok(
      keys(slot).some((key) => key.startsWith('ability unbounded')),
      `slot ${slot} marked`,
    );
    assert.equal(glows(slot).length, 1, `slot ${slot} glowing`);
  }
  assert.equal(labelOf(slots()[0]), 'Tempest (R), unbounded, ready');
  assert.equal(labelOf(slots()[2]), 'Arc Lash (G), unbounded, ready');
  bar.update(whole, 1 / 60);
  for (const slot of [0, 1, 2]) {
    assert.equal(
      keys(slot).some((key) => key.startsWith('ability unbounded')),
      false,
      `slot ${slot} bound`,
    );
    assert.equal(glows(slot).length, 0, `slot ${slot} no longer glowing`);
  }
  assert.equal(labelOf(slots()[0]), 'Tempest (R), ready');
  bar.update({ ...whole, unbounded: true }, 1 / 60, true);
  assert.equal(glows(1).length, 0, 'greyed while the player cannot cast');
  assert.equal(
    keys(1).some((key) => key.startsWith('ability unbounded')),
    false,
    'and unmarked',
  );
  assert.equal(labelOf(slots()[1]), 'Quicken (Q), cannot be cast now');
  bar.update({ ...whole, unbounded: true, earned: 0b001 }, 1 / 60);
  assert.ok(
    keys(2).some((key) => key.startsWith('ability lock')),
    'one not earned keeps its padlock',
  );
  assert.equal(glows(2).length, 0, 'and its dark, with no glow');
});

test('the unbounded glow swells slowly, and stands still where less motion is asked', () => {
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const widths = (bar: AbilityBar) =>
    allOf(bar.node(false)?.children?.[1]).flatMap((node) => (node.opacity === UNBOUNDED_GLOW ? [node.width] : []));
  const state = { art: STORM, animaShare: 1, tenets: [1, 1] as const, unbounded: true };
  const seen = (bar: AbilityBar) => new Set(Array.from({ length: 40 }, () => (bar.update(state, 0.1), widths(bar)[0])));
  assert.ok(seen(new AbilityBar(pictures)).size > 1, 'it swells');
  const media = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof globalThis.matchMedia;
  try {
    assert.equal(seen(new AbilityBar(pictures)).size, 1, 'held still');
  } finally {
    globalThis.matchMedia = media;
  }
});

test("while the player's Anima is out its diamond glows as full and drains with its time, never ready", () => {
  const out = abilityBarOf({ art: STORM, animaShare: 0, tenets: [1, 1], out: 0.5 });
  assert.equal(out.animaOut, true);
  assert.equal(out.animaFull, false, 'not ready to cast again');
  assert.equal(out.animaRows, ANIMA_ROWS / 2);
  assert.equal(abilityBarOf({ art: STORM, animaShare: 0, tenets: [1, 1], out: 0.01 }).animaRows, 1, 'a row to the end');
  assert.equal(abilityBarOf({ art: STORM, animaShare: 0, tenets: [1, 1] }).animaOut, false);
  const bar = new AbilityBar(() => null);
  bar.update({ art: STORM, animaShare: 0, tenets: [1, 1], out: 0.42 });
  assert.match(bar.words()[0] ?? '', /Tempest \(R\), out, 42% left/);
});

test("over an Anima's last 2 s its diamond pulses, and it flashes as Dread adds time", () => {
  const pictures = () => ({ anima: '<svg></svg>', animaOutline: '', tenets: ['', ''] as const, diamond: '', ring: '' });
  const bar = new AbilityBar(pictures);
  const frames = (outLeftS: number) => {
    const lit = new Set<string>();
    for (let frame = 0; frame < 30; frame += 1) {
      bar.update({ art: SHADOW, animaShare: 0, tenets: [1, 1], out: outLeftS / 10, outLeftS }, 1 / 60);
      for (const node of allOf(bar.node(false)?.children?.[0])) if (node.picture) lit.add(node.picture.key);
    }
    return lit;
  };
  const pulsing = (lit: Set<string>) => lit.has(`art ${SHADOW} diamond 1 3`) && lit.has(`art ${SHADOW} diamond 1 1`);
  assert.equal(pulsing(frames(5)), false, 'steady with 5 s left');
  assert.equal(pulsing(frames(1.5)), true, 'pulsing over its last 2 s');
  bar.update({ art: SHADOW, animaShare: 0, tenets: [1, 1], out: 0.5, outLeftS: 5 }, USED_SECONDS);
  bar.update({ art: SHADOW, animaShare: 0, tenets: [1, 1], out: 0.6, outLeftS: 7 }, 1 / 60);
  const keys = allOf(bar.node(false)?.children?.[0]).flatMap((node) => node.picture?.key ?? []);
  assert.ok(keys.includes(`art ${SHADOW} diamond 1 3`), 'Dread lengthened it: its frame flashes white');
});
