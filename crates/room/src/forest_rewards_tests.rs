//! Underbough's forest gives what the Downs and the passages gave: a village's chapel holds Widow's Walk's crossbow;
//! its waves beaten count the Saltwarden's triumphs and hold the Old Boss; its dungeons' caches past depth 10 hold
//! the Keeper's Lens and count Under the Downs; its questlines' caches hold the cold lantern; its foes drop Pale Gold;
//! a thunderstorm over it strings the Gullwing; and the day's first waves beaten pay Essence.

use super::{CHAPEL_NUMBER, chapel_of};
use crate::forest_dead::CACHE_NUMBER;
use crate::{PlayerId, Room, barren, door_of};
use combat::fighter::Action;
use gear::Character;
use gear::clock::{DAY_MINUTES, RESET_MINUTE, WEEK_MINUTES};
use gear::dice::{Dice, Purpose};
use gear::forest_week::{CACHE_DEEPER, ForestWeek, Questline, Step};
use gear::triumphs::progress_of;
use wilds::{Tract, Venture};

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;
const MINUTE: u64 = (WEEK - 1) * WEEK_MINUTES + 5 * DAY_MINUTES + RESET_MINUTE + 60;

fn tract_at(depth: u32) -> Tract {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    venture.tract(&venture.stop(depth))
}

/// The first depth from `from` whose block's kind and seed `keep` keeps.
fn first_from(from: u32, keep: impl Fn(&str, u64) -> bool) -> u32 {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    let kind = |depth| (venture.forest.tracts[venture.stop(depth).kind].key.clone(), venture.stop(depth).seed);
    (from..).find(|&depth| keep(&kind(depth).0, kind(depth).1)).expect("such a block")
}

/// A character of level 30, past the prologue: level 20 by XP, and Hard Breach Legendaries worn whole for their
/// Prestige.
fn high() -> Character {
    let mut character = Character::starting();
    character.story.prologue = true;
    character.earn_xp(10_000_000, None);
    let dice = Dice { seed: 9, tick: 3, player: 1 };
    let slots = [gear::Slot::Head, gear::Slot::Torso, gear::Slot::Arms, gear::Slot::Legs];
    for (id, slot) in (900..).zip(slots) {
        let mut made = gear::vestige::make(id, gear::Rarity::Legendary, slot, 20, gear::Source::Breach, &dice);
        let mut piece = made.take().expect("a piece");
        piece.hard = true;
        (piece.xp, piece.bought) = (piece.xp_most(), u32::MAX);
        character.items.insert(id, (piece, gear::At::Worn(slot)));
    }
    assert_eq!(character.level(), 30);
    character
}

/// A player in `room` with `character`, of an account of their own.
fn joined(room: &mut Room, character: &Character) -> PlayerId {
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "let in");
    room.players.get_mut(&player).expect("in").owner = Some(format!("account {player}"));
    player
}

fn character(room: &Room, player: PlayerId) -> &Character {
    &room.players[&player].character
}

fn owns(room: &Room, player: PlayerId, item: &str) -> bool {
    character(room, player).items.values().any(|(each, _)| each.named.as_deref() == Some(item))
}

/// Seeds the room so the next roll it makes for `player`, `ahead` rolls on, falls under `chance` for `purpose`.
fn seed_under(room: &mut Room, player: PlayerId, (ahead, purpose, nth): (u64, Purpose, u32), chance: f64) {
    let tick = room.clock ^ ((room.rolls + ahead) << 32);
    let roll = |seed| Dice { seed, tick, player }.roll(purpose, nth);
    room.seed = (0..1_000_000).find(|&seed| roll(seed) < chance).expect("a seed rolling under");
}

#[test]
fn a_villages_chapel_holds_widows_walks_crossbow_for_one_of_its_level_once() {
    let depth = first_from(1, |key, _| key == "village");
    let tract = tract_at(depth);
    let at = chapel_of(&tract).expect("a village's chapel");
    let mut room = Room::forest(&tract, (HUB, WEEK, depth));
    let (high, low) = (joined(&mut room, &high()), joined(&mut room, &Character::starting()));
    room.dead_arrived(high);
    room.dead_arrived(low);
    assert!(room.finds.standing(CHAPEL_NUMBER).is_some());
    assert!(room.opened_by(low).contains(&CHAPEL_NUMBER), "shut to one under its level");
    assert!(!room.opened_by(high).contains(&CHAPEL_NUMBER));
    let walls = room
        .blocks
        .iter()
        .any(|block| (block.min_x..=block.max_x).contains(&at[0]) && (block.min_y..=block.max_y).contains(&at[1]));
    assert!(!walls, "it stands clear of the chapel's solids");
    room.pay_find(high, CHAPEL_NUMBER);
    assert!(owns(&room, high, "widows_walk"));
    assert!(room.opened_by(high).contains(&CHAPEL_NUMBER), "once");
    let mut again = Room::forest(&tract, (HUB, WEEK, depth));
    let had = joined(&mut again, character(&room, high));
    again.dead_arrived(had);
    assert!(again.opened_by(had).contains(&CHAPEL_NUMBER), "shut to one who has had it");
    assert!(chapel_of(&tract_at(first_from(1, |key, _| key != "village"))).is_none(), "a village's alone");
}

/// Each of the block's waves at `depth` felled as it stands, and the tick after the last.
fn beat_the_waves(room: &mut Room, depth: u32) {
    for _ in 0..crate::waves_at(depth) {
        for _ in 0..10 {
            room.tick();
        }
        let wave = room.forest_block().and_then(|block| block.waves.clone()).expect("waves").standing;
        for id in &wave {
            room.foes.get_mut(id).expect("standing").fighter.action = Action::Dead { elapsed: 0 };
        }
    }
    room.tick();
}

