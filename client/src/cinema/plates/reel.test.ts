import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLEED_S, FADE_S, LEAD_S, LINE_GAP_S, ReelClock, reelAt, reelsOf, timeReel, viewRect } from './reel.ts';

/** A fixture reel: three plates, the first silent, the second with two lines, the third with one. */
const REEL_JSON = {
  reels: {
    fixture: {
      who: 'teller',
      plates: [
        { picture: 'one', seed: 1, seconds: 6, from: [0.5, 0.5, 1], to: [0.4, 0.5, 1.2], lines: [] },
        { picture: 'two', seed: 2, seconds: 4, from: [0.5, 0.5, 1], to: [0.6, 0.4, 1.1], lines: ['A line.', 'Two.'] },
        { picture: 'one', seed: 3, seconds: 5, from: [0.3, 0.3, 1.3], to: [0.5, 0.5, 1], lines: ['The end of it.'] },
      ],
    },
  },
};
const KNOWN = new Set(['one', 'two']);
/** A line typed at a steady 28 characters a second, as the dialogue types one with no stops. */
const TYPED = (line: string) => line.length / 28;
const fixture = () => {
  const reel = reelsOf(REEL_JSON, KNOWN).fixture;
  assert.ok(reel);
  return reel;
};

test('a reel is read from a story file, and one naming a picture no drawer draws is refused', () => {
  const reel = fixture();
  assert.equal(reel.who, 'teller');
  assert.deepEqual(
    reel.plates.map((plate) => plate.picture),
    ['one', 'two', 'one'],
  );
  assert.deepEqual(reelsOf({}, KNOWN), {}, 'a file with no reels holds none');
  const unknown = structuredClone(REEL_JSON);
  unknown.reels.fixture.plates[1]!.picture = 'three';
  assert.throws(() => reelsOf(unknown, KNOWN), /three/);
  const flat = structuredClone(REEL_JSON);
  flat.reels.fixture.plates[0]!.to = [0.5, 0.5, 0];
  assert.throws(() => reelsOf(flat, KNOWN), /zoom/);
});

test('the plates play in order, each held until its lines are typed and heard, the next bleeding in', () => {
  const timed = timeReel(fixture(), TYPED);
  const [first, second, third] = timed.plates;
  assert.ok(first && second && third);
  assert.equal(first.open, 0);
  assert.equal(second.open, first.close - BLEED_S, 'the next plate opens as the bleed into it begins');
  assert.equal(third.open, second.close - BLEED_S);
  assert.equal(first.close, 6, 'a silent plate lasts its seconds');
  const lines = second.lines;
  assert.equal(lines.length, 2);
  assert.ok(Math.abs((lines[0]?.start ?? 0) - (second.open + BLEED_S + LEAD_S)) < 1e-9, 'its lines wait for the bleed');
  assert.ok(Math.abs((lines[1]?.start ?? 0) - ((lines[0]?.end ?? 0) + LINE_GAP_S)) < 1e-9);
  assert.ok(second.close - second.open > 4, 'held past its seconds until its lines are heard');
  assert.ok(second.close >= (lines[1]?.end ?? 0) + LINE_GAP_S + BLEED_S, 'the bleed starts once the last is heard');
  assert.ok(Math.abs(timed.total - third.close) < 1e-9);
  assert.ok(third.close >= (third.lines[0]?.end ?? 0) + FADE_S, 'the last plate fades out after its line');

  assert.equal(reelAt(timed, 1).plate, 0);
  assert.equal(reelAt(timed, 1).next, null);
  const mid = reelAt(timed, second.open + BLEED_S / 2);
  assert.equal(mid.plate, 0);
  assert.equal(mid.next, 1);
  assert.ok(mid.bleed > 0.3 && mid.bleed < 0.7, `half way through the bleed: ${mid.bleed}`);
  assert.equal(reelAt(timed, second.open + BLEED_S + 0.01).plate, 1);
  assert.equal(reelAt(timed, second.open + BLEED_S + 0.01).bleed, 0);
  const speaking = reelAt(timed, (lines[1]?.start ?? 0) + 0.05);
  assert.equal(speaking.line?.text, 'Two.');
  assert.ok(speaking.line && Math.abs(speaking.line.seconds - 0.05) < 1e-9, 'how long the line has been typed');
  assert.equal(reelAt(timed, (lines[0]?.end ?? 0) + 0.1).line?.text, 'A line.', 'a typed line stands through its gap');
  assert.equal(reelAt(timed, timed.total + 1).done, true);
});

test('the black lifts from the first plate and falls on the last', () => {
  const timed = timeReel(fixture(), TYPED);
  assert.equal(reelAt(timed, 0).black, 1);
  assert.equal(reelAt(timed, FADE_S).black, 0);
  assert.equal(reelAt(timed, timed.total / 2).black, 0);
  assert.ok(reelAt(timed, timed.total - FADE_S / 2).black > 0.3);
  assert.equal(reelAt(timed, timed.total).black, 1);
});

