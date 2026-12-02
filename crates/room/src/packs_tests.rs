//! Wildlife's packs: one kind each, counted and ranked by its kind; a patrol's dens along its ways, clear of its
//! places, sites, landings and square; three holding a pack, each standing on the ground as a player comes near and
//! walking its way, fighting the Tithe, never made whole, and moving to an unseen den once cleared; and a quarter of a
//! dungeon's band rooms holding a pack in place of the Tithe, every other room's band drawn as before.

use super::packs::{PACKS, pack, pack_rooms, room_pack};
use super::{LIFT_AFTER, LIFT_FAR, SITE_NEAR};
use crate::garrison::garrison_tests::{clear, node, run_baked, stand_player};
use crate::garrison::{CLEAR_AROUND, DUNGEON, STAND_AGAIN, draws_of, index};
use crate::{Entrance, NodeKind, Room};
use ::foes::Rank::{self, Major, Miniboss, Minor};
use ::foes::roster::{GIANT_BAT, GIANT_RAT, GIANT_SCORPION, GIANT_SPIDER, REEVE, RUNNER};
use combat::sight::apart;
use gear::quests::Place;

/// A Tithe site, a camp and a landing among five ways round a patrol's section, clear of its own square.
const TITHE: [f64; 2] = [-90.0, -20.0];
const CAMP: [f64; 2] = [170.0, -20.0];
const LANDING: [f64; 2] = [-30.0, -170.0];
/// A den holding no pack, far from where the tests' player stands near the others.
const FAR_DEN: [f64; 2] = [-190.0, 190.0];

fn ways() -> Vec<Vec<[f64; 2]>> {
    let steps = |from: i32, to: i32| (from..=to).map(|step| f64::from(step) * 10.0);
    vec![
        steps(-18, 18).map(|x| [x, -170.0]).collect(),
        steps(-16, 10).map(|y| [-170.0, y]).collect(),
        steps(-16, 10).map(|y| [170.0, y]).collect(),
        steps(-15, 15).map(|x| [x, -60.0]).collect(),
        steps(0, 18).map(|x| [x, 100.0]).collect(),
    ]
}

/// A patrol's room with its sites, places, ways and landing set, and its dens laid.
fn wild_room(id: &str, ways: Vec<Vec<[f64; 2]>>) -> Room {
    let mut room = node(NodeKind::Patrol, id);
    room.set_places(vec![Place { name: "Camp".into(), at: CAMP, radius: 10.0 }]);
    room.set_foe_sites(&[TITHE]);
    room.set_paths(ways);
    room.set_landings(&[LANDING]);
    room.lay_dens();
    room
}

fn packs_at(room: &Room) -> Vec<[f64; 2]> {
    room.foe_sites.iter().filter(|site| site.wild).map(|site| site.at).collect()
}

/// A point `reach` from a den toward the section's middle.
fn toward_middle(den: [f64; 2], reach: f64) -> [f64; 2] {
    let length = apart(den, [0.0, 0.0]);
    [den[0] - den[0] / length * reach, den[1] - den[1] / length * reach]
}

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
fn dens_lie_on_the_ways_150_m_apart_clear_of_places_sites_landings_and_the_square_twelve_at_most() {
    let room = wild_room("glade", ways());
    let dens = room.quests.dens.clone();
    assert!(dens.len() >= 4, "{dens:?}");
    let square = room.own_square().unwrap();
    for den in &dens {
        assert!(ways().iter().any(|way| way.contains(den)), "a point of a way: {den:?}");
        assert!(apart(*den, CAMP) - 10.0 >= 60.0 && apart(*den, TITHE) >= 100.0 && apart(*den, LANDING) >= 80.0);
        let [x, y] = *den;
        assert!(!((square.min_x..=square.max_x).contains(&x) && (square.min_y..=square.max_y).contains(&y)));
    }
    for way in ways() {
        let along = |den: &[f64; 2]| {
            let at = way.iter().position(|point| point == den).unwrap();
            way.windows(2).take(at).map(|pair| apart(pair[0], pair[1])).sum::<f64>()
        };
        let on: Vec<f64> = dens.iter().filter(|den| way.contains(den)).map(along).collect();
        assert!(on.first().is_none_or(|&first| first >= 150.0 - 1e-6), "{on:?}");
        assert!(on.windows(2).all(|pair| pair[1] - pair[0] >= 150.0 - 1e-6), "{on:?}");
    }
    // A way walked over and over lays twelve at most, never two together.
    let long: Vec<[f64; 2]> =
        (0..8).flat_map(|_| ways()[0].clone().into_iter().chain(ways()[0].clone().into_iter().rev())).collect();
    let dens = wild_room("glade", vec![long]).quests.dens;
    assert!(dens.len() <= 12, "{dens:?}");
    for (nth, &one) in dens.iter().enumerate() {
        assert!(dens[nth + 1..].iter().all(|&other| apart(one, other) >= 100.0), "{dens:?}");
    }
    // And none in a room but a patrol's.
    let mut mission = node(NodeKind::Mission, "glade");
    mission.set_paths(ways());
    mission.lay_dens();
    assert!(mission.quests.dens.is_empty() && packs_at(&mission).is_empty());
}

