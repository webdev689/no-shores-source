//! Wildlife's packs: one kind each, counted and ranked by its kind; a Tithe foe and an animal near each other fight;
//! and a quarter of a dungeon's band rooms holding a pack in place of the Tithe, every other room's band drawn as
//! before.

use super::packs::{pack, pack_rooms, room_pack};
use crate::garrison::garrison_tests::node;
use crate::garrison::{DUNGEON, draws_of, index};
use crate::{NodeKind, Room};
use ::foes::Rank::{self, Major, Miniboss, Minor};
use ::foes::roster::{GIANT_BAT, GIANT_RAT, GIANT_SCORPION, GIANT_SPIDER, REEVE, RUNNER};

fn is_animal(number: u8) -> bool {
    ::foes::foe_type(number).is_some_and(|found| found.faction == ::foes::factions::WILDLIFE)
}

#[test]
fn a_pack_is_of_one_kind_counted_and_ranked_by_its_kind() {
    let mut draws = draws_of(42);
    let mut kinds = [0_usize; 4];
    for _ in 0..400 {
        let drawn = pack(&mut draws, None);
        let number = drawn.members[0].0;
        assert!(drawn.members.iter().all(|member| member.0 == number), "one kind: {:?}", drawn.members);
        let (kind, least, most, led) = match number {
            GIANT_RAT => (0, 3, 4, false),
            GIANT_BAT => (1, 2, 3, false),
            GIANT_SPIDER => (2, 2, 3, true),
            GIANT_SCORPION => (3, 1, 2, true),
            other => panic!("not an animal: {other}"),
        };
        kinds[kind] += 1;
        assert!((least..=most).contains(&drawn.members.len()), "{:?}", drawn.members);
        let ranks: Vec<Rank> = drawn.members.iter().map(|member| member.1).collect();
        let first = if led { Major } else { Minor };
        assert_eq!(ranks[0], first);
        assert!(ranks[1..].iter().all(|&rank| rank == Minor));
    }
    assert!(kinds.iter().all(|&count| (70..=130).contains(&count)), "drawn evenly: {kinds:?}");
    assert_eq!(pack(&mut draws, Some(5)).members.len(), 5, "a count given is kept");
}

#[test]
fn a_tithe_foe_and_an_animal_near_each_other_fight() {
    let mut room = node(NodeKind::Outpost, "glade");
    let runner = room.stand_foe_at(RUNNER, 2, (-120.0, -120.0), 0.0, 0).unwrap();
    let rat = room.stand_foe_at(GIANT_RAT, 1, (-117.0, -120.0), 0.0, 0).unwrap();
    assert_ne!(room.foes[&runner].fighter.side, room.foes[&rat].fighter.side);
    let hurt = |room: &Room, id| room.foes.get(&id).is_none_or(|foe| foe.fighter.health < foe.fighter.health_max);
    let mut struck = false;
    for _ in 0..20 * 60 {
        room.tick();
        if hurt(&room, runner) || hurt(&room, rat) {
            struck = true;
            break;
        }
    }
    assert!(struck, "one strikes the other within twenty seconds");
}

#[test]
fn a_dungeon_room_holds_a_pack_one_time_in_four_never_the_end_room_every_other_band_drawn_as_before() {
    let held = (0..2000).filter(|&room| room_pack(7, room, 3).is_some()).count();
    assert!((400..=600).contains(&held), "one in four: {held}");
    let mut packs = 0;
    for (seed, key) in [(4242, "caverns"), (77, "crypt"), (9001, "mines")] {
        let style = dungeon::style_of(key).unwrap();
        let dungeon = dungeon::Dungeon::forge(seed, style);
        let room = Room::laid_dungeon("isle-test--dungeon", &dungeon, None, (REEVE, Miniboss), None).unwrap();
        let mut draws = draws_of(room.world_seed);
        let rooms: Vec<(usize, usize)> = room.garrison[1..]
            .iter()
            .map(|found| (dungeon.room_at(dungeon.cell_at(found.at)).unwrap(), found.members.len()))
            .collect();
        let drawn = pack_rooms(room.world_seed, &rooms);
        assert!(drawn.iter().any(Option::is_some), "a few rooms hold a pack, never none");
        for ((found, &(at, count)), pack) in room.garrison[1..].iter().zip(&rooms).zip(drawn) {
            assert_ne!(at, dungeon.end(), "never the end room");
            let tithe: Vec<(u8, Rank)> = (0..count).map(|_| DUNGEON[index(&mut draws, DUNGEON.len())]).collect();
            let wanted = pack.map_or(tithe, |pack| pack.members);
            let stood: Vec<(u8, Rank)> = found.members.iter().map(|member| (member.0, member.1)).collect();
            assert_eq!(stood, wanted);
            packs += usize::from(stood.iter().all(|member| is_animal(member.0)));
        }
    }
    assert!(packs > 0, "some room holds a pack");
}

#[test]
fn a_dungeon_of_two_band_rooms_or_more_holds_a_pack_in_one_at_least_each_drawn_as_before() {
    let rooms = [(1, 3), (2, 3), (3, 2), (4, 4)];
    for seed in 0..300 {
        let packs = pack_rooms(seed, &rooms);
        assert!(packs.iter().any(Option::is_some), "seed {seed}: none of its rooms holds a pack");
        let drawn: Vec<Option<Vec<(u8, Rank)>>> =
            rooms.iter().map(|&(room, count)| room_pack(seed, room, count).map(|pack| pack.members)).collect();
        if drawn.iter().any(Option::is_some) {
            assert_eq!(packs.into_iter().map(|pack| pack.map(|pack| pack.members)).collect::<Vec<_>>(), drawn);
        }
    }
    assert!(pack_rooms(5, &[(1, 3)]).len() == 1, "one band room is left to its own draw");
}
