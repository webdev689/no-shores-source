import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Strip } from '../forge/compose.ts';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import { STILL } from '../forge/dyeMotion.ts';
import { FirstPerson, type FirstPersonState, type QuadDrawer } from './firstPerson.ts';
import type { ScreenQuad } from './firstPersonView.ts';
import { FramePainter, type FramesTable } from './fpFrames.ts';
import { swingFrameSeconds } from './weaponMachine.ts';
import { DESIGN_WIDTH } from './fpMotion.ts';

const band: Rgb[] = Array.from({ length: 16 }, (_unused, step) => [step * 16, step * 16, step * 16]);
const dyes: DyeTable = { palette: band, clothing: {}, armour: { Steel: band, Iron: band } };
const tiny: Strip = { width: 2, height: 1, data: new Uint8Array([90, 90, 90, 255, 0, 0, 0, 0]) };

/** A first person whose forge has every picture named in `drawn`, each two texels wide at (10, 20), and a view that
 *  keeps the quads it is last asked to draw. */
function firstPerson(drawn: (path: string) => boolean, held: (path: string) => boolean = () => false) {
  const asked: string[] = [];
  const frames = new Proxy({}, { get: () => ({ at: [10, 20] }) }) as FramesTable;
  const source = {
    frames,
    dyes,
    painter: new FramePainter(dyes, new PaletteSnap(dyes.palette)),
    strip: (path: string) => {
      asked.push(path);
      // A picture held is still composing: it never comes while the test looks.
      if (held(path)) return new Promise<Strip | null>(() => undefined);
      return Promise.resolve(drawn(path) ? tiny : null);
    },
  };
  let quads: readonly ScreenQuad[] = [];
  const made: number[] = [];
  const moved: number[] = [];
  const view: QuadDrawer = {
    texture: (pixels) => {
      made.push(pixels[0] ?? -1);
      return { destroy: () => undefined } as GPUTexture;
    },
    glow: () => ({}) as GPUTexture,
    forget: () => undefined,
    draw: (_encoder, _colour, _width, _height, drawnQuads, _light, moves) => {
      quads = drawnQuads;
      moved.push(moves ?? 0);
    },
  };
  const person = new FirstPerson(view, source, () => 0);
  const frame = async (seconds: number, state: FirstPersonState, input = still) => {
    const events = person.update(seconds, input, state);
    await new Promise((resolve) => setImmediate(resolve));
    person.draw({} as GPUCommandEncoder, {} as GPUTextureView, { width: 640, height: 400, light: [1, 1, 1] });
    const glows = quads.map((quad) => quad.glow?.look ?? 0);
    return { events, quads: quads.map(({ x, y, width, height, flip }) => ({ x, y, width, height, flip })), glows };
  };
  return { frame, asked, person, made, moved };
}

const still = { attackHeld: false, attackPressed: false, attackReleased: false };
const standing: FirstPersonState = {
  right: 'sword_iron',
  left: null,
  armour: {},
  drawn: true,
  moving: false,
  running: false,
  stride: 0,
  casting: false,
  climbing: 0,
};
const wholeFrames = (path: string) =>
  /WEAPON\d\d\.CIF_\d+-\d+(_[A-Za-z]+)?\.png$/.test(path) || path.startsWith('@art');

test('a lone gun stays by its corner however it is aimed, so its muzzle, where a tracer starts, is where it is drawn', async () => {
  const { frame, person } = firstPerson(() => true);
  const pistolet = { ...standing, right: 'pistolet' };
  await frame(0.016, pistolet);
  const [ownX = 0, ownY = 0] = person.muzzle ?? [];
  assert.ok(ownX > 300 && ownY > 200, `it sits by the corner: ${ownX}, ${ownY}`);
  // Read between this frame's step and its draw, as a shot let go this frame reads it: where it will be drawn.
  person.update(0.016, still, pistolet);
  assert.deepEqual(person.muzzle, [ownX, ownY]);
  person.update(0.016, still, { ...pistolet, drawn: false });
  assert.equal(person.muzzle, null, 'put away, none');
});