#[test]
fn three_dens_hold_a_pack_drawn_the_same_every_time_and_the_tithe_s_sites_stay_as_they_were() {
    let room = wild_room("glade", ways());
    let held = packs_at(&room);
    assert_eq!(held.len(), 3);
    assert!(held.iter().all(|den| room.quests.dens.contains(den)));
    assert_eq!(packs_at(&wild_room("glade", ways())), held, "the same on every machine");
    let tithe: Vec<[f64; 2]> = room.foe_sites.iter().filter(|site| !site.wild).map(|site| site.at).collect();
    let mut without = node(NodeKind::Patrol, "glade");
    without.set_foe_sites(&[TITHE]);
    assert_eq!(tithe, without.foe_sites.iter().map(|site| site.at).collect::<Vec<_>>());
}

/// Stands a player 145 m from the room's first pack's den, toward the middle, and runs till it stands: its post.
fn stood_pack(room: &mut Room) -> (crate::PlayerId, [f64; 2], usize) {
    let den = packs_at(room)[0];
    let player = room.join().unwrap();
    stand_player(room, player, toward_middle(den, SITE_NEAR - 5.0));
    run_baked(room, 3);
    let site = room.foe_sites.iter().find(|site| site.wild && site.at == den).unwrap();
    let at = site.post.expect("its pack stands");
    (player, den, room.garrison.iter().position(|post| post.at == at).unwrap())
}

#[test]
fn a_pack_stands_on_the_ground_as_a_player_comes_within_150_m_and_walks_its_way() {
    let mut room = wild_room("glade", ways());
    let den = packs_at(&room)[0];
    let player = room.join().unwrap();
    stand_player(&mut room, player, toward_middle(den, SITE_NEAR + 5.0));
    run_baked(&mut room, 3);
    assert!(room.foe_sites.iter().any(|site| site.at == den && site.post.is_none()), "none while no player is near");
    let (_, _, post) = stood_pack(&mut room);
    let ids = room.garrison[post].standing.clone();
    assert!(!ids.is_empty() && room.garrison[post].beat.is_some(), "a pack walking a beat");
    for id in &ids {
        let foe = &room.foes[id];
        assert!(is_animal(foe.brain.foe_type.number), "Wildlife's");
        assert!(!room.arriving(*id), "already on the ground, no airship");
    }
    let off_ways = |at: [f64; 2]| {
        ways()
            .iter()
            .flat_map(|way| way.windows(2).map(|pair| super::off_segment(at, pair)).collect::<Vec<_>>())
            .fold(f64::INFINITY, f64::min)
    };
    let start: Vec<[f64; 2]> =
        ids.iter().map(|id| [room.foes[id].fighter.body.x, room.foes[id].fighter.body.y]).collect();
    let mut farthest: f64 = 0.0;
    for _ in 0..30 * 60 {
        room.tick();
        for id in &ids {
            let body = &room.foes[id].fighter.body;
            assert!(off_ways([body.x, body.y]) <= 7.0, "it keeps to the way");
        }
        for (id, from) in ids.iter().zip(&start) {
            let body = &room.foes[id].fighter.body;
            farthest = farthest.max(apart([body.x, body.y], *from));
        }
    }
    assert!(farthest > 10.0, "and walks along it: {farthest:.1} m");
}

