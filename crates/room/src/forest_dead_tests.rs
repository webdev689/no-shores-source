//! A block's bands and dead come from the block alone, alike in every copy: a village patrolled and holding 3 to 5
//! dead, a gorge, a ridge, a climb or a cave a light band one block in two, a stand and a glade none. A body is
//! searched once a week by each character from the region's table; a note read may begin a questline whose marked body
//! and cache stand two and four blocks deeper for its reader alone, each paid once; a body searched counts for a quest.

use super::{CACHE_NUMBER, DeadKind, MARKED_NUMBER, NOTE_REACH_M, bands_of, dead_of, forest_levels, forest_table};
use crate::asks::{Asked, OUT_OF_REACH};
use crate::find_holds::SEARCH_TICKS;
use crate::forest_room::Forest;
use crate::garrison::draws_of;
use crate::{PlayerId, Room};
use gear::Character;
use gear::forest_week::{CACHE_AUREM_A_DEPTH, Questline, Step};
use gear::quests::{Lane, quests_with};
use movement::Terrain;
use wilds::{Tract, Venture};

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;

fn venture(week: u64) -> Venture {
    Venture::of(wilds::forest(HUB).expect("Underbough's forest"), week)
}

fn tract_at(week: u64, depth: u32) -> Tract {
    let venture = venture(week);
    venture.tract(&venture.stop(depth))
}

/// The depth of the week's first block of a kind.
fn depth_of(kind: &str) -> u32 {
    let venture = venture(WEEK);
    (1..=7).find(|&depth| venture.forest.tracts[venture.stop(depth).kind].key == kind).expect("each kind in a round")
}

/// A player in `room` with `character`, at `at`.
fn joined(room: &mut Room, character: &Character, at: [f64; 2]) -> PlayerId {
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "let in");
    stand(room, player, at);
    player
}

fn stand(room: &mut Room, player: PlayerId, [x, y]: [f64; 2]) {
    let mut there = *room.fighter(player).expect("in");
    (there.body.x, there.body.y, there.body.z) = (x, y, room.floor.height_at(x, y));
    room.set_fighter(player, there);
}

fn character(room: &Room, player: PlayerId) -> &Character {
    &room.player(player).expect("in").character
}

/// A block with a body to search and a note beginning a questline as its first two dead, its finds laid again.
fn stand_block() -> (Room, [[f64; 2]; 2]) {
    let depth = depth_of("stand");
    let tract = tract_at(WEEK, depth);
    let mut room = Room::forest(&tract, (HUB, WEEK, depth));
    let Some(Forest::Block(block)) = room.forest.as_mut() else { panic!("a block") };
    let [first, second] = [tract.spots[0], tract.spots[1]];
    let posed = super::Dead { at: first, facing: 0.0, kind: DeadKind::Search, note: 0, quest: false, look: 7 };
    block.dead = vec![posed, super::Dead { at: second, kind: DeadKind::Note, note: 3, quest: true, ..posed }];
    let (dead, marks) = (block.dead.clone(), block.marks);
    room.lay_dead_finds(&dead, marks);
    (room, [first, second])
}

#[test]
fn a_village_is_patrolled_and_holds_three_to_five_dead_alike_in_every_copy() {
    let depth = depth_of("village");
    let tract = tract_at(WEEK, depth);
    let [one, other] = [(); 2].map(|()| Room::forest(&tract, (HUB, WEEK, depth)));
    let posts = |room: &Room| {
        format!("{:?}", room.garrison.iter().map(|post| (&post.members, &post.girds)).collect::<Vec<_>>())
    };
    assert_eq!(posts(&one), posts(&other), "every copy's bands alike");
    assert_eq!(one.forest_block(), other.forest_block(), "and its dead");
    assert!(!one.garrison.is_empty() && one.garrison.len() <= tract.posts.len());
    let (low, high) = forest_levels(HUB, depth).expect("Underbough's island's levels");
    for post in &one.garrison {
        assert!((2..=4).contains(&post.members.len()), "a band of 2 to 4");
        assert!(post.girds.iter().all(|&(level, _)| (low..=high).contains(&level)), "at the depth's levels");
    }
    assert_eq!(one.living_foes(), one.garrison.iter().map(|post| post.members.len()).sum::<usize>());
    let block = one.forest_block().expect("a block");
    assert!((3..=5).contains(&block.dead.len()), "{} dead", block.dead.len());
    assert!(block.dead.iter().all(|body| tract.spots.contains(&body.at)));
}

#[test]
fn a_stand_and_a_glade_hold_no_band_and_at_most_two_dead() {
    for kind in ["stand", "glade"] {
        let depth = depth_of(kind);
        let room = Room::forest(&tract_at(WEEK, depth), (HUB, WEEK, depth));
        assert_eq!(room.living_foes(), 0, "{kind}");
        assert!(room.forest_block().expect("a block").dead.len() <= 2, "{kind}");
    }
}

