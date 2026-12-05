// Pictures of Explore's own interface, headless (`tools/uiShot.mjs`), over a plain dusk in place of the world: the
// Pathway Gate's question, a block's name behind the fade, the ways and a dungeon's door as E offers them, a note read
// and the questline in the tracker. A desktop's shots draw as a phone's where the shot's `phone` export is used. The
// game never imports it.
import { PHONE } from '../../player/phone.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { Hud } from '../hud.ts';
import { askNode } from '../hudPieces.ts';
import { DOOR_WORDS } from '../isleLaw.ts';
import { MISSIONS } from '../missions.ts';
import { noteNode, noteWords, questlineTracker } from './forestDead.ts';
import { gateWords } from './pathwayGate.ts';
import { veilWords, wayOffer } from './forestWays.ts';

const DUSK = '#4a5662';
const HOME = 'Underbough';
const nothing = () => undefined;

/** Each shot's HUD, kept across its frames. */
const huds = new Map<string, Hud>();

/** The HUD of shot `name` over dusk in a block of Underbough's forest (or the place named), with `set` done to it each
 *  frame, and `more` over it. */
export function hudOver(
  ui: Interface,
  name: string,
  set: (hud: Hud) => void,
  more: Node | null = null,
  [title, kind] = ['Hartswood', 'Depth 4 · Underbough’s forest'],
): Node {
  let hud = huds.get(name);
  if (!hud) {
    hud = new Hud();
    hud.veil(null);
    hud.place(title, kind);
    huds.set(name, hud);
  }
  set(hud);
  return { width: 'grow', height: 'grow', fill: DUSK, children: [hud.node(ui), more] };
}

/** A shot drawn as a phone shows it, its view the shot's. */
export const onPhone =
  (shot: (ui: Interface) => Node) =>
  (ui: Interface): Node => {
    [PHONE.on, PHONE.width, PHONE.height] = [true, ui.size.width, ui.size.height];
    PHONE.upright = ui.size.height >= ui.size.width;
    return shot(ui);
  };

const mission = (id: string) => {
  const found = MISSIONS.find((one) => one.id === id);
  if (!found) throw new Error(`no mission ${id}`);
  return found;
};

/** The gate's question over the town's dusk, as the gate's layer draws it. */
const gateShot =
  (...ids: string[]) =>
  (ui: Interface): Node =>
    hudOver(ui, `gate-${ids.join('-')}`, nothing, askNode(ui, 'foot:gate', gateWords(ids.map(mission)), nothing), [
      'Underbough',
      'Explore · The Beacon Shore',
    ]);

/** The story's mission alone waiting at the gate. */
export const gateOneShot = gateShot('mission-1');
/** The story's and a house's both waiting, the house's the longest name a mission begun there has. */
export const gateTwoShot = gateShot('mission-1', 'veiled-3');
export const phoneGateOneShot = onPhone(gateOneShot);
export const phoneGateTwoShot = onPhone(gateTwoShot);

/** The fade into a block, its name and depth on it. */
export const veilShot = (ui: Interface): Node =>
  hudOver(ui, 'veil', (hud) => hud.veil(veilWords('The Greatpine Stand', 18)));
export const phoneVeilShot = onPhone(veilShot);

/** E's offer: its words, its line under, and how far it is held, as the ways offer it: none done by holding Use. */
const useShot =
  (name: string, words: string, under: string | null = null, held: number | null = null, idle = false) =>
  (ui: Interface): Node =>
    hudOver(ui, `use-${name}`, (hud) => hud.usePrompt.show(words, held, idle, under));

const way = (way: 'on' | 'in', depth: number, back: string | null, turned = false, shut = false) =>
  wayOffer(way, depth, back, HOME, { turned, shut });
const offerShot = (name: string, offer: ReturnType<typeof way>, held: number | null = null) =>
  useShot(name, offer.words, offer.under ?? null, offer.hold ? held : null, offer.press === null);

/** At the ride's end in the town. */
export const intoForestShot = useShot('into', 'Into the forest');
/** A block's way on, open; shut while its waves stand; and once its week has turned. */
export const wayOnShot = offerShot('on', way('on', 4, 'Oldbark Wood'));
export const wayShutShot = offerShot('shut', way('on', 4, 'Oldbark Wood', false, true));
export const wayTurnedShot = offerShot('turned', way('on', 4, 'Oldbark Wood', true));
/** A block's way in: back to the block before, E held half its way home; and from the first block, home. */
export const wayBackShot = offerShot('back', way('in', 4, 'The Greatpine Stand'), 0.5);
export const wayHomeShot = offerShot('home', way('in', 1, null));
/** A block's dungeon's door: open, and at a tier whose seas are shut to the character, the gate's words under it. */
export const doorShot = useShot('door', DOOR_WORDS.crypt ?? '');
export const doorShutShot = useShot('door-shut', DOOR_WORDS.caverns ?? '', 'Abyss seas open at level 20.', null, true);
export const phoneWayShutShot = onPhone(wayShutShot);
export const phoneWayBackShot = onPhone(wayBackShot);
export const phoneDoorShutShot = onPhone(doorShutShot);

/** A note read beside a body, and the questline it begins in the tracker, its marked body two blocks deeper. */
export const noteShot = (ui: Interface): Node =>
  hudOver(
    ui,
    'note',
    (hud) => {
      hud.usePrompt.show('Put the note down');
      hud.tasks.show(questlineTracker({ hub: 'underbough', week: 0, from: 3, step: 'marked' }, 4));
    },
    noteNode(noteWords(0) ?? '', ui.size),
  );
export const phoneNoteShot = onPhone(noteShot);
/** The questline's cache in its block, reached. */
export const cacheShot = (ui: Interface): Node =>
  hudOver(ui, 'cache', (hud) =>
    hud.tasks.show(questlineTracker({ hub: 'underbough', week: 0, from: 3, step: 'cache' }, 7)),
  );
