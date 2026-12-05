// The phone atlas: every screen a phone shows, headless (`tools/uiShot.mjs tools/phoneAtlas.json`), each at the size
// its shot is drawn at, on an iPhone's insets at an iPhone's size (390 by 844 either way up) and none at a small
// phone's (360 by 640), the insets marked (`notched`). It gathers the screens other shot modules draw and adds those
// none drew for a phone: the held deed, the Court's banner and boss bar, the helm and a sea fight's aim, the menu's
// tabs, character making. The world (the foot's ground, the held map) is the GPU's, pictured by the touch driver
// beside these. The game never imports it.
import { felledShot } from './graceShots.ts';
import { betaNoteNode } from './phoneBeta.ts';
import { tapNode } from './prologue/tap.ts';
import { PLAYED } from '../cinema/screen.ts';
import { deathShot, dungeonPaperShot, kerraAsksShot, notched, storyPromptShot } from './edgeShots.ts';
import { menuShot, phoneSettingsShot, skillsShot, weaponsmithShot } from './journalShots.ts';
import { sampleGear } from './gearShots.ts';
import { compendiumSampleShot } from './compendium/compendiumShots.ts';
import { guildShot } from './guild/guildShots.ts';
import { chatOpenShot } from './social/socialShots.ts';
import {
  phoneBesideShot,
  phoneCalmShot,
  phoneCourtShot,
  phoneGesturesShot,
  phoneHoldShot,
  phoneLargeShot,
  phoneLeftCalmShot,
  phoneLeftShot,
  phoneLessonShot,
  phoneUseShot,
} from './phoneShots.ts';
import { UNDER_WAY } from './seaShots.ts';
import { FingerPresses, phoneFightNode, phoneHelmNode } from './phoneSea.ts';
import { NOTHING, PhoneControls } from './phoneControls.ts';
import { SEA_LESSON } from './prologue/seaLesson.ts';
import { lookStep } from './prologue/creation.ts';
import { FIRST_LOOK } from './prologue/look.ts';
import { PHONE } from '../player/phone.ts';
import { NO_TOUCH, stickHome, TOUCH } from '../player/touch.ts';
import type { Node } from '../ui/node.ts';
import { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';

type Build = (ui: Interface) => Node;

/** `build` on the phone's insets for its size, laid for the right hand with buttons at their size unless `build` says
 *  otherwise, so no shot inherits the last one's hand. */
const atlased =
  (build: Build): Build =>
  (ui) => {
    [PHONE.left, PHONE.large] = [false, false];
    return notched(ui, build);
  };

// On foot, the fights, the use prompt, death and Grace Felled.
export const footRest = atlased(phoneCalmShot);
export const gestures = atlased(phoneGesturesShot);
export const fightClose = atlased(phoneBesideShot);
export const useTap = atlased(phoneUseShot);
export const useHold = atlased(phoneHoldShot);
export const court = atlased(phoneCourtShot);
export const dead = deathShot;
export const felled = atlased(felledShot);
export const large = atlased(phoneLargeShot);
export const left = atlased(phoneLeftShot);
export const leftCalm = atlased(phoneLeftCalmShot);

// The story and the words.
export const dialogue = kerraAsksShot;
export const storyPrompt = storyPromptShot;
export const chat = atlased(chatOpenShot);
const making = new WeakMap<Interface, Stack>();
/** Character making's look, as the story's start lays it, its first look chosen. */
export const creation = atlased((ui) => {
  let stack = making.get(ui);
  if (!stack) {
    stack = new Stack();
    void lookStep(
      stack,
      FIRST_LOOK,
      () => undefined,
      () => undefined,
    );
    making.set(ui, stack);
  }
  return { width: 'grow', height: 'grow', fill: '#24303a', children: [stack.node(ui)] };
});

// The menu, each tab, and a keeper's and a vendor's windows. Settings' tabs are pressed by the shots' events.
export const character = atlased(menuShot('character', undefined, { ...sampleGear(), level: 24, prestige: 84 }));
export const inventory = atlased(menuShot('inventory', undefined, sampleGear()));
export const skills = atlased(skillsShot);
export const journal = atlased(menuShot('journal'));
export const compendium = atlased(compendiumSampleShot);
export const ship = atlased(menuShot('ship'));
export const social = atlased(menuShot('social'));
export const guild = atlased(guildShot);
export const settings = atlased(phoneSettingsShot);
// A keeper's window built for each picture (keeperShots' own is one window shared by every shot drawn after it).
export const keeper = atlased(menuShot('mage'));
export const vendor = atlased(weaponsmithShot);
export const dungeonMap = dungeonPaperShot;

// The sea: the helm in each view (Large buttons and left-handed too), a sea fight's guns aimed, and the story's sea
// fight with its lesson.
const nothing = () => undefined;
const seaShown = new WeakMap<Interface, { phone: PhoneControls; presses: FingerPresses }>();
/** What the sea draws a phone over its ground: the stick held, the gesture finger held where `aiming`, and `nodes`. */
function overSea(ui: Interface, aiming: boolean, nodes: (presses: FingerPresses) => Node): Node {
  let shown = seaShown.get(ui);
  if (!shown) {
    const presses = new FingerPresses();
    shown = { phone: new PhoneControls(presses), presses };
    seaShown.set(ui, shown);
    const { width, height } = ui.size;
    // The gesture finger held up and right of the middle: the guns brought to bear.
    if (aiming)
      for (const when of [0, 0.1, 0.3])
        shown.phone.gestures.frame(
          { ...NO_TOUCH, holding: true, from: { x: width * 0.6, y: height * 0.4 } },
          'fight',
          when,
        );
  }
  const { width, height } = ui.size;
  const home = stickHome(width, height);
  shown.phone.show({
    ...NOTHING,
    where: aiming ? 'fight' : 'helm',
    ring: { x: home.x, y: home.y, knobX: home.x + 10, knobY: home.y - 40, reach: TOUCH.reach },
    top: { map: false, chat: true, horse: false, leave: null },
  });
  return {
    width: 'grow',
    height: 'grow',
    fill: '#1c3d57',
    children: [nodes(shown.presses), shown.phone.node(ui)],
  };
}
const HELM_ACTS = {
  ...{ level: nothing, map: nothing, voyage: nothing, sailOn: nothing, heaveTo: nothing, manage: nothing },
  ...{ leave: nothing, landfall: null, land: nothing },
};
/** The helm at `level`, laid as `hand` and `large` have it. */
const helm = (level: 'sealevel' | 'oversea', hand: 'left' | 'right' = 'right', large = false): Build =>
  atlased((ui) => {
    [PHONE.left, PHONE.large] = [hand === 'left', large];
    const state =
      level === 'sealevel'
        ? { ...UNDER_WAY, level, paceNow: 1, speed: 12, bound: null, share: null, line: 'Sailing straight on' }
        : UNDER_WAY;
    return overSea(ui, false, (presses) => phoneHelmNode(ui, presses, state, HELM_ACTS));
  });
export const helmSealevel = helm('sealevel');
export const helmOversea = helm('oversea');
export const helmLarge = helm('sealevel', 'right', true);
export const helmLeft = helm('sealevel', 'left');
/** A sea fight, the guns held to aim. */
export const seaAim = atlased((ui) => {
  const fight = { aiming: true, load: 'round', boardable: false, act: nothing, board: nothing };
  return overSea(ui, true, (presses) => phoneFightNode(ui, presses, fight));
});
/** The story's sea fight, its lesson's first words over its buttons. */
export const seaLesson = atlased((ui) => phoneLessonShot(ui, null, SEA_LESSON.aim, true));

// The phone's beta: the tap to start wearing its mark, and the note over the game the first time.
export const tapStart = atlased((ui) => {
  PLAYED.byPhone = true;
  return { children: [tapNode(ui, { press: 'Tap to start', loading: '' }, 1, 0)] };
});
export const betaNote = atlased((ui) => ({ children: [phoneCalmShot(ui), betaNoteNode(ui)] }));