#[test]
fn a_gorge_a_ridge_a_climb_or_a_cave_holds_a_light_band_one_block_in_two() {
    for kind in ["gorge", "ridge", "climb", "cave"] {
        let banded: Vec<usize> = (0..400_u64)
            .map(|seed| bands_of(kind, 4, 3, &mut draws_of(seed)).iter().map(|band| band.members.len()).sum())
            .collect();
        assert!(banded.iter().all(|&foes| foes == 0 || foes == 2), "{kind}: a light band of two or none");
        let held = banded.iter().filter(|&&foes| foes == 2).count();
        assert!((150..=250).contains(&held), "{kind}: {held} of 400");
    }
    for kind in ["stand", "glade"] {
        assert!((0..50_u64).all(|seed| bands_of(kind, 4, 3, &mut draws_of(seed)).is_empty()), "{kind}");
    }
    let village = bands_of("village", 6, 12, &mut draws_of(1));
    assert_eq!(village.len(), 6, "a band at each post");
    assert!(village.iter().all(|band| band.members[0].1 == ::foes::Rank::Elite), "every band led from depth 11");
}

#[test]
fn the_dead_lie_a_third_of_each_kind_at_spots_of_their_own_and_one_note_in_five_begins_a_questline() {
    let mut kinds = [0_usize; 3];
    let (mut notes, mut quests) = (0, 0);
    for week in WEEK..WEEK + 6 {
        for depth in 1..=7 {
            let tract = tract_at(week, depth);
            let (dead, marks) = dead_of(&tract, (HUB, week, depth));
            assert_eq!((dead.clone(), marks), dead_of(&tract, (HUB, week, depth)), "from the block alone");
            let spots: Vec<[f64; 2]> = dead.iter().map(|body| body.at).chain([marks.body, marks.cache]).collect();
            for (nth, spot) in spots.iter().enumerate() {
                assert!(!spots[nth + 1..].contains(spot), "each at a spot of its own");
            }
            for body in &dead {
                kinds[body.kind as usize] += 1;
                notes += usize::from(body.kind == DeadKind::Note);
                quests += usize::from(body.quest);
                assert!(body.note < wilds::notes().len() && (!body.quest || body.kind == DeadKind::Note));
            }
        }
    }
    let all: usize = kinds.iter().sum();
    assert!(kinds.iter().all(|&count| count * 5 >= all && count * 2 <= all), "about a third each: {kinds:?}");
    assert!(quests > 0 && quests * 2 < notes, "{quests} of {notes} notes begin one");
}

#[test]
fn a_body_is_searched_once_a_week_by_each_character_whichever_copy_and_pays_from_the_regions_table() {
    let (mut room, [body, _]) = stand_block();
    let player = joined(&mut room, &Character::starting(), [body[0], body[1] - 1.2]);
    assert!(room.searchables_for(player).iter().any(|&(number, _)| number == 1));
    room.answer(player, Asked::Find { number: 1 });
    for _ in 0..=SEARCH_TICKS {
        room.tick();
    }
    let after = character(&room, player).clone();
    assert!(after.dead_searched((HUB, WEEK, depth_of("stand")), 0), "kept on the character");
    // What it pays, a material one time in ten among it, is the gear's to measure (`forest_week_tests`).
    assert_eq!(forest_table(HUB), gear::skills::table("beacon-shore"), "the Beacon Shore's own");
    assert!(room.searchables_for(player).iter().all(|&(number, _)| number != 1), "searched here");
    let (mut copy, _) = stand_block();
    let again = joined(&mut copy, &after, body);
    assert!(copy.searchables_for(again).iter().all(|&(number, _)| number != 1), "nor again in another copy");
    let other = joined(&mut copy, &Character::starting(), body);
    assert!(copy.searchables_for(other).iter().any(|&(number, _)| number == 1), "another character searches it");
}

#[test]
fn a_note_beside_its_body_is_read_within_reach_and_may_begin_a_questline() {
    let (mut room, [posed, note]) = stand_block();
    let depth = depth_of("stand");
    let player = joined(&mut room, &Character::starting(), [note[0] + NOTE_REACH_M + 0.5, note[1]]);
    room.answer(player, Asked::ReadNote { dead: 1 });
    assert_eq!(room.player(player).expect("in").answer, OUT_OF_REACH, "too far");
    stand(&mut room, player, posed);
    room.answer(player, Asked::ReadNote { dead: 0 });
    assert_eq!(room.player(player).expect("in").answer, OUT_OF_REACH, "no note beside a body to search");
    stand(&mut room, player, note);
    room.answer(player, Asked::ReadNote { dead: 1 });
    assert_eq!(room.player(player).expect("in").answer, 0);
    assert_eq!(character(&room, player).questline(HUB, WEEK), Some(Questline { from: depth, step: Step::Marked }));
}

