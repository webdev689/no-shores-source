// An Atheric quest in the Journal's bounties, after the board's, as Destiny 1's exotic bounties stood apart from its
// dailies: a card of its own for each one held or finished, its Atheric's name, what started it (the find or the
// keeper), and its steps (content/gear/atheric_bounties.json), each done, under way with its count, or still to come,
// a step of pieces with each piece ticked once held. A keeper's own quest is offered on their screen.
import bounties from '../../../../content/gear/atheric_bounties.json' with { type: 'json' };
import items from '../../../../content/gear/items.json' with { type: 'json' };
import type { AthericBountyState } from '../../network/passageMessages.ts';
import type { Node } from '../../ui/node.ts';
import { RARITIES } from '../../player/gear.ts';
import { gauge } from '../bountyTiles.ts';
import { INK, words } from '../gearNodes.ts';
import { iconNode } from '../journalIcons.ts';
import { keeperOf } from '../keepers.ts';

/** The Atheric rarity, whose colour the card's name wears. */
const ATHERIC = RARITIES[4];

/** A step of an Atheric quest as the content writes it (crates/gear `atheric_bounty::Step`), the fields the page
 *  reads. */
interface QuestStep {
  readonly kind: string;
  readonly count: number;
  readonly words: string;
  readonly lamp?: number;
  readonly to?: string;
  readonly pieces?: readonly { readonly id: string; readonly name: string; readonly words: string }[];
}

/** An Atheric quest as the content writes it (crates/gear `atheric_bounty::Bounty`), the fields the page reads. */
interface Quest {
  readonly id: string;
  readonly item: string;
  readonly level: number;
  readonly island?: string;
  readonly find?: string;
  readonly words?: string;
  readonly keeper?: string;
  readonly offer?: string;
  readonly drops?: readonly {
    readonly waking?: boolean;
    readonly sank?: number;
    readonly questline?: string;
    readonly forest_cache?: { readonly forest: string; readonly past: number };
  }[];
  readonly hidden?: boolean;
  readonly steps?: readonly QuestStep[];
}

/** A piece of a step of pieces as its card says it: its name and whether it is held. */
export interface AthericPiece {
  readonly name: string;
  readonly held: boolean;
}

/** A step of the quest as its card says it: its words, how far it is, whether it is done or still to come, and its
 *  pieces, for a step of them. */
export interface AthericStep {
  readonly words: string;
  readonly count: number;
  readonly target: number;
  readonly state: 'done' | 'under way' | 'to come';
  readonly pieces: readonly AthericPiece[];
}

/** The card's view: the Atheric's name, what started it, and each step. */
export interface AthericCard {
  readonly id: string;
  readonly name: string;
  readonly start: string;
  readonly finished: boolean;
  readonly steps: readonly AthericStep[];
}

/** The quests by id. */
const QUESTS: readonly Quest[] = bounties as readonly Quest[];

/** The Atheric a quest gives, by its name in the catalogue. */
const nameOf = (quest: Quest): string => items.items.find((item) => item.id === quest.item)?.name ?? quest.item;

/** What started a quest, as its card says it: the find, or the keeper who gave it. */
function startOf(quest: Quest): string {
  if (quest.find) return `Found: ${quest.find}`;
  const keeper = quest.keeper ? keeperOf(quest.keeper) : null;
  // A keeper's title names them ("The Armorsmith"), said mid-line as "from the Armorsmith".
  return keeper ? `From ${keeper.title.replace(/^The /, 'the ')}` : '';
}

/** The steps of a quest as they stand at `state`; none held shows every one to come. */
function stepsOf(quest: Quest, state: AthericBountyState | null): AthericStep[] {
  return (quest.steps ?? []).map((step: QuestStep, place): AthericStep => {
    const done = !!state && (state.finished || place < state.step);
    const now = !!state && !done && place === state.step;
    const count = done ? step.count : now ? Math.min(state.count, step.count) : 0;
    const pieces = (step.pieces ?? []).map((piece) => ({
      name: piece.name,
      held: done || (now && (state.pieces ?? []).includes(piece.id)),
    }));
    return {
      words: step.words,
      count,
      target: step.count,
      state: done ? 'done' : now ? 'under way' : 'to come',
      pieces,
    };
  });
}

