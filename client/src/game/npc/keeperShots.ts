// Pictures of the keepers' screens after Destiny 2's vendor screen, headless (`tools/uiShot.mjs`): the menu as the
// game opens it at a counter over sample gear, the keepers drawn by the forge's published renders where they can be
// fetched (on port 5173 alone). The game never imports it.

import type { GearState } from '../../network/gearMessages.ts';
import { ARRIVED, GEAR, LETTERS } from '../journalShots.ts';
import { menuShot } from '../mountShots.ts';
import { COUNTERS, QUESTS } from '../quests/questBook.ts';
import { giftNotice, giftsBetween, houseGiftNotice, type Kept } from '../quests/questNews.ts';
import { bookCard, questCardNode } from '../quests/questCard.ts';
import { type Notice, Obtained, obtainedLayer } from '../obtained.ts';
import type { Node } from '../../ui/node.ts';
import type { Interface } from '../../ui/ui.ts';
import { keeperMarkSvg } from './npcMarks.ts';
import { gainsOf, lootNotices } from '../gains.ts';

const place = (id: string) => QUESTS.findIndex((quest) => quest.id === id) + 1;
const taskOf = (id: string, task: string) => QUESTS[place(id) - 1]?.tasks.findIndex((each) => each.id === task) ?? 0;
const ROUND = taskOf('house', 'find-your-way');

/** A new arrival on the round, the stranger heard: the Weaponsmith offers it until it is acquired. */
const OFFERED: GearState = {
  ...ARRIVED,
  aurem: 0,
  quest: {
    quest: place('house'),
    task: ROUND,
    counts: [],
    done: [0, 0, 0, 0],
    choices: [0, 0, 0],
    at: null,
    offered: COUNTERS['weaponsmith'] ?? 0,
  },
};
/** The round acquired, the Weaponsmith and the Armorsmith heard. */
const ACQUIRED: GearState = { ...OFFERED, quest: { ...OFFERED.quest!, counts: [1, 1, 0, 0, 0, 0, 0], offered: 0 } };
/** Pledged to the Lamplighters a moment ago: Maren Hale offers their quest. */
const HOUSE_QUEST: GearState = {
  ...GEAR,
  quest: {
    quest: place('lamplighters-quest'),
    task: 0,
    counts: [],
    done: [1, 0, 0, 0],
    choices: [0, 0, 0],
    at: null,
    offered: 2,
  },
};

export const weaponsmithOffer = menuShot('weaponsmith', OFFERED);
export const weaponsmithAcquired = menuShot('weaponsmith', ACQUIRED);
export const lamplightersOffer = menuShot('lamplighters', HOUSE_QUEST);
export const lamplightersPlain = menuShot('lamplighters', GEAR);
export const armorsmithShot = menuShot('armorsmith', ARRIVED);
export const mageShot = menuShot('mage', GEAR);
export const vaultShot = menuShot('vault', GEAR);
export const mailShot = menuShot('mail', LETTERS);
export const tailorShot = menuShot('tailor', GEAR);
export const tackShot = menuShot('tack', GEAR);
export const shapeShot = menuShot('shape', GEAR);
export const harbourShot = menuShot('harbourmaster', GEAR);
export const cabinetmakerShot = menuShot('cabinetmaker', { ...GEAR, furniture: { bed: 3, chair: 99 } });
export const boardShot = menuShot('board', GEAR);

/** The menu at `view` over `gear` with `notice` standing at the foot, as the game lays its notices over every layer. */
function withNotice(view: string, gear: GearState, notice: Notice): (ui: Interface) => Node {
  const menu = menuShot(view, gear);
  const obtained = new Obtained(() => undefined);
  obtained.notify(notice);
  // A still clock: a picture's frames take longer than a notice stands.
  const layer = obtainedLayer(
    () => false,
    obtained,
    () => 0,
  );
  return (ui) => ({ width: 'grow', height: 'grow', children: [menu(ui), layer(ui)] });
}

export const acquiredNotice = withNotice('weaponsmith', ACQUIRED, {
  title: 'Quest acquired',
  line: 'A House of Your Own',
  icon: { key: 'keeper weaponsmith', svg: keeperMarkSvg('weaponsmith') },
});
export const armourNotice = withNotice('armorsmith', ARRIVED, giftNotice('armour'));
export const horseNotice = withNotice('tack', GEAR, giftNotice('horse'));
export const houseGiftShot = withNotice('lamplighters', GEAR, houseGiftNotice(2));
/** The card the Journal's hover card shows for the quest walked, as its keeper offered it, its objectives ticked. */
export const journalCard = (): Node => {
  const offered = ACQUIRED.quest ? bookCard('house', ACQUIRED.quest) : null;
  return { padding: 40, fill: '#0e1013', children: [offered && questCardNode(offered, 560, 2)] };
};

/** A level 24 character at the Armorsmith's, who offers the Reefwall, and at the Mage's, who offers Deepwatch. */
const ATHERIC_READY: GearState = { ...GEAR, level: 24, athericBounties: [] };
export const armorsmithAtheric = menuShot('armorsmith', ATHERIC_READY);
export const mageAtheric = menuShot('mage', ATHERIC_READY);
/** The Storm-Split Stave found as the Spire filled, told at the foot. */
const STAVE = { id: 'gullwing', step: 0, count: 0, finished: false };
const [STAVE_NOTICE] = lootNotices(gainsOf(ATHERIC_READY, { ...ATHERIC_READY, athericBounties: [STAVE] }));
export const staveNotice = withNotice('journal', { ...ATHERIC_READY, athericBounties: [STAVE] }, STAVE_NOTICE!);

/** Pledged to the Stormcallers on their quest, what the Storm's quest earned as `earned` holds it. */
const STORM_QUEST = (earned: number): Kept => ({
  ...{ quest: place('stormcallers-quest'), task: taskOf('stormcallers-quest', 'the-horde'), done: [1, 0, 0, 0] },
  ...{ counts: [], fails: [], figures: [], offered: 0, pledge: 1, aurem: 0, choices: [], houseGifts: 0 },
  earned: [earned, 0, 0],
});
const [ART_NOTICE] = giftsBetween(STORM_QUEST(0), STORM_QUEST(0b001));
const [TENET_NOTICE] = giftsBetween(STORM_QUEST(0b001), STORM_QUEST(0b011));
/** The Storm's Art given as its glass wakes, and its first Tenet as its first boss falls, told at the foot. */
export const artGivenNotice = withNotice('journal', GEAR, ART_NOTICE!);
export const tenetGivenNotice = withNotice('journal', GEAR, TENET_NOTICE!);