test('aiming zooms the hands with the view, about the middle of the screen, and the muzzle with them', async () => {
  const { frame, person } = firstPerson(() => true);
  const pistolet = { ...standing, right: 'pistolet' };
  const { quads: plain } = await frame(0.016, pistolet);
  const [ownX = 0, ownY = 0] = person.muzzle ?? [];
  const { quads: zoomed } = await frame(0, { ...pistolet, zoom: 2 });
  const [gun, zoomedGun] = [plain[0], zoomed[0]];
  assert.ok(gun && zoomedGun);
  assert.deepEqual(
    [zoomedGun.x, zoomedGun.y, zoomedGun.width, zoomedGun.height],
    [160 + (gun.x - 160) * 2, 100 + (gun.y - 100) * 2, gun.width * 2, gun.height * 2],
  );
  assert.deepEqual(person.muzzle, [160 + (ownX - 160) * 2, 100 + (ownY - 100) * 2]);
});

test("the other loadout's weapon is asked for ahead of a swap, while the sword drawn shows", async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const shown = await frame(0.016, { ...standing, spare: { right: 'mace_iron', left: null } });
  assert.equal(shown.quads.length, 1, 'the sword');
  assert.ok(
    asked.some((path) => path.startsWith('forge/WEAPON05/')),
    'the mace asked for too',
  );
});

test('a drawn sword rests 60 design pixels below and 40 right of its own place, and strikes from its own; sheathed, nothing shows', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const shown = await frame(0.016, standing);
  assert.deepEqual(shown.quads, [{ x: 50, y: 80, width: 2, height: 1, flip: false }]);
  assert.ok(asked.includes('forge/WEAPON04/WEAPON04.CIF_0-0_Iron.png'));
  assert.deepEqual((await frame(0.016, { ...standing, drawn: false })).quads, []);
  const press = { attackHeld: true, attackPressed: true, attackReleased: false };
  assert.equal((await frame(0.016, standing, press)).quads[0]?.y, 20);
  // Only a sword is lowered; every other weapon keeps its own place.
  const mace = await frame(0.016, { ...standing, right: 'mace_iron' });
  assert.deepEqual(mace.quads, [{ x: 10, y: 20, width: 2, height: 1, flip: false }]);
});

test("a glowing weapon's quad carries its glow, a plain one none", async () => {
  const { frame, person } = firstPerson(wholeFrames);
  person.glow = [3, 0];
  assert.deepEqual((await frame(0.016, standing)).glows, [3]);
  person.glow = [0, 3];
  assert.deepEqual((await frame(0.016, standing)).glows, [0], 'the left hand glows, the right holds the sword');
  person.glow = [0, 0];
  assert.deepEqual((await frame(0.016, standing)).glows, [0]);
});

test('a weapon in the left hand alone is mirrored about the middle, from its left-hand twin', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const shown = await frame(0.016, { ...standing, right: null, left: 'sword_iron_l' });
  assert.deepEqual(shown.quads, [{ x: 320 - 10 - 2 - 40, y: 80, width: 2, height: 1, flip: true }]);
  const whole = asked.filter((path) => path.includes('CIF_0-0') && !path.includes('/layers/'));
  assert.equal(whole[0], 'forge/WEAPON04/WEAPON04.CIF_0-0_IronLeft.png');
});

test('a click swings and lands its blow two frames in', async () => {
  const { frame } = firstPerson(wholeFrames);
  const press = { attackHeld: true, attackPressed: true, attackReleased: false };
  await frame(0.016, standing, press);
  const tick = swingFrameSeconds('sword');
  assert.equal((await frame(tick, standing)).events.blow, null);
  assert.deepEqual((await frame(tick, standing)).events.blow, { direction: 'down', hand: 'right' });
});

test('running with empty hands or a sheathed weapon pumps both arms, the left one mirrored', async () => {
  const { frame } = firstPerson(wholeFrames);
  const shown = await frame(0.016, { ...standing, drawn: false, running: true, moving: true });
  assert.deepEqual(
    shown.quads.map((quad) => quad.flip),
    [false, true],
  );
});

test('a cast shows both hands, the right mirrored, and hides the weapon until it ends', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const shown = await frame(0.016, { ...standing, casting: true });
  assert.equal(shown.quads.length, 2);
  assert.deepEqual(
    shown.quads.map((quad) => quad.flip),
    [false, true],
  );
  assert.ok(asked.includes('@art/cast/magic/cast-0.png'));
  const after = await frame(0.5, { ...standing, casting: true });
  assert.equal(after.quads.length, 1);
});

