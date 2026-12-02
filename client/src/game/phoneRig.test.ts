// A test rig for a phone's controls: an interface that lays words and draws nothing, a tree laid frame after frame as
// the game lays it, a run as on a phone with the page's own state given back after, and the page's fingers put down,
// moved and lifted on a canvas the real input listens on. Shared by the tests of the phone's HUD, its gestures and its
// feel, so each drives the input and the interface the game runs.
import { Hud as FightHud } from '../combat/hud.ts';
import { fakeRenderer, wordsIn } from '../combat/nodes.test.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { UsePrompt } from './usePrompt.ts';
import { viewProjection } from '../editor/orbit.ts';
import { abilityPictures } from '../player/artGlyphs.ts';
import { KINDS, WORN } from '../player/gear.ts';
export { fingersOn, onPhone } from '../player/fingersForTests.ts';
import type { Laid, Node } from '../ui/node.ts';
import { wordsOf } from '../ui/uiForTests.ts';
import { Interface } from '../ui/ui.ts';
import { PHONE } from '../player/phone.ts';
import { phoneSafe } from '../player/phoneLayout.ts';
import { NO_TOUCH } from '../player/touch.ts';
import { onScreen, type Shot } from './camera.ts';
import type { Use } from './footGear.ts';
import { NOTHING, PhoneControls, type PhoneNow } from './phoneControls.ts';
import { phoneNowOf } from './phoneNow.ts';

/** An interface on a renderer that lays words and draws nothing, over a view `width` by `height`. */
export function drawnUi(): Interface {
  return new Interface(Object.assign(fakeRenderer(), { text: () => undefined }));
}

/** `build`'s tree laid `frames` times in a view `width` by `height`, as the game lays each frame by the last, the
 *  page's pixels `ratio` to a CSS pixel (`Interface.inward`). */
export function laid(build: (ui: Interface) => Node, width: number, height: number, frames = 4, ratio = 1): Interface {
  const ui = drawnUi();
  for (let frame = 0; frame < frames; frame++) {
    ui.frame({ width, height, scale: 1, ratio }, [], 1 / 60);
    ui.safe = phoneSafe(); // as the game's frame sets it (`phoneInterface`)
    ui.draw(build(ui));
  }
  return ui;
}

/** The middle of `box`, or off the view for none. */
export const middleOf = (box: { x: number; y: number; width: number; height: number } | null) =>
  box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: -1, y: -1 };

/** The phone's controls on foot over a fight's display that shows an Art, both Tenets ready, both loadouts and all
 *  five of the top's buttons, the page's pixels `ratio` to a CSS pixel. */
export function footControls(width: number, height: number, ratio = 1) {
  const fight = new FightHud(abilityPictures);
  const own = {
    x: 0,
    y: 0,
    z: 0,
    facing: 0,
    mode: 'ground',
    crouched: false,
    aim: 0,
    side: 'players',
    arms: 0,
    health: 80,
    healthMax: 100,
    grace: 100,
    graceMax: 100,
    target: null,
    action: { kind: 'idle' },
    charges: 2,
  } as const;
  const item = (kind: string, slot: number) => ({
    id: slot + 1,
    kind: KINDS.indexOf(kind as (typeof KINDS)[number]),
    rarity: 1,
    named: null,
    name: 0,
    bucket: slot,
    at: WORN + slot,
    element: 0,
  });
  const gear = { items: [item('sword', 0), item('crossbow', 1)], ammo: 4, ammoMost: 24 };
  fight.update(
    {
      own,
      foes: [],
      where: () => [0, 0, 0],
      matrix: viewProjection(
        { targetX: 0, targetY: 0, targetZ: 1.7, yaw: 0, pitch: -0.5, distance: 9 },
        width / height,
      ),
      width,
      height,
      events: [],
      player: 1,
      firstPerson: false,
      lost: null,
      groundAt: null,
      abilities: { art: 1, animaShare: 1, tenets: [1, 1] },
      arms: { gear: gear as never, loadout: 0, drawn: true, dress: null },
    },
    1 / 60,
  );
  const phone = new PhoneControls();
  const now: PhoneNow = {
    ...NOTHING,
    where: 'foot',
    arms: fight.phoneArms,
    top: { map: true, chat: true, horse: true, leave: 0 },
  };
  phone.show(now);
  const build = (drawn: Interface): Node => ({
    width: 'grow',
    height: 'grow',
    children: [fight.node(drawn), phone.node(drawn) ?? {}],
  });
  const ui = laid(build, width, height, 4, ratio);
  // The buttons laid again, as each frame of the game lays them before the next reads its fingers.
  const relay = () => {
    ui.frame({ width, height, scale: 1, ratio }, [], 1 / 60);
    ui.draw(build(ui));
  };
  return { ui, phone, fight, relay };
}

