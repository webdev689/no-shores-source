// Pictures of a life skill's act round the crosshair, headless (`tools/uiShot.mjs`), over a plain dusk in place of the
// work: a felling with its ring lit in the cut, a quarrying off the rock, and a reap bruised, each with its pips and
// the longest hint of its kind. The game never imports it.
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { actNode } from './actMeter.ts';
import type { ShownAct } from './skillAct.ts';

const DUSK = '#4a5662';

const over = (act: ShownAct) => (ui: Interface) =>
  ({ width: ui.size.width, height: ui.size.height, fill: DUSK, children: [actNode(act)] }) satisfies Node;

/** Three of five chops landed, the look in the cut, a clean blow just landed. */
export const chopShot = over({
  ...{ kind: 'chop', ring: 'in', pips: 5, lit: 3 },
  ...{ flash: { tone: 'clean', age: 0.05 }, hint: 'Chop into the cut for a clean fell' },
});
/** One of four strikes, the look off the rock, a blow gone to the air. */
export const strikeShot = over({
  ...{ kind: 'strike', ring: 'off', pips: 4, lit: 1 },
  ...{ flash: { tone: 'miss', age: 0.05 }, hint: 'Strike the heart of the rock' },
});
/** Four plants of six reaped, the patch bruised. */
export const reapShot = over({
  ...{ kind: 'reap', bruised: true, pips: 6, lit: 4 },
  ...{ flash: null, hint: 'Bruised. Stand clear of the plants' },
});
