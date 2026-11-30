import assert from 'node:assert/strict';
import { test } from 'node:test';
import story from '../../../../content/story/underDowns.json' with { type: 'json' };
import { SECTION_LIFT_DB } from '../audio/music/reelScore.ts';
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { BLEED_S, LINE_GAP_S, reelsOf, timeReel } from '../../cinema/plates/reel.ts';
import { BLACK_IN_S, BLACK_OUT_S, LAST_HOLD_S, RISE_S, typedSeconds } from './reelPlayer.ts';
import {
  MUSIC_UNDER_LINE,
  SCAPE_UNDER_LINE,
  musicLevelAt,
  plateLevelAt,
  sectionLiftAt,
  scapeLevelAt,
  shapeAt,
  soundPlan,
} from './reelSoundPlan.ts';

const reel = reelsOf(story, PICTURE_KEYS).expanse;
assert.ok(reel, 'the introduction is a reel of the story file');
const timed = timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S);
const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
const plan = soundPlan(reel, timed, scene);
const near = (value: number, wanted: number, within = 0.02) => Math.abs(value - wanted) <= within;

test('the plan is the reel as timed: its plates by picture, the last held past its last line, then its fall', () => {
  assert.deepEqual(
    plan.plates.map((plate) => plate.picture),
    reel.plates.map((plate) => plate.picture),
  );
  assert.ok(near(plan.end, timed.total));
  assert.ok(near(timed.total - timeReel(reel, typedSeconds).total, LAST_HOLD_S - LINE_GAP_S), 'the hold in its time');
  assert.ok(near(plan.end - plan.fall, 2), 'the last plate falls into the black over 2 s');
  assert.equal(plan.lines.length, reel.plates.flatMap((plate) => plate.lines).length);
});

test('the music rises from the black with the first plate, over its rise', () => {
  assert.equal(musicLevelAt(plan, 0), 0);
  const halfway = musicLevelAt(plan, RISE_S / 2) / sectionLiftAt(plan, RISE_S / 2);
  assert.ok(halfway > 0.3 && halfway < 0.7);
  // Kerra's first line comes as it ends its rise, so it stands under her from the first.
  assert.ok(musicLevelAt(plan, RISE_S) / sectionLiftAt(plan, RISE_S) >= MUSIC_UNDER_LINE - 0.01);
});

test("it falls under each of Kerra's lines while it is typed and rises again between them", () => {
  for (const [nth, line] of plan.lines.entries()) {
    const middle = (line.start + line.end) / 2;
    assert.ok(
      near(musicLevelAt(plan, middle) / sectionLiftAt(plan, middle), MUSIC_UNDER_LINE, 0.01),
      `line ${nth + 1}: ${musicLevelAt(plan, middle)}`,
    );
    assert.ok(near(scapeLevelAt(plan, middle), SCAPE_UNDER_LINE, 0.01));
    assert.ok(
      musicLevelAt(plan, line.start) / sectionLiftAt(plan, line.start) <= MUSIC_UNDER_LINE + 0.01,
      'down by the first letter',
    );
    const next = plan.lines[nth + 1];
    if (!next || next.start - line.end < 1) continue;
    // Between lines it rises: most of the way back in the breath before the next.
    const between = Math.max(
      ...[0.2, 0.4, 0.6, 0.8].map((share) => {
        const time = line.end + (next.start - line.end) * share;
        return musicLevelAt(plan, time) / sectionLiftAt(plan, time);
      }),
    );
    assert.ok(between > 0.85, `between lines ${nth + 1} and ${nth + 2}: ${between}`);
  }
});

test('each section is lifted as measured, easing from one plate to the next across their bleed', () => {
  const middle = (picture: string) => {
    const plate = plan.plates.find((each) => each.picture === picture);
    assert.ok(plate);
    return (plate.open + plate.close) / 2;
  };
  for (const picture of ['coast', 'changed', 'charts', 'ledger']) {
    const lift = 10 ** ((SECTION_LIFT_DB[picture] ?? 0) / 20);
    assert.ok(near(sectionLiftAt(plan, middle(picture)), lift, 0.05), `${picture} lifted as measured`);
  }
  const [burned, changed] = [plan.plates[2], plan.plates[3]];
  assert.ok(burned && changed);
  const way = Math.sign((SECTION_LIFT_DB.changed ?? 0) - (SECTION_LIFT_DB.burned ?? 0));
  let last = sectionLiftAt(plan, changed.open - 0.01);
  for (let time = changed.open; time <= burned.close; time += 0.1) {
    const lift = sectionLiftAt(plan, time);
    assert.ok((lift - last) * way >= -1e-9, 'easing one way across the bleed, never a jump');
    assert.ok(Math.abs(lift - last) < 0.05, 'never a jump');
    last = lift;
  }
});

test('it resolves into the black: whole until the last fall, nothing once the black after it has held', () => {
  const lifted = sectionLiftAt(plan, plan.fall - 0.1);
  assert.ok(near(musicLevelAt(plan, plan.fall - 0.1), lifted, 0.01));
  let last = lifted;
  for (let time = plan.fall; time <= plan.end + BLACK_OUT_S; time += 0.1) {
    const level = musicLevelAt(plan, time);
    assert.ok(level <= last + 1e-9, 'falling all the way');
    last = level;
  }
  assert.ok(musicLevelAt(plan, plan.end) > 0.05 * lifted, 'still heard as the black is reached');
  assert.equal(musicLevelAt(plan, plan.end + BLACK_OUT_S), 0);
});

test("each plate's sounds come in as it bleeds in and go as it bleeds away, at equal power across the bleed", () => {
  assert.ok(plateLevelAt(plan, 0, -BLACK_IN_S / 2) > 0, 'the first plate heard in the black before it shows');
  assert.equal(plateLevelAt(plan, 0, -BLACK_IN_S - 0.1), 0);
  for (let nth = 1; nth < plan.plates.length; nth++) {
    const open = plan.plates[nth]?.open ?? 0;
    assert.equal(plateLevelAt(plan, nth, open - 0.1), 0, `plate ${nth + 1} silent before its bleed`);
    for (const share of [0.25, 0.5, 0.75]) {
      const time = open + BLEED_S * share;
      const power = plateLevelAt(plan, nth - 1, time) ** 2 + plateLevelAt(plan, nth, time) ** 2;
      assert.ok(near(power, 1, 0.01), `bleed into plate ${nth + 1} at ${share}: ${power}`);
    }
    assert.equal(plateLevelAt(plan, nth - 1, open + BLEED_S + 0.05), 0, `plate ${nth} gone once bled away`);
  }
  const last = plan.plates.length - 1;
  assert.ok(near(plateLevelAt(plan, last, plan.fall), 1));
  assert.ok(plateLevelAt(plan, last, plan.end + BLACK_OUT_S) < 1e-9, 'the last falls with the music into the black');
});

test("a voice may grow over its plate or fall away from it, as the ruin's wind gives way to its hum", () => {
  const ruin = plan.plates.findIndex((plate) => plate.picture === 'changed');
  const plate = plan.plates[ruin] ?? { open: 0, close: 0 };
  const atShare = (share: number) => plate.open + (plate.close - plate.open) * share;
  assert.equal(shapeAt('grows', plan, ruin, atShare(0.1)), 0);
  assert.equal(shapeAt('grows', plan, ruin, atShare(0.9)), 1);
  assert.equal(shapeAt('fades', plan, ruin, atShare(0.1)), 1);
  assert.ok(near(shapeAt('fades', plan, ruin, atShare(0.9)), 0.2));
  assert.equal(shapeAt('held', plan, ruin, atShare(0.5)), 1);
});