#[test]
fn the_days_first_waves_beaten_pay_every_player_in_the_block_one_essence_of_each_stock_and_the_second_none() {
    use gear::kinds::Stock;
    let essence = |character: &Character| [Stock::Weapon, Stock::Armor].map(|stock| character.materials.essence(stock));
    let depth = first_from(1, barren);
    let starting = essence(&Character::starting());
    let mut room = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
    room.set_minute(MINUTE);
    let players = [joined(&mut room, &Character::starting()), joined(&mut room, &Character::starting())];
    beat_the_waves(&mut room, depth);
    let once = starting.map(|held| held + gear::forest_rewards::WAVES_ESSENCE);
    for player in players {
        assert_eq!(essence(character(&room, player)), once, "the day's first");
    }
    let mut again = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
    again.set_minute(MINUTE + 60);
    let player = joined(&mut again, character(&room, players[0]));
    beat_the_waves(&mut again, depth);
    assert_eq!(essence(character(&again, player)), once, "the same day's second pays none");
}

#[test]
fn waves_beaten_deeper_than_depth_ten_count_the_saltwardens_two_and_hold_the_old_boss_for_every_player_in_the_block() {
    let depth = first_from(11, barren);
    let mut room = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
    room.set_minute(MINUTE);
    let mut seeker = high();
    seeker.atheric_bounties.held.insert("the_reefwall".to_owned(), (0, 0));
    let players = [joined(&mut room, &seeker), joined(&mut room, &Character::starting())];
    beat_the_waves(&mut room, depth);
    for player in players {
        let character = character(&room, player);
        assert_eq!(progress_of(character, "public-service"), 1);
        assert_eq!(progress_of(character, "above-and-beyond"), 1);
    }
    let pieces = &character(&room, players[0]).atheric_bounties.pieces;
    assert!(pieces.get("the_reefwall").is_some_and(|held| held.contains("old_boss")), "the Old Boss");
}

#[test]
fn a_forest_dungeons_cache_past_depth_ten_holds_the_keepers_lens_and_counts_under_the_downs() {
    let depth = first_from(11, crate::holds_dungeon);
    let tract = tract_at(depth);
    assert!(door_of(&tract).is_some());
    let mut room = Room::forest_dungeon(&tract, (HUB, WEEK, depth), MINUTE).expect("its dungeon");
    let mut seeker = high();
    seeker.atheric_bounties.held.insert("deepwatch".to_owned(), (0, 0));
    let player = joined(&mut room, &seeker);
    let cache = room.cache.expect("a cache");
    room.garrison[cache.post].cleared_at = Some(room.clock);
    room.keep_cache();
    let pieces = character(&room, player).atheric_bounties.pieces.get("deepwatch");
    assert!(pieces.is_some_and(|pieces| pieces.contains("keepers_lens")), "at depth {depth}");
    assert_eq!(progress_of(character(&room, player), "under-the-downs"), 1);
}

#[test]
fn a_questlines_cache_in_the_forest_may_hold_the_cold_lantern() {
    let depth = first_from(CACHE_DEEPER + 1, |_, _| true);
    let mut room = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
    room.set_minute(MINUTE);
    let mut seeker = high();
    let line = Questline { from: depth - CACHE_DEEPER, step: Step::Cache };
    seeker.forest = Some(ForestWeek { hub: HUB.into(), week: WEEK, questline: Some(line), ..ForestWeek::default() });
    let player = joined(&mut room, &seeker);
    room.dead_arrived(player);
    // The cache's pay rolls first, then the quest's drop: lanternfall's is the first quest's roll.
    seed_under(&mut room, player, (2, Purpose::AthericQuest, 0), 0.12);
    room.pay_find(player, CACHE_NUMBER);
    assert!(character(&room, player).atheric_bounties.held.contains_key("lanternfall"), "the lantern found");
}

#[test]
fn a_foe_felled_in_the_forest_may_drop_pale_gold() {
    let depth = first_from(1, |key, _| key == "village");
    let mut room = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
    let player = joined(&mut room, &Character::starting());
    let foe = *room.foes.keys().next().expect("the village's Tithe");
    room.mark_struck(player, foe, gear::Slot::Melee);
    seed_under(&mut room, player, (1, Purpose::CosmeticDrop, 3), gear::cosmetics::FELLED_CHANCE.0);
    room.pay_kill(foe);
    assert!(character(&room, player).keeps_cosmetic("pale_gold"));
}

#[test]
fn a_thunderstorm_over_underboughs_forest_strings_the_gullwing() {
    let depth = first_from(1, |_, _| true);
    let region = world::regions::of_node(HUB).expect("Underbough's region");
    let air = sky::air::Air::of_climate("temperate-coast", region.centre[1]);
    let storm = |minute: u64| {
        let world_s = sky::clock::world_seconds(minute as f64 * 60_000.0);
        sky::weather::storm_at(&air, region.centre[0], region.centre[1], world_s) > 0.0
    };
    for (minute, strung) in [(0.., true), (0.., false)].map(|(mut minutes, want)| {
        (minutes.find(|&minute| storm(MINUTE + minute) == want).expect("such a minute") + MINUTE, want)
    }) {
        let mut room = Room::forest(&tract_at(depth), (HUB, WEEK, depth));
        room.set_minute(minute);
        let mut stringer = high();
        stringer.atheric_bounties.held.insert("gullwing".to_owned(), (3, 0));
        let player = joined(&mut room, &stringer);
        let mut there = *room.fighter(player).expect("in");
        (there.body.x, there.body.y) = (0.0, 0.0);
        room.set_fighter(player, there);
        room.keep_forest_storms();
        assert_eq!(owns(&room, player, "gullwing"), strung, "at minute {minute}");
    }
}