test('each plate pans and zooms from its first framing to its last, eased at both ends', () => {
  const timed = timeReel(fixture(), TYPED);
  const [first] = timed.plates;
  assert.ok(first);
  const start = reelAt(timed, 0).pan;
  const quarter = reelAt(timed, first.close / 4).pan;
  const middle = reelAt(timed, first.close / 2).pan;
  const end = reelAt(timed, first.close - 1e-6);
  assert.equal(start, 0);
  assert.ok(Math.abs(middle - 0.5) < 1e-9);
  assert.ok(quarter < 0.25, 'slow out of rest');
  assert.equal(end.next, 1);
  assert.ok(end.nextPan > 0, 'the plate bleeding in is already moving');
  assert.ok(Math.abs(reelAt(timed, first.close - 1e-6).pan - 1) < 1e-6);
});

test('the view takes a framing of the plate, inside the plate whatever the zoom and the shapes', () => {
  const whole = viewRect([0.5, 0.5, 1], 1.2, 16 / 9, 16 / 9);
  assert.ok(Math.abs(whole[2] - 1 / 1.2) < 1e-9 && Math.abs(whole[3] - 1 / 1.2) < 1e-9, 'the overscan is kept');
  assert.ok(Math.abs(whole[0] - (1 - 1 / 1.2) / 2) < 1e-9, 'centred');
  const closer = viewRect([0.5, 0.5, 2], 1.2, 16 / 9, 16 / 9);
  assert.ok(Math.abs(closer[2] - whole[2] / 2) < 1e-9, 'twice the zoom, half the plate');
  for (const framing of [
    [0, 0, 1],
    [1, 1, 1.4],
    [0.9, 0.1, 1],
  ] as const)
    for (const view of [1, 16 / 9, 0.6]) {
      const [left, top, wide, tall] = viewRect(framing, 1.2, 16 / 9, view);
      assert.ok(left >= 0 && top >= 0 && left + wide <= 1 + 1e-9 && top + tall <= 1 + 1e-9, `${framing} in ${view}`);
      assert.ok(Math.abs(((wide * 16) / 9 / tall) * 1 - view) < 1e-6, 'the view keeps its own shape');
    }
});

test('the clock runs the reel and a skip ends it at once', () => {
  const clock = new ReelClock(timeReel(fixture(), TYPED));
  clock.step(1);
  assert.equal(clock.now.plate, 0);
  assert.equal(clock.done, false);
  clock.step(100);
  assert.equal(clock.done, true);
  const skipped = new ReelClock(timeReel(fixture(), TYPED));
  skipped.skip();
  assert.equal(skipped.done, true);
  assert.equal(skipped.now.done, true);
});

test('a plate with no lines and few seconds still bleeds in whole before it bleeds out', () => {
  const short = structuredClone(REEL_JSON);
  short.reels.fixture.plates[1]!.seconds = 1;
  short.reels.fixture.plates[1]!.lines = [];
  const timed = timeReel(reelsOf(short, KNOWN).fixture!, TYPED);
  const [, second, third] = timed.plates;
  assert.ok(second && third && third.open >= second.open + BLEED_S, 'the next opens once this one has come');
  let last = -1;
  for (let time = 0; time < timed.total; time += 0.05) {
    const { plate, bleed, next } = reelAt(timed, time);
    assert.ok(plate >= last, 'the plates go forward');
    if (next !== null) assert.ok(bleed >= 0 && bleed <= 1);
    last = plate;
  }
});

test('each line is known by when it begins, so the same words said twice are two lines', () => {
  const twice = structuredClone(REEL_JSON);
  twice.reels.fixture.plates[1]!.lines = ['Again.', 'Again.'];
  const timed = timeReel(reelsOf(twice, KNOWN).fixture!, TYPED);
  const [first, second] = timed.plates[1]?.lines ?? [];
  assert.ok(first && second);
  assert.notEqual(reelAt(timed, first.start + 0.01).line?.start, reelAt(timed, second.start + 0.01).line?.start);
});

test('a reel may name the scene it plays after and the scene said over it; either named as no scene is refused', () => {
  const hooked = { reels: { fixture: { ...REEL_JSON.reels.fixture, after: 'falls', over: 'reads' } } };
  const reel = reelsOf(hooked, KNOWN).fixture;
  assert.deepEqual([reel?.after, reel?.over], ['falls', 'reads']);
  assert.equal(fixture().after, undefined, 'none where it names none');
  assert.throws(() => reelsOf({ reels: { fixture: { ...REEL_JSON.reels.fixture, after: '' } } }, KNOWN), /after/);
  assert.throws(() => reelsOf({ reels: { fixture: { ...REEL_JSON.reels.fixture, over: 3 } } }, KNOWN), /over/);
});