/** Each quest the player holds or has finished, as its card says it, in the content's order; none they hold not. */
export function athericCards(held: readonly AthericBountyState[] | undefined): AthericCard[] {
  return QUESTS.flatMap((quest): AthericCard[] => {
    const state = held?.find((each) => each.id === quest.id);
    if (!state) return [];
    const [id, name, start, steps] = [quest.id, nameOf(quest), startOf(quest), stepsOf(quest, state)];
    return [{ id, name, start, finished: state.finished, steps }];
  });
}

/** The quest a keeper (by their counter's key) offers a player of `level` who neither holds it nor has finished it,
 *  as the rules judge it (crates/gear `Character::take_quest`); none else. */
export function athericOffered(
  held: readonly AthericBountyState[] | undefined,
  level: number,
  keeper: string,
): AthericCard | null {
  const quest = QUESTS.find((each) => each.keeper === keeper && level >= each.level);
  if (!quest || held?.some((each) => each.id === quest.id)) return null;
  return { id: quest.id, name: nameOf(quest), start: startOf(quest), finished: false, steps: stepsOf(quest, null) };
}

/** The ships' ranks by number, 1 to 5, as a find's drop names the least it comes from. */
const RANKS = ['Minor', 'Major', 'Elite', 'Miniboss', 'Boss'];

/** Where an Atheric's own quest begins, as the Compendium tells it, by the Atheric's id: its find and where it drops,
 *  or the keeper who gives it, and the level; none for a hidden one, whose mission tells its own, or Lanternfall's,
 *  found in its passages (`namedSource`). */
export function questStart(item: string): string | null {
  const quest = QUESTS.find((each) => each.item === item && !each.hidden && !each.island);
  if (!quest) return null;
  const keeper = quest.keeper ? keeperOf(quest.keeper) : null;
  if (keeper) return `Its own Atheric quest, from ${keeper.title.replace(/^The /, 'the ')} from level ${quest.level}.`;
  const [drop] = quest.drops ?? [];
  const forest = (hub: string): string => `${hub.charAt(0).toUpperCase()}${hub.slice(1)}'s forest`;
  const where = drop?.waking
    ? 'as the Spire fills in the Waking, once a week'
    : drop?.questline
      ? `in a questline's cache in ${forest(drop.questline)}`
      : drop?.forest_cache
        ? `in a dungeon's cache in ${forest(drop.forest_cache.forest)} deeper than depth ${drop.forest_cache.past}`
        : `in the flotsam of a ship you sank, ${RANKS[(drop?.sank ?? 1) - 1] ?? 'Minor'} or stronger`;
  return `Its own Atheric quest: the ${quest.find ?? 'find'}, found ${where}, from level ${quest.level}.`;
}

/** The kind of the Atheric a quest gives, by its key in the catalogue. */
export const athericKind = (id: string): string => {
  const item = QUESTS.find((each) => each.id === id)?.item;
  return items.items.find((each) => each.id === item)?.kind ?? '';
};

/** What a keeper says of the quest they offer. */
export const offerWords = (id: string): string => {
  const quest = QUESTS.find((each) => each.id === id);
  return quest?.offer ?? '';
};

/** Whether a held quest's step under way is a word with this keeper (by their counter's key): a talk, or bringing
 *  the pieces. */
export function athericTalkAt(held: readonly AthericBountyState[] | undefined, keeper: string): boolean {
  return QUESTS.some((quest) => {
    const state = held?.find((each) => each.id === quest.id && !each.finished);
    const step = state ? quest.steps?.[state.step] : undefined;
    return !!step && (step.kind === 'talk' || step.kind === 'bring') && step.to === keeper;
  });
}

/** A found quest's find, or a piece newly held, between two words of the rules: its name and its words, for the
 *  moment it is told. A find told in its passages (a quest of an island's) is none of these. */