test('a climb lowers the weapon out of sight and brings both hands up onto the wall, closed', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const start = await frame(0.016, standing);
  const lowering = await frame(0.05, { ...standing, climbing: 1 });
  assert.ok((lowering.quads[0]?.y ?? 0) > (start.quads[0]?.y ?? 0));
  const holding = await frame(1, { ...standing, climbing: 1 });
  assert.deepEqual(
    holding.quads.map((quad) => quad.flip),
    [false, true],
  );
  assert.ok(holding.quads.every((quad) => quad.y + quad.height > 200 && quad.y < 200));
  assert.ok(asked.includes('@art/climb/linen/grip-0.png') && asked.includes('@art/climb/gauntlet/grip-0.png'));
  assert.deepEqual((await frame(1, standing)).quads.length, 1);
});

test('a screen drawn with no width keeps the last lens, so the fists on a wall stay where they were', async () => {
  const { frame, person } = firstPerson(wholeFrames);
  const climb = { mode: 'hang', feet: [0, 0, 1], wall: 0, over: 0, rise: 0 } as const;
  const hanging = { ...standing, climbing: 1, climb, yaw: 0.3, fov: 0.9 };
  const before = await frame(1, hanging);
  person.draw({} as GPUCommandEncoder, {} as GPUTextureView, { width: 0, height: 400, light: [1, 1, 1] });
  const after = await frame(0, hanging);
  assert.equal(after.quads.length, 2);
  assert.deepEqual(
    after.quads.map((quad) => Math.round(quad.x)),
    before.quads.map((quad) => Math.round(quad.x)),
  );
});

test('a flail at rest wears its chain swing, mirrored in the left hand', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  await frame(0.016, { ...standing, right: 'flail_iron' });
  assert.ok(asked.includes('forge/WEAPON06/WEAPON06.CIF_7-4_Iron.png'));
  const left = await frame(0.016, { ...standing, right: null, left: 'flail_iron' });
  assert.deepEqual(
    left.quads.map((quad) => quad.flip),
    [true],
  );
});

const everything = (path: string) => wholeFrames(path) || path.startsWith('forge/held/');

test('two one-handed weapons are both drawn, the left mirrored, and their blows take turns', async () => {
  const { frame } = firstPerson(everything);
  const pair = { ...standing, left: 'dagger_iron_l' };
  const rest = await frame(0.016, pair);
  assert.deepEqual(
    rest.quads.map((quad) => quad.flip),
    [false, true],
  );
  const held = { attackHeld: true, attackPressed: true, attackReleased: false };
  const hands: string[] = [];
  for (let step = 0; step < 100 && hands.length < 2; step++) {
    const { events } = await frame(0.05, pair, held);
    if (events.blow) hands.push(events.blow.hand);
  }
  assert.deepEqual(hands, ['right', 'left']);
});

test('a shield is held in the lower left beside the weapon, and raised for a block', async () => {
  const { frame, asked } = firstPerson(everything);
  const shielded = { ...standing, left: 'shield_kite_iron' };
  const rest = await frame(0.016, shielded);
  assert.deepEqual(rest.quads[0], { x: 0, y: 199, width: 2, height: 1, flip: false });
  assert.ok(asked.includes('forge/held/112362_0-1_ShieldIron.png'));
  await frame(0.2, { ...shielded, blocking: true });
  assert.ok(asked.includes('forge/held/112362_0-0_ShieldIron.png'));
});

test('a shield or a torch ducks below the screen while the weapon strikes, and comes back up after', async () => {
  for (const left of ['shield_kite_iron', 'torch_l']) {
    const { frame } = firstPerson(everything);
    const holding = { ...standing, left };
    const heldY = async (input = still) => (await frame(0.05, holding, input)).quads[0]?.y ?? 0;
    const rest = await heldY();
    await heldY({ attackHeld: true, attackPressed: true, attackReleased: false });
    let ducked = 0;
    for (let step = 0; step < 6; step++) ducked = await heldY();
    assert.ok(ducked >= rest + 190, `${left} ducked from ${rest} to ${ducked}`);
    let back = 0;
    for (let step = 0; step < 60; step++) back = await heldY();
    assert.equal(back, rest, left);
  }
});

test('a lantern stays up while the weapon strikes', async () => {
  const { frame } = firstPerson(everything);
  const holding = { ...standing, left: 'lantern' };
  const rest = (await frame(0.05, holding)).quads[0]?.y;
  await frame(0.05, holding, { attackHeld: true, attackPressed: true, attackReleased: false });
  assert.equal((await frame(0.3, holding)).quads[0]?.y, rest);
});