#[test]
fn a_tithe_foe_and_an_animal_near_each_other_fight() {
    let mut room = node(NodeKind::Patrol, "glade");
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
fn a_cleared_pack_moves_to_a_den_no_player_sees_and_never_stands_again_where_it_fell() {
    let mut room = wild_room("glade", ways());
    room.quests.dens.push(FAR_DEN);
    let (player, den, post) = stood_pack(&mut room);
    let before = packs_at(&room);
    let fell_at = room.garrison[post].at;
    clear(&mut room, post);
    let standing = toward_middle(den, SITE_NEAR - 5.0);
    let tick = |room: &mut Room| {
        for _ in 0..2 {
            stand_player(room, player, standing);
            room.tick();
        }
    };
    tick(&mut room);
    assert!(packs_at(&room).contains(&den), "it waits STAND_AGAIN");
    // The while passes at once, as ticking it out would take the test two seconds.
    room.clock += STAND_AGAIN;
    tick(&mut room);
    let after = packs_at(&room);
    assert_eq!(after.len(), 3, "still three packs");
    assert!(!after.contains(&den), "its den is dropped");
    assert!(room.garrison.iter().all(|found| found.at != fell_at), "and its post");
    let moved: Vec<&[f64; 2]> = after.iter().filter(|at| !before.contains(at)).collect();
    assert_eq!(moved.len(), 1);
    assert!(apart(*moved[0], standing) > SITE_NEAR, "out of the player's sight");
    let near_den = room.foes.values().filter(|foe| !foe.fighter.dead() && is_animal(foe.brain.foe_type.number));
    assert!(near_den.map(|foe| apart([foe.fighter.body.x, foe.fighter.body.y], den)).all(|off| off > 20.0));
}

#[test]
fn a_cleared_pack_with_no_other_den_free_stands_again_at_its_own_once_no_player_is_near_it() {
    // One way, clear of the square and the Tithe's site past its middle: one den, holding a pack.
    let way = (-18..=18).map(|step| [f64::from(step) * 10.0, 100.0]).collect();
    let mut room = wild_room("glade", vec![way]);
    assert_eq!(room.quests.dens.len(), 1, "{:?}", room.quests.dens);
    let (player, den, post) = stood_pack(&mut room);
    clear(&mut room, post);
    let tick = |room: &mut Room, at: [f64; 2]| {
        for _ in 0..2 {
            stand_player(room, player, at);
            room.tick();
        }
    };
    let near = toward_middle(den, SITE_NEAR - 5.0);
    tick(&mut room, near);
    // The while passes at once, as ticking it out would take the test two seconds.
    room.clock += STAND_AGAIN;
    tick(&mut room, near);
    let site = room.foe_sites.iter().find(|site| site.wild && site.at == den).unwrap();
    assert!(site.post.is_some(), "a player near it: it waits");
    tick(&mut room, [den[0], den[1] + SITE_NEAR + 20.0]);
    let site = room.foe_sites.iter().find(|site| site.wild && site.at == den).unwrap();
    assert_eq!((site.stood, site.post), (false, None), "its post dropped, to stand afresh as a player comes near");
    assert_eq!(packs_at(&room).len(), 1);
}

#[test]
fn a_cleared_pack_no_player_comes_near_is_not_let_go_to_stand_again_whole_where_it_fell() {
    let mut room = wild_room("glade", ways());
    let (player, den, post) = stood_pack(&mut room);
    let fell_at = room.garrison[post].at;
    clear(&mut room, post);
    let far = [-180.0, 180.0];
    assert!(apart(far, den) > LIFT_FAR);
    let ticks = |room: &mut Room| {
        for _ in 0..60 {
            stand_player(room, player, far);
            room.tick();
        }
    };
    ticks(&mut room);
    // Past the while a site no player comes near is let go, short of STAND_AGAIN.
    room.clock += LIFT_AFTER;
    ticks(&mut room);
    let site = room.foe_sites.iter().find(|site| site.wild && site.at == den).expect("its den holds it still");
    assert_eq!(site.post.map(|at| at == fell_at), Some(true), "its cleared post is kept, not let go");
}

#[test]
fn a_half_fallen_pack_is_never_made_whole() {
    let mut room = wild_room("glade", ways());
    let (player, den, post) = stood_pack(&mut room);
    assert!(room.garrison[post].members.len() >= 2, "this seed's first pack is two or more");
    let fallen = room.garrison[post].standing[0];
    let found = room.foes.get_mut(&fallen).unwrap();
    (found.fighter.health, found.fighter.action) = (0.0, combat::fighter::Action::Dead { elapsed: 0 });
    room.garrison[post].defending = true;
    let away = toward_middle(den, CLEAR_AROUND + 140.0);
    let ticks = |room: &mut Room| {
        for _ in 0..2 * 60 {
            stand_player(room, player, away);
            room.tick();
        }
    };
    ticks(&mut room);
    // The while a half-fallen group waits to be made whole passes at once, then its foes have two seconds more.
    room.clock += STAND_AGAIN;
    ticks(&mut room);
    let post = room.garrison.iter().position(|found| found.standing.contains(&fallen)).expect("its post kept");
    assert!(room.foes.get(&fallen).is_none_or(|foe| foe.fighter.dead()), "its fallen stays fallen");
    assert_eq!(room.garrison[post].standing[0], fallen, "none brought in its place");
}

#[test]
fn a_dungeon_room_holds_a_pack_one_time_in_four_never_the_end_room_every_other_band_drawn_as_before() {
    let held = (0..2000).filter(|&room| room_pack(7, room, 3, &PACKS).is_some()).count();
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
        let drawn = pack_rooms(room.world_seed, &rooms, &PACKS);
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
        let packs = pack_rooms(seed, &rooms, &PACKS);
        assert!(packs.iter().any(Option::is_some), "seed {seed}: none of its rooms holds a pack");
        let drawn: Vec<Option<Vec<(u8, Rank)>>> =
            rooms.iter().map(|&(room, count)| room_pack(seed, room, count, &PACKS).map(|pack| pack.members)).collect();
        if drawn.iter().any(Option::is_some) {
            assert_eq!(packs.into_iter().map(|pack| pack.map(|pack| pack.members)).collect::<Vec<_>>(), drawn);
        }
    }
    assert!(pack_rooms(5, &[(1, 3)], &PACKS).len() == 1, "one band room is left to its own draw");
}

