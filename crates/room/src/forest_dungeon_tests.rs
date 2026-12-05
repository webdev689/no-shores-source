//! A block's dungeon: one block in four, never a village or a glade, its door at a spot off the trail facing it, the
//! same for every copy, its tier rising with depth; gone into by the door alone, the trip kept in the dungeon, and
//! come out of it into the block before the door with the trip as it was.

use super::BEFORE_DOOR_M;
use crate::{ForestAsk, PlayerId, Room, door_of, dungeon_tier, holds_dungeon, standing_on};
use combat::sight::apart;
use gear::clock::{DAY_MINUTES, RESET_MINUTE, WEEK_MINUTES};
use gear::{Difficulty, Refusal};
use wilds::{Tract, Venture};

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;

fn minute_of(week: u64) -> u64 {
    (week - 1) * WEEK_MINUTES + 5 * DAY_MINUTES + RESET_MINUTE + 60
}

fn kind_at(week: u64, depth: u32) -> (String, u64) {
    let forest = wilds::forest(HUB).expect("Underbough's forest");
    let stop = Venture::of(forest, week).stop(depth);
    (forest.tracts[stop.kind].key.clone(), stop.seed)
}

fn laid(depth: u32) -> Tract {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    venture.tract(&venture.stop(depth))
}

/// The first block of the week's forest at `from` or deeper that holds a dungeon, or none.
fn holding(from: u32, holds: bool) -> u32 {
    (from..).find(|&depth| holds_dungeon(&kind_at(WEEK, depth).0, kind_at(WEEK, depth).1) == holds).expect("a block")
}

fn block(tract: &Tract, depth: u32) -> Room {
    let mut room = Room::forest(tract, (HUB, WEEK, depth));
    room.set_minute(minute_of(WEEK));
    room
}

/// A player in `room` with `character`.
fn joined(room: &mut Room, character: &gear::Character) -> PlayerId {
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "let in");
    player
}

/// A character on a trip in the block at `depth`, come from the one before.
fn trekking(depth: u32) -> gear::Character {
    let mut character = gear::Character::starting();
    // Past the prologue and at level 20, as a dungeon's gate asks at Abyss.
    (character.story.prologue, character.xp) = (true, gear::power::xp_for_level(20));
    character.set_out(HUB, WEEK);
    let trek = character.trek.as_mut().expect("set out");
    (trek.depth, trek.from) = (depth, depth - 1);
    character
}

fn trek(room: &Room, player: PlayerId) -> Option<(u32, u32, bool)> {
    room.players[&player].character.trek.as_ref().map(|trek| (trek.depth, trek.from, trek.dungeon))
}

fn stand_at(room: &mut Room, player: PlayerId, at: [f64; 2]) {
    room.players.get_mut(&player).expect("in the room").fighter.body =
        standing_on(&room.floor, &room.blocks, at[0], at[1]);
}

#[test]
fn one_block_in_four_holds_a_dungeon_never_a_village_or_glade_its_tier_rising_with_depth() {
    let blocks: Vec<(String, u64)> =
        (2_900..2_960).flat_map(|week| (1..=8).map(move |depth| kind_at(week, depth))).collect();
    let holds: Vec<bool> = blocks.iter().map(|(kind, seed)| holds_dungeon(kind, *seed)).collect();
    let never = blocks.iter().zip(&holds).filter(|((kind, _), _)| kind == "village" || kind == "glade");
    assert!(never.clone().count() > 0 && never.into_iter().all(|(_, holds)| !holds), "never a village or glade");
    let others = blocks.iter().zip(&holds).filter(|((kind, _), _)| kind != "village" && kind != "glade");
    let (count, held) = others.fold((0, 0), |(count, held), (_, holds)| (count + 1, held + usize::from(*holds)));
    let share = held as f64 / f64::from(count);
    assert!((0.15..0.35).contains(&share), "one in four: {share} of {count}");
    let tiers = [1, 10, 11, 20, 21, 60].map(dungeon_tier);
    use Difficulty::{Abyss, Elite, Normal};
    assert_eq!(tiers, [Normal, Normal, Elite, Elite, Abyss, Abyss]);
}

