/** The room module's exports from its compiled module, or from an instance a page made asynchronously: Chromium
 *  refuses `new WebAssembly.Instance` of a module over 8 MiB on a page's main thread, so a page instantiates it with
 *  `WebAssembly.instantiate` first. */
export const exportsOf = (from: WebAssembly.Module | WebAssembly.Instance): WebAssembly.Exports =>
  (from instanceof WebAssembly.Instance ? from : new WebAssembly.Instance(from, {})).exports;

/** What the compiled `room-wasm` module exports, as `roomDoor.ts` calls it: its memory, the reserving and releasing of
 *  memory to lend it bytes, and each door of the room. */
export interface RoomExports {
  readonly memory: WebAssembly.Memory;
  reserve(length: number): number;
  release(address: number, length: number): void;
  room_tick_seconds(): number;
  room_open(address: number, length: number): number;
  room_open_over_sea(address: number, length: number): number;
  room_open_node(address: number, length: number): number;
  room_open_dungeon(address: number, length: number, dungeon: number): number;
  room_open_run(address: number, length: number, patrolAddress: number, patrolLength: number): number;
  room_open_forest(address: number, length: number): number;
  room_open_breach(address: number, length: number): number;
  room_breach_company(player: number, address: number, length: number): number;
  room_breach_inside(address: number, length: number): number;
  room_breach_opened(address: number, length: number): number;
  room_hollow_lets(address: number, length: number): number;
  room_breach_progress(): bigint;
  room_breach_kept(): bigint;
  room_breach_restore(address: number, length: number): number;
  room_activities(minute: number): bigint;
  room_gates(level: number, prologue: number): bigint;
  room_open_deck(hull: number, faction: number, rank: number, level: number): number;
  room_open_sea(address: number, length: number, seed: number): number;
  room_open_fleet(): number;
  room_open_island(address: number, length: number): number;
  room_sea_island(id: number): bigint;
  room_sea_dungeon(address: number, length: number): bigint;
  room_sea_ashore(address: number, length: number): bigint;
  room_named(player: number): bigint;
  room_parked(address: number, length: number): number;
  room_sea_landed(id: number, low: number, high: number, address: number, length: number): number;
  room_isle_check_landings(): number;
  room_make_test(story: number): number;
  room_make_dwelling(): number;
  room_isle_land(address: number, length: number, landing: number): number;
  room_isle_plan(low: number, high: number, address: number, length: number): bigint;
  room_isle_heights(low: number, high: number, x: number, y: number, address: number, length: number): bigint;
  room_world_start(seconds: number): void;
  room_take_foe_asks(): void;
  room_story_wreck(): void;
  room_join(): number;
  room_join_at(entrance: number): number;
  room_stand_at_spawn(player: number): number;
  room_stand_where_left(player: number): number;
  room_refusal(): bigint;
  room_joined(player: number): bigint;
  room_leave(player: number): void;
  room_input(player: number, address: number, length: number): number;
  room_tick(): void;
  room_snapshot_prepare(): void;
  room_snapshot_for(player: number): bigint;
  room_taken(messages: number): bigint;
  room_gear(player: number): bigint;
  room_character(player: number): bigint;
  room_judged_moved(player: number): number;
  room_kitted(): bigint;
  room_mail_lying(player: number): void;
  room_shut(player: number, address: number, length: number): bigint;
  room_difficulty(seas: number): number;
  room_minute(minute: number): number;
  room_epoch(unixMs: number): void;
  room_reseed(lootLow: number, lootHigh: number, worldLow: number, worldHigh: number): number;
  room_restore_character(player: number, address: number, length: number): number;
  room_kept(player: number): bigint;
  room_restore_joined(player: number, address: number, length: number): number;
  room_own(player: number, address: number, length: number): number;
  room_name(player: number, address: number, length: number): number;
  room_tag(player: number, address: number, length: number): number;
  room_ask_aboard(player: number): number;
  room_board(player: number, address: number, length: number): number;
  room_guild(player: number, address: number, length: number): number;
  room_water(player: number): bigint;
  room_hold(player: number, held: number): number;
  room_keep_characters(): number;
  room_none_kept(player: number): void;
  room_furnish(address: number, length: number): number;
  room_hulls(): bigint;
  room_roster(): bigint;
  room_dungeon(address: number, length: number): bigint;
  room_main_ports(): bigint;
  room_stand_foe(type: number, rank: number, x: number, y: number, facing: number, level: number): number;
  room_clear_foes(): number;
  room_set_spawn(x: number, y: number): number;
  room_put_player(player: number, x: number, y: number): number;
  room_story_take(player: number, kind: number): number;
  room_story_storm(player: number): number;
  room_story_hunt(foe: number, player: number): number;
  room_story_post(crew: number, x: number, y: number, facing: number): number;
  room_stand_block(minX: number, minY: number, maxX: number, maxY: number, top: number, bottom: number): number;
  room_take_block(minX: number, minY: number, maxX: number, maxY: number, top: number, bottom: number): number;
  room_outpost(address: number, length: number): number;
  room_outpost_errands(): bigint;
  room_outpost_answered(id: number, answer: number): number;
  room_outpost_stood(): number;
  room_outpost_parting(player: number): number;
  room_outpost_gate(x: number, y: number, facing: number): number;
  room_dwelling_purse(player: number): bigint;
  room_dwelling_settle(player: number, address: number, length: number): number;
  /** Only in the scratch module for pictures (`--features qa`): stands a captain `metres` east of the first ship. */
  room_qa_hostile?(metres: number): number;
}