export function athericFinds(
  before: readonly AthericBountyState[] | undefined,
  after: readonly AthericBountyState[] | undefined,
): { readonly key: string; readonly name: string; readonly words: string }[] {
  return QUESTS.flatMap((quest) => {
    const [was, now] = [before?.find((each) => each.id === quest.id), after?.find((each) => each.id === quest.id)];
    if (!now) return [];
    const found =
      !was && quest.find && !quest.island
        ? [{ key: `atheric-find-${quest.id}`, name: quest.find, words: quest.words ?? '' }]
        : [];
    const pieces = (quest.steps ?? []).flatMap((step) => step.pieces ?? []);
    const gained = pieces.filter((piece) => now.pieces?.includes(piece.id) && !was?.pieces?.includes(piece.id));
    return [
      ...found,
      ...gained.map((piece) => ({ key: `atheric-piece-${piece.id}`, name: piece.name, words: piece.words })),
    ];
  });
}

/** Whether lamp `lamp` of `island`'s passages stands cold for the player: the lamp the last step of a quest they
 *  hold kindles, as the rules judge it (crates/gear `Character::lamp_cold`). */
export function lampCold(held: readonly AthericBountyState[] | undefined, island: string, lamp: number): boolean {
  return QUESTS.some((quest) => {
    const state = held?.find((each) => each.id === quest.id && !each.finished);
    const steps = quest.steps ?? [];
    const last = steps[steps.length - 1];
    return !!state && state.step === steps.length - 1 && quest.island === island && last?.lamp === lamp;
  });
}

/** The card as the Journal draws it: the Atheric's name in its rarity's colour, what started it, each step a line,
 *  the one under way with its gauge and count, a step's pieces each ticked once held; `more` stands at its foot. */
export function athericCardNode(card: AthericCard, size = 1, more: readonly Node[] = []): Node {
  const pieceNode = (piece: AthericPiece, state: AthericStep['state']): Node => ({
    width: 'grow',
    gap: 6,
    padding: [0, 0, 0, 16],
    // A step to come is dimmed whole; under the step under way a piece not yet held is dimmed alone.
    opacity: piece.held || state !== 'under way' ? 1 : 0.6,
    children: [
      piece.held ? iconNode('taken', 16) : { width: 16, height: 16 },
      { width: 'grow', text: { words: piece.name, size, colour: piece.held ? INK.faint : INK.word } },
    ],
  });
  const stepNode = (step: AthericStep, place: number): Node => ({
    width: 'grow',
    direction: 'column',
    gap: 4,
    opacity: step.state === 'to come' ? 0.55 : 1,
    children: [
      {
        width: 'grow',
        gap: 6,
        children: [
          step.state === 'done' && iconNode('taken', 16),
          {
            width: 'grow',
            text: { words: `${place + 1}. ${step.words}`, size, colour: step.state === 'done' ? INK.faint : INK.word },
          },
        ],
      },
      ...(step.state === 'done' ? [] : step.pieces.map((piece) => pieceNode(piece, step.state))),
      step.state === 'under way' &&
        step.target > 1 &&
        step.pieces.length === 0 && {
          width: 'grow',
          gap: 8,
          alignY: 'center',
          children: [
            gauge(step.count, step.target, 6, INK.brassLit),
            words(`${step.count}/${step.target}`, size, INK.word),
          ],
        },
    ],
  });
  return {
    id: `atheric-${card.id}`,
    role: 'panel',
    width: 'grow',
    direction: 'column',
    gap: 6,
    padding: [12, 14, 14, 14],
    children: [
      words(card.name.toUpperCase(), size, ATHERIC.colour, { tracking: 1, ellipsis: true }),
      words('ATHERIC QUEST', size, INK.faint, { tracking: 3 }),
      card.start !== '' && { width: 'grow', text: { words: card.start, size, colour: INK.faint } },
      ...card.steps.map(stepNode),
      card.finished && words(`${card.name} is yours`, size, INK.brassLit),
      ...more,
    ],
  };
}