test("a crossbow's shot is reported through the swing, its bolt leaving on the second frame", async () => {
  const { frame } = firstPerson(everything);
  const armed = { ...standing, right: 'crossbow_iron' };
  await frame(0.016, armed, { attackHeld: true, attackPressed: true, attackReleased: false });
  const { events } = await frame(0.15, armed);
  assert.deepEqual([events.loose, events.hand], [true, 'right']);
  assert.equal((await frame(0.016, armed)).events.loose, false);
});

test('riding shows the horse and a rein in each free hand; a drawn weapon takes the right', async () => {
  const { frame, asked } = firstPerson(everything);
  const riding = await frame(0.016, { ...standing, drawn: false, mounted: true });
  assert.equal(riding.quads.length, 3);
  assert.ok(asked.includes('@art/ride/RIDE_stand-0.png') && asked.includes('@art/ride/REIN_stand-0_L.png'));
  const armed = await frame(0.016, { ...standing, mounted: true });
  assert.deepEqual(
    armed.quads.map((quad) => quad.flip),
    [false, true, false],
  );
});

test('in gauntlets the casting and climbing hands are the set’s whole arm', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const ironed = { ...standing, armour: { gauntlets: 'iron' } };
  await frame(0.016, { ...ironed, casting: true });
  assert.ok(asked.includes('@art/cast/Iron/cast-0.png'));
  await frame(1, { ...ironed, climbing: 1 });
  assert.ok(asked.includes('@art/climb/Iron/grip-0.png'));
  assert.ok(!asked.includes('@art/climb/linen/grip-0.png'));
});

test('a pair of weapons stands 34 design pixels further out on each side', async () => {
  const { frame } = firstPerson(wholeFrames);
  const alone = await frame(0.016, standing);
  const pair = await frame(0.016, { ...standing, left: 'sword_iron_l' });
  const [right, left] = pair.quads;
  assert.equal((right?.x ?? 0) - (alone.quads[0]?.x ?? 0), 34);
  assert.equal(left?.x, 320 - 10 - 2 - 34 - 40);
});

test('one crossbow is carried at a run in the forge’s own frames; a pair keeps its own', async () => {
  const { frame, asked } = firstPerson(everything);
  const crossbow = { ...standing, right: 'crossbow_iron', moving: true, running: true };
  for (let step = 0; step < 20; step++) await frame(0.05, { ...crossbow, stride: step * 0.3 });
  assert.ok(asked.some((path) => /^forge\/held\/CROSSBOW_0-\d_CrossbowIron\.png$/.test(path)));
  const pair = firstPerson(everything);
  for (let step = 0; step < 20; step++)
    await pair.frame(0.05, { ...crossbow, left: 'crossbow_iron_l', stride: step * 0.3 });
  assert.ok(!pair.asked.some((path) => path.startsWith('forge/held/CROSSBOW_')));
});

test('a new dye worn composes the hands again in it; the same dye composes nothing again', async () => {
  const { frame, asked } = firstPerson(() => true);
  const gauntleted = { ...standing, armour: { gauntlets: 'gauntlets_daedric' } };
  await frame(0.016, gauntleted);
  const first = asked.length;
  await frame(0.016, gauntleted);
  assert.equal(asked.length, first, 'kept');
  await frame(0.016, { ...gauntleted, dye: 'coral' });
  assert.ok(asked.length > first, 'composed again in the dye');
  const dyed = asked.length;
  await frame(0.016, { ...gauntleted, dye: 'coral' });
  assert.equal(asked.length, dyed, 'kept in the dye');
});

test("the hands' view is told the dye worn's motion, so only a moving dye's texels move and seek sparks", async () => {
  const { frame, moved } = firstPerson(() => true);
  const gauntleted = { ...standing, armour: { gauntlets: 'gauntlets_daedric' } };
  await frame(0.016, { ...gauntleted, dye: 'coral' });
  assert.equal(moved.at(-1), 0, 'a still dye');
  await frame(0.016, { ...gauntleted, dye: 'drowned-embers' });
  assert.equal(moved.at(-1), 8, 'the embers');
  await frame(0.016, { ...gauntleted, dye: 'stormcaller_blue' });
  assert.equal(moved.at(-1), 1, 'the lightning');
});

test('a player who asks for less motion sees the dye worn still in first person', async () => {
  const { frame, moved } = firstPerson(() => true);
  const asked = globalThis.matchMedia;
  globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as typeof matchMedia;
  try {
    await frame(0.016, { ...standing, armour: { gauntlets: 'gauntlets_daedric' }, dye: 'drowned-embers' });
    assert.equal(moved.at(-1), 8 | STILL);
  } finally {
    globalThis.matchMedia = asked;
  }
});