#[test]
fn its_door_stands_at_a_spot_off_the_trail_facing_it_the_same_in_every_copy() {
    let depth = holding(1, true);
    let tract = laid(depth);
    let door = door_of(&tract).expect("a door");
    assert!(tract.spots.contains(&door.at), "at one of its spots");
    let nearest = tract.trail.iter().map(|point| apart(*point, door.at)).fold(f64::INFINITY, f64::min);
    let ahead = [door.at[0] + libm::sin(door.facing) * nearest, door.at[1] - libm::cos(door.facing) * nearest];
    assert!(tract.trail.iter().any(|point| apart(*point, ahead) < 0.01), "facing the trail");
    assert_eq!(Some(door.clone()), door_of(&laid(depth)), "every copy");
    assert_eq!(block(&tract, depth).forest_block().and_then(|block| block.door.clone()), Some(door));
    assert!(block(&tract, depth).blocks.len() > tract.blocks.len(), "its door stands solid");
    let none = holding(1, false);
    assert!(door_of(&laid(none)).is_none());
}

#[test]
fn the_door_alone_leads_in_the_trip_kept_inside_and_out_before_the_door_as_it_was() {
    let depth = holding(2, true);
    let tract = laid(depth);
    let mut room = block(&tract, depth);
    if let Some(super::Forest::Block(block)) = room.forest.as_mut() {
        block.waves = None;
    }
    let door = door_of(&tract).expect("a door");
    let player = joined(&mut room, &trekking(depth));
    assert_eq!(room.ask_forest(player, ForestAsk::EnterDungeon), Refusal::NotAtWay as u8 + 1, "away from the door");
    stand_at(&mut room, player, door.at);
    assert_eq!(room.ask_forest(player, ForestAsk::EnterDungeon), 0);
    assert_eq!(trek(&room, player), Some((depth, depth - 1, true)));
    let character = room.players[&player].character.clone();
    let mut dungeon = Room::forest_dungeon(&tract, (HUB, WEEK, depth), minute_of(WEEK)).expect("its dungeon");
    assert_eq!(dungeon.difficulty, dungeon_tier(depth));
    assert!(dungeon.run.is_some(), "a run");
    let inside = joined(&mut dungeon, &character);
    assert_eq!(trek(&dungeon, inside), Some((depth, depth - 1, true)), "kept inside");
    let stranger = joined(&mut dungeon, &trekking(depth));
    assert_eq!(trek(&dungeon, stranger), None, "a trip not gone in by its door ends");
    let back = dungeon.players[&inside].character.clone();
    let out = joined(&mut room, &back);
    assert_eq!(trek(&room, out), Some((depth, depth - 1, false)), "the trip as it was");
    let body = room.players[&out].fighter.body;
    assert!((apart([body.x, body.y], door.at) - BEFORE_DOOR_M).abs() < 0.5, "before the door");
    assert!((body.facing - door.facing).abs() < 1e-9, "facing out");
    let elsewhere = holding(depth + 1, false);
    let mut plain = block(&laid(elsewhere), elsewhere);
    let walker = joined(&mut plain, &trekking(elsewhere));
    assert_eq!(plain.ask_forest(walker, ForestAsk::EnterDungeon), Refusal::NotAtWay as u8 + 1, "no door");
    assert!(Room::forest_dungeon(&laid(elsewhere), (HUB, WEEK, elsewhere), minute_of(WEEK)).is_none());
}

#[test]
fn its_foes_stand_at_its_depths_levels_as_the_blocks_own_not_raised_by_its_tier() {
    for from in [2, 21] {
        let depth = holding(from, true);
        let dungeon = Room::forest_dungeon(&laid(depth), (HUB, WEEK, depth), minute_of(WEEK)).expect("its dungeon");
        let (low, high) = crate::forest_dead::forest_levels(HUB, depth).expect("the block's levels");
        let levels: Vec<u8> = dungeon.foes.values().map(|foe| foe.level).filter(|&level| level > 0).collect();
        assert!(!levels.is_empty(), "foes stand at depth {depth}");
        assert!(levels.iter().all(|level| (low..=high).contains(level)), "depth {depth}: {levels:?} in {low}..={high}");
        let middle = gear::world::island_levels("continent-1").map(|(low, high)| low + (high - low) / 2);
        assert_eq!(Some(dungeon.find_level()), middle.map(|level| dungeon.difficulty.raise(level)), "finds as a sea's");
    }
}
