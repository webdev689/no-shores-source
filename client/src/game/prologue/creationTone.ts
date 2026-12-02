// Character making's tone: what each race's is called, its colours from lightest to deepest, and the slider that
// sets it over their gradient.
import { shaded } from '../../forge/skins.ts';
import { type Race } from '../../player/dressing.ts';
import { PHONE } from '../../player/phone.ts';
import { TONES } from '../../plus/tones.ts';
import { slider } from '../../ui/controls.ts';
import type { Node, Picture } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';

/** What each race's tone is called over its slider: a Human's skin, a Felid's coat, an Anole's scales. */
export const TONE_WORDS: Readonly<Record<Race, string>> = { human: 'Skin', felid: 'Coat', anole: 'Scales' };
/** A Felid's coat and an Anole's scales as the forge draws them, the middle of their sliders. */
const BEAST_MIDDLES: Readonly<Record<Exclude<Race, 'human'>, readonly number[]>> = {
  felid: [0xa6, 0x7a, 0x4c],
  anole: [0x63, 0x8a, 0x56],
};
const hexOf = (colour: readonly number[]) => `#${colour.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
/** Each race's lightest to deepest under the slider, so its ends say which way the tone goes: a beast's as its shade
 *  lays it on its own colours (`shaded`), at a quarter's steps. */
const TONE_COLOURS: Readonly<Record<Race, readonly string[]>> = {
  human: ['#f1d6c0', '#c79a76', '#8a5a3b', '#4a2c1c', '#2a180f'],
  felid: [0, 0.25, 0.5, 0.75, 1].map((shade) => hexOf(shaded(BEAST_MIDDLES.felid, shade))),
  anole: [0, 0.25, 0.5, 0.75, 1].map((shade) => hexOf(shaded(BEAST_MIDDLES.anole, shade))),
};
const groundOf = (race: Race): Picture => ({
  key: `creation tone ${race}`,
  pixel: { width: 100, height: 1 },
  source: {
    draw: (context, width, height) => {
      const gradient = context.createLinearGradient(0, 0, width, 0);
      TONE_COLOURS[race].forEach((colour, place) => gradient.addColorStop(place / 4, colour));
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    },
  },
});
/** Each race's ground, made once, as a picture is kept by its key. */
const TONE_GROUNDS: Readonly<Record<Race, Picture>> = {
  human: groundOf('human'),
  felid: groundOf('felid'),
  anole: groundOf('anole'),
};

/** The race's tone's slider over its gradient, 0 to 100; answers the node and the value now. */
export function toneSlider(ui: Interface, race: Race, tone: number): { node: Node; value: number } {
  const slid = slider(ui, 'creation-tone', tone, { low: 0, high: 100, step: 1 });
  const share = slid.value / 100;
  return {
    value: slid.value,
    node: {
      ...slid.node,
      role: undefined,
      label: `${TONE_WORDS[race]}: ${slid.value}`,
      height: 22,
      padding: 0,
      alignY: 'center',
      children: [
        { width: 'grow', height: 14, picture: TONE_GROUNDS[race], outline: { width: 1, colour: TONES.outline } },
        {
          width: 12,
          height: 22,
          fill: '#f3cf86',
          outline: { width: 2, colour: TONES.outline },
          // Clipped as its slider is, so scrolled out of the window's sight it is not drawn over what stands below.
          float: { to: 'parent', anchor: [share, 0.5], at: [share, 0.5], clipped: PHONE.on },
        },
      ],
    },
  };
}
