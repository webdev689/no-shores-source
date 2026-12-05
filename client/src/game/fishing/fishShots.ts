// Pictures of fishing's own interface, headless (`tools/uiShot.mjs`): the Angler's page and the Appearance screen's
// rod skins over a character with a creel of fish, and on foot over a plain dusk the prompt at each step of a line,
// the reel meter, a fish landed told at the foot, and the toasts a line's end, a refused cast and a school say. The
// game never imports it.
import type { GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { Hud } from '../hud.ts';
import { GEAR, menuShot } from '../journalShots.ts';
import { Obtained, obtainedLayer } from '../obtained.ts';
import { caughtNotice } from './fishNews.ts';
import { CAST, REEL, STRIKE, WEAPON_WORDS, endWords } from './fishWords.ts';
import { meterNode } from './reelMeter.ts';
import { onPhone } from '../explore/exploreShots.ts';
import { actView } from './fishAct.ts';

/** A character some way along with fish: commons by the ten, two uncommons, a rare, and two rod skins held, the
 *  Gilded worn. */
export const ANGLER_GEAR: GearState = {
  ...GEAR,
  fish: [34, 12, 0, 21, 5, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
  fishBiggest: [31, 58, 0, 44, 96, 0, 0, 72, 0, 0, 0, 0, 0, 120, 0, 0, 0, 0, 0],
  rodSkins: [1, 5],
  rodSkin: 5,
};

/** The Angler's counter, her wares priced in fish. */
export const anglerShot = menuShot('angler', undefined, ANGLER_GEAR);
/** The Character tab, whose Appearance press a shot's events press to show the rod skins' row. */
export const appearanceShot = menuShot('character', undefined, ANGLER_GEAR);

const DUSK = '#4a5662';
/** Each shot's HUD, kept across its frames. */
const huds = new Map<string, Hud>();

/** The HUD of shot `name` on foot at a pond over dusk, `set` done to it each frame, `more` over it. */
function hudOver(ui: Interface, name: string, set: (hud: Hud) => void, more: Node | null = null): Node {
  let hud = huds.get(name);
  if (!hud) {
    hud = new Hud();
    hud.veil(null);
    hud.place('Hartswood', 'Depth 4 · Underbough’s forest');
    huds.set(name, hud);
  }
  set(hud);
  return { width: 'grow', height: 'grow', fill: DUSK, children: [hud.node(ui), more] };
}

/** An act's numbers with the given ones set, by their place (crates/fishing/src/act_numbers.rs). */
const act = (set: Readonly<Record<number, number>>) => {
  const numbers = new Array<number>(48).fill(0);
  for (const [place, value] of Object.entries(set)) numbers[Number(place)] = value;
  return actView(numbers);
};
/** The prompt for `deed`, held `held`, and the meter over the view's middle for the line `view`. */
const lineShot =
  (name: string, deed: string, held: number | null, view: ReturnType<typeof act> | null) => (ui: Interface) =>
    hudOver(
      ui,
      name,
      (hud) => hud.usePrompt.show(deed, held, false, null, deed !== STRIKE),
      view && {
        width: 'grow',
        height: 'grow',
        float: { to: 'screen' },
        alignX: 'center',
        alignY: 'center',
        children: [meterNode(view)],
      },
    );

/** The rod drawn back two fifths of its way. */
export const castShot = lineShot('cast', CAST, 0.4, null);
/** The float dipping at a nibble. */
export const nibbleShot = lineShot('nibble', CAST, null, act({ 0: 2, 16: 0.6 }));
/** The bite. */
export const strikeShot = lineShot('strike', STRIKE, null, act({ 0: 3, 22: 0.4 }));
/** A fighter running off the look, the line strained, the fish half tired. */
export const fightShot = lineShot(
  'fight',
  REEL,
  0.5,
  act({ 0: 4, 12: 6, 23: 1, 24: 14, 28: 4, 29: 0, 30: 1, 31: 0.5, 32: 0.7, 40: 0.5 }),
);

/** A fish landed, told at the foot; its size the biggest yet. */
const caught = new Obtained(() => undefined);
caught.notify(caughtNotice(13, { sizeCm: 120, trophy: true, record: true }));
// A still clock: a picture's frames take longer than a notice stands.
const caughtLayer = obtainedLayer(
  () => false,
  caught,
  () => 0,
);
export const caughtShot = (ui: Interface): Node => hudOver(ui, 'caught', () => undefined, caughtLayer(ui) || null);

/** The toasts a line's end, a refused cast (the room's words, `refusals.ts`) and a school rising say. */
export const toldShot = (ui: Interface): Node =>
  hudOver(ui, 'told', (hud) =>
    hud.toast(
      endWords('missed') ?? '',
      endWords('slipped') ?? '',
      WEAPON_WORDS,
      'Cast at the water.',
      'Bring the ship to rest.',
      'A school rises to the north-east',
    ),
  );
/** The Angler's page as a phone shows it. */
export const phoneAnglerShot = onPhone(menuShot('angler', undefined, ANGLER_GEAR));