test('a picture still composing in the old dye when the dye changes is never kept', async () => {
  const gauntleted = { ...standing, armour: { gauntlets: 'gauntlets_daedric' } };
  const dyedFromTheStart = firstPerson(() => true);
  await dyedFromTheStart.frame(0.016, { ...gauntleted, dye: 'coral' });
  const changed = firstPerson(() => true);
  // Asked for in the old dye, then the dye changes before any of it lands.
  changed.person.update(0.016, still, gauntleted);
  await changed.frame(0.016, { ...gauntleted, dye: 'coral' });
  assert.ok(changed.made.length > 0);
  assert.deepEqual(new Set(changed.made), new Set(dyedFromTheStart.made), 'every picture kept is in the new dye');
});

test('a new dye from the saddle composes the hands again, but not the horse, which never takes it', async () => {
  const { frame, asked } = firstPerson(everything);
  const riding = { ...standing, drawn: false, mounted: true };
  await frame(0.016, riding);
  const horse = (path: string) => path.startsWith('@art/ride/RIDE_stand-0');
  const reins = (path: string) => path.startsWith('@art/ride/REIN_stand-0');
  const [first, held] = [asked.filter(horse).length, asked.filter(reins).length];
  assert.ok(first > 0);
  await frame(0.016, { ...riding, dye: 'coral' });
  assert.equal(asked.filter(horse).length, first, 'the horse is kept');
  assert.ok(asked.filter(reins).length > held, 'the hands on the reins are composed again');
});

test("a swap between loadouts of different factions' colours keeps the pictures composed, each in its own", async () => {
  const { frame, asked } = firstPerson(everything);
  const bow = { right: 'bow_long_iron', left: null, own: { right: 'stormcallers' } };
  const sword = { right: 'sword_iron', left: null, own: {} };
  const drawn = (hands: typeof bow | typeof sword, spare: typeof bow | typeof sword) =>
    frame(0.016, { ...standing, right: hands.right, left: hands.left, own: hands.own, spare });
  await drawn(bow, sword);
  await drawn(sword, bow);
  const before = asked.length;
  await drawn(bow, sword);
  await drawn(sword, bow);
  assert.equal(asked.length, before, 'each loadout, asked for ahead of the swap in its own colour, is kept');
});

test("a drink shows the flask's frame by its progress where the flask is published, and nothing where it is not", async () => {
  const { frame, asked } = firstPerson((path) => wholeFrames(path) || path.startsWith('forge/held/FLASK_'));
  const drinking = (share: number) => ({ ...standing, drawn: false, drinking: share });
  const begun = await frame(0.016, drinking(0.1));
  assert.deepEqual(begun.quads, [{ x: 318, y: 199, width: 2, height: 1, flip: false }], 'flush in the corner');
  assert.ok(asked.includes('forge/held/FLASK_0-0_Flask.png'));
  assert.ok(asked.includes('forge/held/FLASK_0-3_Flask.png'), 'every frame asked for ahead');
  assert.deepEqual((await frame(0.016, standing)).quads, [{ x: 50, y: 80, width: 2, height: 1, flip: false }]);
  const { frame: bare } = firstPerson(wholeFrames);
  assert.deepEqual((await bare(0.016, drinking(0.5))).quads, [], 'unpublished, the weapon is put away and no more');
});

test("holding the Shadow Lashes, a drink's flask and a climb's hands show over the fists while they last", async () => {
  const { frame, asked } = firstPerson((path) => wholeFrames(path) || path.startsWith('forge/held/FLASK_'));
  const lashes = { ...standing, drawn: false, anima: { kind: 'lashes', crack: null } } as const;
  const fists = (await frame(0.016, lashes)).quads;
  assert.equal(fists.length, 2, 'both fists up');
  const drinking = await frame(0.016, { ...lashes, drinking: 0.1 });
  assert.equal(drinking.quads.length, 3, 'the flask over the fists');
  assert.ok(
    asked.some((path) => path.startsWith('forge/held/FLASK_0-0')),
    'the flask asked for',
  );
  const climbing = await frame(1, { ...lashes, climbing: 1 });
  assert.ok(climbing.quads.length > 2, `the climb's hands over the fists: ${climbing.quads.length}`);
});