/// A patrol's room as `wild_room` lays it, with a dungeon's entrance standing at `entrance` and its ways `ways`.
fn wild_room_with(ways: Vec<Vec<[f64; 2]>>, entrance: Option<[f64; 2]>) -> Room {
    let mut room = node(NodeKind::Patrol, "glade");
    room.set_places(vec![Place { name: "Camp".into(), at: CAMP, radius: 10.0 }]);
    room.set_foe_sites(&[TITHE]);
    room.set_paths(ways);
    room.set_landings(&[LANDING]);
    if let Some([x, y]) = entrance {
        room.entrances.push(Entrance { at: [x, y, 0.0], yaw: 0.0, model: 0 });
    }
    room.lay_dens();
    room
}

#[test]
fn dens_keep_clear_of_a_dungeon_s_entrance_and_of_each_other_across_ways() {
    let first = wild_room_with(ways(), None).quests.dens[0];
    let entrance = [first[0] + 20.0, first[1]];
    let room = wild_room_with(ways(), Some(entrance));
    assert!(room.quests.dens.iter().all(|&den| apart(den, entrance) >= 80.0), "{:?}", room.quests.dens);
    // Two ways along one trunk lay no two dens on top of each other.
    let mut shared = ways();
    shared.push(shared[0].clone());
    let room = wild_room_with(shared, None);
    for (nth, &one) in room.quests.dens.iter().enumerate() {
        for &other in &room.quests.dens[nth + 1..] {
            assert!(apart(one, other) >= 100.0, "{one:?} and {other:?}");
        }
    }
}

#[test]
fn a_pack_whose_den_held_no_post_moves_on_to_another_den_not_lost() {
    let mut room = wild_room("glade", ways());
    room.quests.dens.push(FAR_DEN);
    let site = room.foe_sites.iter().position(|site| site.wild).unwrap();
    let den = room.foe_sites[site].at;
    // As `stand_sites` leaves a den whose ground held no post for its pack: given up.
    room.quests.dens.retain(|other| *other != den);
    (room.foe_sites[site].stood, room.foe_sites[site].post) = (true, None);
    let player = room.join().unwrap();
    stand_player(&mut room, player, [-180.0, 180.0]);
    room.tick();
    let moved = room.foe_sites[site];
    assert!(moved.wild && !moved.stood && moved.at != den, "{moved:?}");
    assert!(room.quests.dens.contains(&moved.at), "to one of the zone's dens");
}