#[test]
fn a_questlines_marked_body_and_cache_stand_for_its_reader_alone_two_and_four_blocks_deeper_each_paid_once() {
    let mut reader = Character::starting();
    assert!(reader.read_note((HUB, WEEK, 1), 0, true));
    let mut rooms = [1, 3, 5].map(|depth| Room::forest(&tract_at(WEEK, depth), (HUB, WEEK, depth)));
    let finds = |room: &Room, player| {
        let marked = room.searchables_for(player).iter().any(|&(number, _)| number == MARKED_NUMBER);
        (marked, room.chests_for(player).iter().any(|&(number, _)| number == CACHE_NUMBER))
    };
    let marked_at = |room: &Room| room.forest_block().expect("a block").marks.body;
    let at = marked_at(&rooms[0]);
    let read = joined(&mut rooms[0], &reader, at);
    assert_eq!(finds(&rooms[0], read), (false, false), "nothing at the note's own depth");
    let at = marked_at(&rooms[1]);
    let (read, other) = (joined(&mut rooms[1], &reader, at), joined(&mut rooms[1], &Character::starting(), at));
    assert_eq!((finds(&rooms[1], read), finds(&rooms[1], other)), ((true, false), (false, false)));
    rooms[1].pay_find(read, MARKED_NUMBER);
    let reader = character(&rooms[1], read).clone();
    assert_eq!(reader.questline(HUB, WEEK), Some(Questline { from: 1, step: Step::Cache }));
    assert_eq!(finds(&rooms[1], read), (false, false), "searched");
    let at = marked_at(&rooms[2]);
    let (read, other) = (joined(&mut rooms[2], &reader, at), joined(&mut rooms[2], &Character::starting(), at));
    assert_eq!((finds(&rooms[2], read), finds(&rooms[2], other)), ((false, true), (false, false)));
    let aurem = reader.materials.aurem;
    rooms[2].pay_find(read, CACHE_NUMBER);
    let paid = character(&rooms[2], read).materials.aurem - aurem;
    assert_eq!(paid, CACHE_AUREM_A_DEPTH * 5, "Aurem by the cache's depth");
    assert_eq!(character(&rooms[2], read).questline(HUB, WEEK), None);
    rooms[2].pay_find(read, CACHE_NUMBER);
    assert_eq!(character(&rooms[2], read).materials.aurem - aurem, paid, "paid once");
}

#[test]
fn a_second_questlines_marked_body_stands_unsearched_in_a_copy_where_the_account_searched_the_first() {
    let mut reader = Character::starting();
    assert!(reader.read_note((HUB, WEEK, 1), 0, true));
    let [mut marked_room, mut cache_room] =
        [3, 5].map(|depth| Room::forest(&tract_at(WEEK, depth), (HUB, WEEK, depth)));
    let marked = |room: &Room, player| room.searchables_for(player).iter().any(|&(number, _)| number == MARKED_NUMBER);
    let at = marked_room.forest_block().expect("a block").marks.body;
    let read = joined(&mut marked_room, &reader, at);
    assert!(marked_room.own(read, "reader"));
    marked_room.pay_find(read, MARKED_NUMBER);
    let reader = character(&marked_room, read).clone();
    marked_room.leave(read);
    let cache_at = cache_room.forest_block().expect("a block").marks.body;
    let read = joined(&mut cache_room, &reader, cache_at);
    cache_room.pay_find(read, CACHE_NUMBER);
    let mut reader = character(&cache_room, read).clone();
    assert!(reader.read_note((HUB, WEEK, 1), 1, true), "a second questline, the same week");
    let again = joined(&mut marked_room, &reader, at);
    assert!(marked_room.own(again, "reader"));
    assert!(marked(&marked_room, again), "its marked body stands for the same account in the same copy");
}

#[test]
fn a_body_searched_counts_for_a_quest_that_asks_for_one() {
    let defs = quests_with(&[serde_json::json!({
        "id": "fixture-dead", "name": "Fixture dead", "faction": 0, "story": true, "begin": "fixtureBegin",
        "tasks": [{ "id": "dead", "task": "Fixture dead", "goals": [{ "kind": "dead_searched", "text": "Fixture" }] }]
    })
    .to_string()]);
    let (mut room, [body, _]) = stand_block();
    room.set_quest_defs(defs);
    let mut fixture = Character::starting();
    fixture.story.prologue = true;
    fixture.allegiance.pledge = 1;
    fixture.quests = std::mem::take(&mut fixture.quests).kept_in(defs);
    for (id, place) in &mut fixture.quests.places {
        place.done = id != "fixture-dead";
    }
    let player = joined(&mut room, &fixture, body);
    assert_eq!(character(&room, player).now_in(defs, Lane::Story), Some((defs.quests.len() - 1, 0)));
    room.pay_find(player, 1);
    assert_eq!(character(&room, player).now_in(defs, Lane::Story), None, "counted, and the quest done");
    assert!(character(&room, player).quests.places["fixture-dead"].done);
}

#[test]
fn a_blocks_finds_stand_at_the_middle_of_its_depths_levels_with_a_band_or_none() {
    for kind in ["village", "glade"] {
        let depth = depth_of(kind);
        let room = Room::forest(&tract_at(WEEK, depth), (HUB, WEEK, depth));
        assert_eq!(room.living_foes() > 0, kind == "village", "{kind}: a band or none");
        let (low, high) = forest_levels(HUB, depth).expect("the depth's levels");
        assert_eq!(room.find_level(), room.difficulty.raise(low + (high - low) / 2), "{kind}");
    }
}