test('aloft, the aimed hand says where on the screen its storm crackles, so the arcs leave it; the left none', async () => {
  const { frame, person } = firstPerson(wholeFrames);
  await frame(0.016, { ...standing, drawn: false, anima: { kind: 'hover', share: 0.3 } });
  const [left, right] = person.fists ?? [];
  assert.equal(left, null, 'one hand held up');
  assert.equal(right?.length, 2, 'the aimed right, where its picture lies');
});

test('holding an Anima, a Tenet cast keeps its hands: the lashes stay in the fists, the storm in the hand', async () => {
  const { frame, person } = firstPerson(wholeFrames);
  const lashes = { ...standing, drawn: false, anima: { kind: 'lashes', crack: null } } as const;
  await frame(0.016, lashes);
  const casting = await frame(0.016, { ...lashes, casting: true });
  assert.equal(casting.quads.length, 2, 'the fists');
  const [left, right] = person.fists ?? [];
  assert.ok(left && right, 'both fists, the lashes in them');
});

test('the fists are read off the hands as shown: while a new frame composes, the last whole set; with the jolt', async () => {
  // The crack's fist frames are still composing.
  const { frame, person } = firstPerson(wholeFrames, (path) => /CIF_5-/.test(path));
  const lashes = { ...standing, drawn: false, anima: { kind: 'lashes', crack: null } } as const;
  await frame(0.016, lashes);
  // A copy: the fists are laid in place each ask.
  const resting = person.fists?.map((fist) => fist && [...fist]);
  assert.ok(resting?.[0] && resting[1]);
  await frame(0.016, { ...lashes, anima: { kind: 'lashes', crack: { left: false, frame: 1 } } });
  assert.deepEqual(person.fists, resting, 'where the fists still show');
  person.contact('blocked');
  const [, jolted] = person.fists ?? [];
  assert.ok(jolted && Math.abs(jolted[1] - (resting[1]?.[1] ?? 0) - 4) < 1e-9, 'jolted down with the hands');
});

test('the fists asked for between a step and its draw are where that draw shows them, so a lash keeps to its fist', async () => {
  const { frame, person } = firstPerson(wholeFrames);
  const lashes = { ...standing, drawn: false, anima: { kind: 'lashes', crack: null } } as const;
  await frame(0.016, lashes);
  const resting = person.fists?.map((fist) => fist && [...fist]);
  person.update(0.016, still, { ...lashes, anima: { kind: 'lashes', crack: { left: false, frame: 3 } } });
  await new Promise((resolve) => setImmediate(resolve));
  const asked = person.fists?.map((fist) => fist && [...fist]);
  person.draw({} as GPUCommandEncoder, {} as GPUTextureView, { width: 640, height: 400, light: [1, 1, 1] });
  assert.notDeepEqual(asked, resting, 'the cracking fist thrown out');
  assert.deepEqual(person.fists, asked, 'where the draw shows them');
});

test('an Anima charging asks for its first-person hands ahead: the hand aloft, and the fists at rest and cracking', async () => {
  const { frame, asked } = firstPerson(wholeFrames);
  const bare = { ...standing, right: null, drawn: false, casting: true };
  await frame(0.016, { ...bare, warming: 'lashes' });
  for (const side of ['', '_Left'])
    for (const picture of ['0-0', '5-1', '5-2', '5-3', '5-4'])
      assert.ok(asked.includes(`forge/WEAPON10/WEAPON10.CIF_${picture}${side}.png`), `the fists' ${picture}${side}`);
  await frame(0.016, { ...bare, warming: 'hover' });
  for (const record of [3, 4, 5])
    assert.ok(
      asked.some((path) => path.includes(`cast-${record}`)),
      `the hand aloft, record ${record}`,
    );
});

test('the cracking fist throws out to its own third of the view, its lash crossing into the middle', async () => {
  const { frame } = firstPerson(wholeFrames);
  const lashes = { ...standing, drawn: false } as const;
  for (const left of [false, true]) {
    const { quads } = await frame(0.016, { ...lashes, anima: { kind: 'lashes', crack: { left, frame: 2 } } });
    const fist = quads.find((quad) => quad.flip === left);
    assert.ok(fist);
    const middle = fist.x + fist.width / 2;
    if (left) assert.ok(middle <= DESIGN_WIDTH / 3 + 1e-9, `the left fist in the left third: ${middle}`);
    else assert.ok(middle >= (DESIGN_WIDTH * 2) / 3 - 1e-9, `the right fist in the right third: ${middle}`);
  }
});