/** Whether a phone's tap on the thing `using` offers, where it stands at (x, y) on flat ground, uses it, and whether
 *  one on the player's own figure at (`own`) does: the real `phoneNowOf` read by the real `PhoneControls.usable`,
 *  through a shot from behind and above the thing. */
export function tapsOn(
  using: Pick<Use, 'at'> | null,
  [x, y]: readonly [number, number],
  own: readonly [number, number] = [x, y + 3],
): { thing: boolean; own: boolean } {
  const view = { width: 390, height: 844 };
  const was = { width: PHONE.width, height: PHONE.height };
  Object.assign(PHONE, view);
  const shot: Shot = { eye: [x, y + 10, 6], yaw: 0, pitch: 0.6, fov: 1, near: 0.1, far: 500 };
  const phone = new PhoneControls();
  phone.show(
    phoneNowOf({
      input: { context: 'foot', touchNow: NO_TOUCH },
      hud: { usePrompt: { showing: true }, leaving: { held: null }, tasks: { taught: null } } as never,
      covered: false,
      speaking: false,
      story: null,
      arms: null,
      walker: { player: { body: { x: own[0], y: own[1], z: 0, mode: 'ground' }, mounted: false } } as never,
      offers: { map: false, looking: false, leave: false },
      follow: false,
      using,
      shot,
      groundAt: () => 0,
    }),
  );
  const tap = (spot: readonly [number, number]) => {
    const seen = onScreen(shot, view, [spot[0], spot[1], 1]);
    return !!seen && phone.usable({ x: seen[0], y: seen[1] });
  };
  const taps = { thing: tap([x, y]), own: tap(own) };
  Object.assign(PHONE, was);
  return taps;
}

/** The touch a phone's use prompt asks for `using` as Foot shows it (`UsePrompt.showUse`), upright: "Hold" for a deed
 *  done by holding (its cap, or its own words where they say it), "Tap" for one tapped, and null for a refusal. */
export function capOn(using: Use | null): string | null {
  let cap: string | null = null;
  onPhone(() => {
    const prompt = new UsePrompt();
    prompt.showUse(using, null);
    const node = prompt.node({ width: 390, height: 844 });
    // The plate holds one node, whose first child is the cap, absent for a refusal and where the deed's own words
    // say Hold (the cap would only repeat them).
    const chip = node?.children?.[0];
    const first = chip && typeof chip === 'object' ? chip.children?.[0] : null;
    cap = first ? (wordsIn(first)[0] ?? null) : using && /^hold\b/i.test(using.words) ? 'Hold' : null;
  });
  return cap;
}

/** An iPhone's safe area held upright (its notch and its home bar) and sideways (the notch and the corners at both
 *  sides, the home bar at the foot). */
export const PHONES = [
  { width: 390, height: 844, safe: { top: 47, right: 0, bottom: 34, left: 0 } },
  { width: 844, height: 390, safe: { top: 0, right: 47, bottom: 21, left: 47 } },
] as const;

/** What `laid` draws in the safe area's insets on a view `width` by `height`: words, a press, a picture or a painted
 *  box. A fill across the whole view (a window's scrim, the dark of death) may cover the screen, as the world does,
 *  and a plain band of fill across its whole width or height (the story's letterbox bars). */
export function underInsets(laid: readonly Laid[], phone: (typeof PHONES)[number]): string[] {
  const { width, height, safe } = phone;
  return laid.flatMap((each) => {
    const { x, y, width: across, height: down } = each.box;
    const node = each.node;
    const shown = node.press || node.text || node.picture || node.role || node.fill || node.draw;
    // A plain fill across the whole width or height (a scrim, the dark of death, the story's letterbox bars) is the
    // world's dimming, as the world fills the screen.
    const whole =
      (across >= width - 1 && down >= height - 1) ||
      (node.fill && !node.text && !node.press && (across >= width - 1 || down >= height - 1));
    if (!shown || whole || across <= 0 || down <= 0) return [];
    const out =
      x < safe.left - 0.5 ||
      y < safe.top - 0.5 ||
      x + across > width - safe.right + 0.5 ||
      y + down > height - safe.bottom + 0.5;
    return out ? [`${node.id ?? wordsOf([each])[0] ?? '(unnamed)'} at ${x},${y} ${across}x${down}`] : [];
  });
}
