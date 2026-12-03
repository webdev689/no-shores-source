import * as flatbuffers from 'flatbuffers';
import { Input } from '../../../generated/messages/ts/overlook/wire.ts';
import { Ask } from '../../../generated/messages/ts/overlook/wire/ask.ts';
import { heldIn, wholeIn } from './fleetMessages.ts';
import type { GearAsk } from './gearMessages.ts';
import type { CastAsk } from './artMessages.ts';
import { CONTROLS_FLOATS } from '../rules/movementRules.ts';
import type { Look } from './messages.ts';

/** A foe a player asks the room to stand before them: a type's number in the roster, a rank (one the type does not
 *  come in takes its first) and the element of a shield it stands with (the gear crate's number, none if 0); or every
 *  foe sent away. */
export type FoeAsk = { readonly type: number; readonly rank: number; readonly shield?: number } | 'clear';

/** The number an input's `spawn` carries to send every foe away. */
const CLEAR_FOES = 255;
/** An input's `spawn` carries a shield's element above a foe's four bits (crates/room/src/foes.rs `SHIELD_SHIFT`). */
export const SHIELD_SHIFT = 4;

/** One tick's input beyond its number: the intent's numbers (the controls', then the fight's), what the player's figure
 *  shows, their dress when it changed, what their hands hold, the room tick their screen showed, what they ask of the
 *  foes (none if nothing) and the foe's level (0 for none), whether they ask to respawn, fallen, an ask of their gear,
 *  a spell cast (spell 0 carries only Dusk Daggers' aim while it is held), whether they hold Use to revive, and the
 *  rod's buttons. */
export interface InputParts {
  readonly intent: Float64Array;
  readonly look: Look;
  readonly dress?: string;
  readonly arms: number;
  readonly seen: bigint;
  readonly spawn?: FoeAsk | undefined;
  readonly spawnLevel?: number;
  readonly respawn?: boolean;
  readonly ask?: GearAsk;
  readonly cast?: CastAsk;
  /** A menu is open on the player's screen, which others see over their head. */
  readonly menu?: boolean;
  /** Use is held to revive a fallen ally beside the player (crates/room/src/revive.rs). */
  readonly revive?: boolean;
  /** The rod's buttons: 1 Use held for it, 2 the line put away (crates/room/src/gather/fishing.rs). */
  readonly rod?: number;
}

/** The most a ulong field holds. */
const ULONG_MOST = 2n ** 64n - 1n;

/** One tick's input as its bytes, as the schema defines them: its number, its arms and a foe's type refused outside
 *  what their fields hold (a RangeError), and its frame, the tick seen and a foe's rank held within theirs. It carries
 *  `earlier` inputs before it, oldest first, for a link that may lose one: the room takes those it has not had. */
export function inputBytes(
  sequence: number,
  parts: InputParts,
  earlier: readonly { readonly sequence: number; readonly parts: InputParts }[] = [],
): Uint8Array<ArrayBuffer> {
  const builder = new flatbuffers.Builder(320 * (1 + earlier.length));
  const before = earlier.map((each) => inputOffset(builder, each.sequence, each.parts, 0));
  const carried = before.length > 0 ? Input.createEarlierVector(builder, before) : 0;
  builder.finish(inputOffset(builder, sequence, parts, carried));
  return builder.asUint8Array().slice();
}

/** An ask written into an input being built. */
export function askOffset(builder: flatbuffers.Builder, ask: GearAsk): flatbuffers.Offset {
  const named = ask.named === undefined ? 0 : builder.createString(ask.named);
  Ask.startAsk(builder);
  Ask.addKind(builder, ask.kind);
  Ask.addItem(builder, ask.item ?? 0);
  Ask.addSlot(builder, ask.slot ?? 0);
  Ask.addColumn(builder, ask.column ?? 0);
  Ask.addNode(builder, ask.node ?? 0);
  Ask.addRarity(builder, ask.rarity ?? 0);
  Ask.addLevel(builder, ask.level ?? 0);
  Ask.addCount(builder, ask.count ?? 0);
  Ask.addItemKind(builder, ask.itemKind ?? 0);
  if (named) Ask.addNamed(builder, named);
  return Ask.endAsk(builder);
}

function inputOffset(builder: flatbuffers.Builder, sequence: number, parts: InputParts, earlier: number): number {
  const numbers = Array.from(parts.intent);
  const controls = Input.createControlsVector(builder, numbers.slice(0, CONTROLS_FLOATS));
  const combat = Input.createCombatVector(builder, numbers.slice(CONTROLS_FLOATS));
  const anim = builder.createString(parts.look.anim);
  const dressed = parts.dress === undefined ? 0 : builder.createString(parts.dress);
  const ask = parts.ask === undefined ? 0 : askOffset(builder, parts.ask);
  const aim = parts.cast?.aim ? Input.createCastAimVector(builder, [...parts.cast.aim]) : 0;
  Input.startInput(builder);
  Input.addSequence(builder, wholeIn(sequence, 0, 0xffff_ffff, "the input's number"));
  Input.addControls(builder, controls);
  Input.addAnim(builder, anim);
  Input.addFrame(builder, Math.floor(heldIn(parts.look.frame, 0, 0xffff, "the look's frame")));
  Input.addFacing(builder, parts.look.facing);
  if (dressed) Input.addDress(builder, dressed);
  Input.addCombat(builder, combat);
  Input.addArms(builder, wholeIn(parts.arms, 0, 0xffff_ffff, 'the arms'));
  Input.addSeen(builder, parts.seen < 0n ? 0n : parts.seen > ULONG_MOST ? ULONG_MOST : parts.seen);
  const spawn = parts.spawn;
  const shielded = spawn === undefined || spawn === 'clear' ? 0 : wholeIn(spawn.shield ?? 0, 0, 3, "the foe's shield");
  Input.addSpawn(builder, spawn === 'clear' ? CLEAR_FOES : shielded << SHIELD_SHIFT);
  Input.addRespawn(builder, parts.respawn ?? false);
  if (ask) Input.addAsk(builder, ask);
  Input.addSpawnLevel(builder, wholeIn(parts.spawnLevel ?? 0, 0, 0xff, "the foe's level"));
  if (spawn !== undefined && spawn !== 'clear') {
    Input.addSpawnType(builder, wholeIn(spawn.type, 0, 0xff, "the foe's type"));
    Input.addSpawnRank(builder, Math.round(heldIn(spawn.rank, 1, 5, "the foe's rank")));
  }
  if (parts.cast) Input.addCast(builder, wholeIn(parts.cast.spell, 0, 0xff, 'the spell'));
  if (aim) Input.addCastAim(builder, aim);
  if (earlier) Input.addEarlier(builder, earlier);
  if (parts.menu) Input.addMenu(builder, true);
  if (parts.revive) Input.addRevive(builder, true);
  if (parts.rod) Input.addRod(builder, wholeIn(parts.rod, 0, 3, "the rod's buttons"));
  return Input.endInput(builder);
}
