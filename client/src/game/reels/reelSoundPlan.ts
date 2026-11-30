// When a reel's music and sounds stand where, a pure function of the scene's seconds since its plates began to show
// (the time the reel's own clock keeps, and past it the last plate's hold). The score is laid against the plates'
// times; its level rises with the first plate, falls under each of the teller's lines and rises between them, and
// resolves into the black after the last; each plate's sounds come in as it bleeds in and go as it bleeds away, the
// first rising from the black before the plate does. reelSound.ts plays what this says.

import { SECTION_LIFT_DB, type ScorePlan } from '../audio/music/reelScore.ts';
import { BLEED_S, FADE_S, type Reel, type TimedReel } from '../../cinema/plates/reel.ts';

/** The scene round the plates, seconds (reelPlayer.ts): how long the reel's last plate is held past its own time,
 *  how long the black holds before the first plate and after the last, and how long the first plate rises. */
export interface SceneTimes {
  readonly hold: number;
  readonly blackIn: number;
  readonly rise: number;
  readonly blackOut: number;
}

export interface SoundPlan extends ScorePlan {
  /** When each of the teller's lines is typed, from its first letter to its last. */
  readonly lines: readonly { readonly start: number; readonly end: number }[];
  readonly scene: SceneTimes;
}

/** How far the music and the sounds fall under a line being typed: the music by about 4 dB, so the score is heard
 *  under the whole telling, the owner having found it lost under a fall of 14; the sounds by 8. Kerra's voice is
 *  itself set lower in a reel (`REEL_VOICE`). */
export const MUSIC_UNDER_LINE = 0.6;
export const SCAPE_UNDER_LINE = 0.4;
/** How long before a line the fall begins, and how long after it the level takes to rise again, seconds. */
const DUCK_LEAD_S = 0.35;
const DUCK_RISE_S = 1;

/** Eased, 0 to 1, with no corner at either end. */
const smooth = (share: number): number => {
  const clamped = Math.min(1, Math.max(0, share));
  return clamped * clamped * (3 - 2 * clamped);
};

/** The reel's sound plan from its timing: the last plate held `scene.hold` past its own close, and its fall from
 *  there. */
export function soundPlan(reel: Reel, timed: TimedReel, scene: SceneTimes): SoundPlan {
  const last = timed.plates.length - 1;
  const plates = timed.plates.map((plate, nth) => ({
    picture: reel.plates[nth]?.picture ?? '',
    open: plate.open,
    close: plate.close + (nth === last ? scene.hold : 0),
  }));
  const end = plates.at(-1)?.close ?? 0;
  return {
    plates,
    fall: end - FADE_S,
    end,
    lines: timed.plates.flatMap((plate) => plate.lines.map(({ start, end: typed }) => ({ start, end: typed }))),
    scene,
  };
}

/** How far a level stands under the lines at `time`: `under` through each line, easing down just before it and back
 *  up after it. */
export function underLines(plan: SoundPlan, time: number, under: number): number {
  let most = 0;
  for (const { start, end } of plan.lines) {
    const before = smooth((time - (start - DUCK_LEAD_S)) / DUCK_LEAD_S);
    const after = 1 - smooth((time - end) / DUCK_RISE_S);
    most = Math.max(most, Math.min(before, after));
  }
  return 1 - (1 - under) * most;
}

/** How far the music is lifted at `time` by the section playing, as a gain: each plate's lift weighed by its share of
 *  the sound, so it eases from one to the next across a bleed. */
export function sectionLiftAt(plan: SoundPlan, time: number): number {
  let [weight, lifted] = [0, 0];
  plan.plates.forEach((plate, nth) => {
    const share = plateLevelAt(plan, nth, time) ** 2;
    [weight, lifted] = [weight + share, lifted + share * 10 ** ((SECTION_LIFT_DB[plate.picture] ?? 0) / 20)];
  });
  return weight > 0 ? lifted / weight : 1;
}

/** The music's level at `time`: rising with the first plate, under the lines, lifted by the section playing, and
 *  falling from the last fall to nothing as the black after it ends. */
export function musicLevelAt(plan: SoundPlan, time: number): number {
  const rise = smooth(time / plan.scene.rise);
  const fall = 1 - smooth((time - plan.fall) / (plan.end + plan.scene.blackOut - plan.fall));
  return rise * fall * sectionLiftAt(plan, time) * underLines(plan, time, MUSIC_UNDER_LINE);
}

/** The sounds' level over every plate at `time`: under the lines. */
export const scapeLevelAt = (plan: SoundPlan, time: number): number => underLines(plan, time, SCAPE_UNDER_LINE);

/** Plate `nth`'s sounds' level at `time`, at equal power across each bleed: the first rising from the black before
 *  its plate and with it, each next over its bleed in, each but the last going over its bleed out, the last falling
 *  with the music into the black. */
export function plateLevelAt(plan: SoundPlan, nth: number, time: number): number {
  const plate = plan.plates[nth];
  if (!plate) return 0;
  const last = nth === plan.plates.length - 1;
  const [from, rising] =
    nth === 0 ? [-plan.scene.blackIn, plan.scene.blackIn + plan.scene.rise] : [plate.open, BLEED_S];
  const [going, gone] = last ? [plan.fall, plan.end + plan.scene.blackOut] : [plate.close - BLEED_S, plate.close];
  const share = (value: number) => Math.min(1, Math.max(0, value));
  const come = Math.sin((Math.PI / 2) * share((time - from) / rising));
  const leave = Math.cos((Math.PI / 2) * share((time - going) / (gone - going)));
  return time < from || time > gone ? 0 : come * leave;
}

/** How a voice shaped `shape` stands across its plate at `time`: held whole, rising in from a quarter of the way,
 *  or falling to a fifth from a fifth of the way. */
export function shapeAt(shape: 'held' | 'grows' | 'fades', plan: SoundPlan, nth: number, time: number): number {
  const plate = plan.plates[nth];
  if (!plate || shape === 'held') return 1;
  const share = (time - plate.open) / Math.max(1, plate.close - plate.open);
  return shape === 'grows' ? smooth((share - 0.25) / 0.35) : 1 - 0.8 * smooth((share - 0.2) / 0.35);
}
