//! What comes down, what clears and what opens in a patrol's dungeon room: a pillar a player's swing brings down
//! kills the foes on the floor it falls on, for them, and takes a quarter of a great foe's health, harming no player;
//! a chandelier comes down only to a shot, which stops at its ring; rubble clears and stands again; an alcove's wall
//! waits while a player stands in it; each mends only once no body stands where it fell; each is laid in the order
//! the snapshot's bits name them; and an Art reaches them only along a clear line, a chandelier never.

use crate::dungeon_ground::DungeonGround;
use crate::dungeon_ground::breakables::{Breaks, Kind};
use crate::judging::{EventKind, How};
use crate::{Floor, PlayerId, Room};
use combat::fighter::FighterId;
use combat::sight::{bearing, clear_line};
use combat::tuning::CHEST;
use combat::{Happening, Status};
use dungeon::{CELL_M, Collapse, Dungeon, Falls};
use movement::{TUNING, Terrain};

const PATROLS: [&str; 5] =
    ["saltgrass-downs", "lion-grasslands", "whitewind-tundra", "bogmire-sloughs", "ochre-wastes"];

/// Every patrol dungeon these tests look through, by its patrol and number, and laid.
fn patrol_dungeons() -> impl Iterator<Item = (&'static str, usize, Dungeon)> {
    PATROLS.into_iter().flat_map(|patrol| {
        (0..dungeon::PER_PATROL).map(move |number| {
            let (seed, style) = dungeon::of_patrol(patrol, number);
            (patrol, number, Dungeon::forge(seed, style))
        })
    })
}

/// A patrol's dungeon room with a player in it.
fn room_of(patrol: &str, number: usize) -> (Room, PlayerId) {
    let mut room = Room::dungeon(patrol, number, Some((5, 9))).expect("a dungeon");
    let player = room.join().expect("space");
    room.tick();
    (room, player)
}

/// Stands a fighter at feet `at`, whole and idle, aimed at `toward`.
fn stand(room: &mut Room, id: FighterId, at: [f64; 3], toward: [f64; 3]) {
    let mut there = *room.fighter(id).expect("in");
    (there.body.x, there.body.y, there.body.z) = (at[0], at[1], at[2]);
    there.aim = bearing([at[0], at[1]], [toward[0], toward[1]]);
    there.body.facing = there.aim;
    there.health = there.health_max;
    there.action = combat::fighter::Action::Idle;
    room.set_fighter(id, there);
}

fn swing(room: &mut Room, player: PlayerId) {
    let striker = *room.fighter(player).expect("in");
    room.happened(player, &striker, Some(Happening::Struck(crate::arts::arts_tests::chop())), &[]);
}

fn middle(at: &[f64; 6]) -> [f64; 3] {
    [f64::midpoint(at[0], at[2]), f64::midpoint(at[1], at[3]), at[4]]
}

/// A collapse's breakable by its number in the room's list.
fn fallen(room: &Room, collapse: &Collapse) -> usize {
    let list = &room.finds.breakables.list;
    list.iter().position(|each| each.crushed == Some(collapse.crushed)).expect("its breakable")
}

/// Whether feet on the floor at `at` stand on a crushed floor, a body's half-width round it.
fn on_floor(at: [f64; 3], crushed: &[f64; 6]) -> bool {
    let reach = TUNING.radius;
    at[0] > crushed[0] - reach && at[0] < crushed[2] + reach && at[1] > crushed[1] - reach && at[1] < crushed[3] + reach
}

/// A spot on the floor 0.5 m off one of a box's sides, a metre's walk open behind it and off the crushed floor, and
/// the point of the box it faces.
fn beside(room: &Room, at: &[f64; 6], crushed: &[f64; 6]) -> Option<([f64; 3], [f64; 3])> {
    let [x, y, floor] = middle(at);
    let half = [(at[2] - at[0]) / 2.0, (at[3] - at[1]) / 2.0];
    dungeon::SIDES.into_iter().find_map(|side| {
        let [dx, dy] = side.unit();
        let out = (half[0] * dx).abs() + (half[1] * dy).abs() + 0.5 + TUNING.radius;
        let spot = [x + dx * out, y + dy * out, floor];
        let open = !room.floor.walled_at((spot[0] + dx, spot[1] + dy), (spot[0], spot[1]), floor);
        (open && !on_floor(spot, crushed)).then_some((spot, [x, y, floor]))
    })
}

#[test]
fn a_players_swing_brings_a_pillar_down_killing_the_foes_it_falls_on_for_them_and_harming_no_player() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let pillars = laid.collapses.iter().filter(|collapse| collapse.falls == Falls::Pillar).copied();
        let pillars: Vec<Collapse> = pillars.collect();
        let (room, player) = room_of(patrol, number);
        let spot = pillars.iter().find_map(|pillar| Some((*pillar, beside(&room, &pillar.struck, &pillar.crushed)?)));
        spot.map(|(pillar, spot)| (room, player, pillar, spot))
    });
    let (mut room, player, pillar, (spot, face)) = found.expect("a pillar a player can reach");
    let number = fallen(&room, &pillar);
    let crushed = pillar.crushed;
    let [fall_x, fall_y] = pillar.fall.expect("the way it falls").unit();
    // Two foes on the floor it falls on, one past its foot, a great one at its far end, and one well off it.
    let great = *room.foes.iter().find(|(_, foe)| foe.brain.rank >= ::foes::Rank::Miniboss).expect("the Reeve").0;
    let mut others = room.foes.keys().copied().filter(|&foe| foe != great);
    let (under, off) = (others.next().expect("a foe"), others.next().expect("another"));
    let [x, y, floor] = middle(&pillar.struck);
    let along = |far: f64| [x + fall_x * far, y + fall_y * far, floor];
    let (high, tall) = (pillar.struck[5] - floor, (pillar.struck[2] - pillar.struck[0]) / 2.0);
    stand(&mut room, under, along(tall + 1.2), face);
    stand(&mut room, great, along(high - 0.3), face);
    stand(&mut room, off, along(-(tall + 6.0)), face);
    for foe in [under, great] {
        assert!(on_floor(along(if foe == under { tall + 1.2 } else { high - 0.3 }), &crushed));
    }
    let shield = gear::element::Shield { element: gear::element::Element::Volt, left: 40.0, most: 40.0, struck_at: 0 };
    room.foes.get_mut(&under).expect("in").shield = Some(shield);
    room.foes.get_mut(&great).expect("in").shield = None;
    // Another player stands on that floor too.
    let other = room.join().expect("space");
    stand(&mut room, other, along(tall + 2.0), face);
    stand(&mut room, player, spot, face);
    let xp = room.players[&player].character.xp;
    room.events.clear();
    assert!(room.floor.walled_at((spot[0], spot[1]), (face[0], face[1]), floor), "solid while it stands");
    swing(&mut room, player);
    assert!(!room.finds.breakables.list[number].standing, "the swing brings it down");
    assert!(!room.floor.walled_at((spot[0], spot[1]), (face[0], face[1]), floor), "nothing stands there now");
    let crushed_by = |foe| {
        room.events.iter().any(|event| {
            event.kind == EventKind::Hit
                && event.how == Some(How::Crush)
                && event.striker == player
                && event.defender == foe
        })
    };
    let killed = |foe| room.events.iter().any(|event| event.kind == EventKind::Killed && event.defender == foe);
    assert!(room.fighter(under).expect("in").dead(), "the foe under it, shield and all, is killed");
    assert!(crushed_by(under) && killed(under), "told as the player's crush and kill");
    assert!(room.foes[&under].struck_by.contains_key(&player), "its kill the player's");
    assert!(room.players[&player].character.xp > xp, "and paid to them");
    let reeve = room.fighter(great).expect("in");
    assert!(crushed_by(great) && !reeve.dead(), "a Miniboss is not killed");
    assert!((reeve.health - reeve.health_max * 0.75).abs() < 1e-6, "it loses a quarter: {}", reeve.health);
    let away = room.fighter(off).expect("in");
    assert!((away.health - away.health_max).abs() < 1e-9 && !crushed_by(off), "a foe off the floor is untouched");
    let standing = room.fighter(other).expect("in");
    assert!((standing.health - standing.health_max).abs() < 1e-9, "no player is harmed");
    assert!(!room.events.iter().any(|event| event.defender == other), "nor struck");
    // It stands again with the chests, but not while the Reeve still stands on the floor it fell on.
    room.finds.drawn = false;
    room.keep_finds();
    room.keep_breakables();
    assert!(!room.finds.breakables.list[number].standing, "it waits on the Reeve");
    stand(&mut room, great, along(-(tall + 6.0)), face);
    stand(&mut room, other, along(-(tall + 6.0)), face);
    room.keep_breakables();
    assert!(room.finds.breakables.list[number].standing, "it stands again once its floor is clear");
    assert!(room.floor.walled_at((spot[0], spot[1]), (face[0], face[1]), floor), "solid again");
}

#[test]
fn a_chandelier_comes_down_to_a_shot_stopped_at_its_ring_and_never_to_a_swing_from_under_it() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let rings = laid.collapses.iter().filter(|collapse| collapse.falls == Falls::Chandelier).copied();
        let rings: Vec<Collapse> = rings.collect();
        if rings.is_empty() {
            return None;
        }
        let (room, player) = room_of(patrol, number);
        // A cell's middle beside the ring's, in its room, the ring in sight from a player's chest there.
        let seen = rings.iter().find_map(|ring| {
            let cell = laid.cell_at(ring.struck_middle());
            let target = [f64::midpoint(ring.struck[0], ring.struck[2]), f64::midpoint(ring.struck[1], ring.struck[3])];
            let target = [target[0], target[1], f64::midpoint(ring.struck[4], ring.struck[5])];
            dungeon::SIDES.into_iter().find_map(|side| {
                let next = laid.beside(cell, side).filter(|&next| laid.room_at(next) == Some(ring.room))?;
                let [x, y] = laid.centre(next);
                let chest = [x, y, laid.floor_of(next) + 1.2];
                clear_line(&room.blocks, &room.floor, chest, target).then_some((*ring, [x, y, chest[2] - 1.2], target))
            })
        });
        seen.map(|(ring, spot, target)| (room, player, ring, spot, target))
    });
    let (mut room, player, ring, spot, target) = found.expect("a chandelier in sight");
    let number = fallen(&room, &ring);
    // A swing from under it never reaches it.
    let under = middle(&ring.crushed);
    stand(&mut room, player, under, spot);
    swing(&mut room, player);
    assert!(room.finds.breakables.list[number].standing, "out of a swing's reach");
    // A foe under it, and an arrow loosed at the ring from the next cell.
    let ordinary = |(_, foe): &(&FighterId, &crate::foes::Foe)| foe.brain.rank < ::foes::Rank::Miniboss;
    let foe = *room.foes.iter().find(ordinary).expect("a foe").0;
    stand(&mut room, foe, under, spot);
    room.foes.get_mut(&foe).expect("in").shield = None;
    stand(&mut room, player, spot, target);
    let chest = [spot[0], spot[1], spot[2] + 1.2];
    let way = bearing([chest[0], chest[1]], [target[0], target[1]]);
    let pitch = libm::atan2(target[2] - chest[2], libm::hypot(target[0] - chest[0], target[1] - chest[1]));
    let arrow = combat::shots::loose(player, combat::Ranged::Bow, chest, way, pitch, 1.0);
    // Flown, it stops at the ring, which it would have flown past; a foe's on the same line flies past it.
    let stop = |arrow: combat::Shot, rings: bool| {
        let mut shot = arrow;
        for _ in 0..40 {
            let flight = combat::shots::fly(&shot, &room.blocks, &room.floor, &[]);
            match if rings { room.ring_stops(&shot, flight) } else { flight } {
                combat::shots::Flight::Flying(next) => shot = next,
                combat::shots::Flight::Stopped { at, .. } => return at,
            }
        }
        shot.at
    };
    let at = stop(arrow, true);
    let inside = (0..3).all(|axis| {
        let (low, high) =
            if axis == 2 { (ring.struck[4], ring.struck[5]) } else { (ring.struck[axis], ring.struck[axis + 2]) };
        at[axis] > low - 1e-9 && at[axis] < high + 1e-9
    });
    assert!(inside, "stopped on the ring: {at:?}");
    let past = stop(arrow, false);
    let foes_arrow = combat::Shot { owner: foe, ..arrow };
    assert_eq!(stop(foes_arrow, true), stop(foes_arrow, false), "a foe's arrow is not stopped by the ring");
    assert!(
        libm::hypot(past[0] - chest[0], past[1] - chest[1]) > libm::hypot(at[0] - chest[0], at[1] - chest[1]) + 0.3
    );
    let fighter = *room.fighter(player).expect("in");
    room.happened(player, &fighter, Some(Happening::Loosed(arrow)), &[]);
    for _ in 0..10 {
        room.fly_shots();
    }
    assert!(!room.finds.breakables.list[number].standing, "the arrow brings it down");
    assert!(room.fighter(foe).expect("in").dead(), "on the foe under it");
}

#[test]
fn rubble_clears_to_a_players_swing_and_stands_again_with_the_chests_but_never_on_a_body() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let &cell = laid.rubble.first()?;
        let [x, y] = laid.centre(cell);
        let corridor = |next: usize| laid.cells[next] == dungeon::Cell::Corridor && !laid.rubble.contains(&next);
        let side = dungeon::SIDES.into_iter().find(|&side| laid.beside(cell, side).is_some_and(corridor))?;
        Some((patrol, number, laid.rubble_box(cell), [x, y], side.unit()))
    });
    let (patrol, number, heap, [x, y], [dx, dy]) = found.expect("a dungeon with rubble");
    let (mut room, player) = room_of(patrol, number);
    let floor = heap[4];
    let spot = [x + dx * (CELL_M / 2.0 + 0.5 + TUNING.radius), y + dy * (CELL_M / 2.0 + 0.5 + TUNING.radius), floor];
    let heap_at = room.finds.breakables.list.iter().position(|each| each.kind == Kind::Rubble && each.at == heap);
    let heap_at = heap_at.expect("its breakable");
    assert!(room.floor.walled_at((spot[0], spot[1]), (x, y), floor), "it shuts the corridor");
    stand(&mut room, player, spot, [x, y, floor]);
    swing(&mut room, player);
    assert!(!room.finds.breakables.list[heap_at].standing, "the swing clears it");
    assert!(!room.floor.walled_at((spot[0], spot[1]), (x, y), floor), "the corridor open");
    room.finds.drawn = false;
    room.keep_finds();
    stand(&mut room, player, [x, y, floor], spot);
    room.keep_breakables();
    assert!(!room.finds.breakables.list[heap_at].standing, "never round a body");
    stand(&mut room, player, spot, [x, y, floor]);
    room.keep_breakables();
    assert!(room.finds.breakables.list[heap_at].standing, "it stands again");
    assert!(room.floor.walled_at((spot[0], spot[1]), (x, y), floor), "shut again");
}

#[test]
fn an_alcoves_wall_breaks_leaving_the_hidden_vault_shut_and_stands_again_only_once_no_player_is_in_it() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let (wall, alcove) = laid.alcove_walls().first().copied()?;
        laid.hidden?;
        Some((patrol, number, wall, laid.centre(laid.rooms[alcove].cells[0]), alcove))
    });
    let (patrol, number, wall, [x, y], alcove) = found.expect("an alcove beside a hidden vault");
    let (mut room, player) = room_of(patrol, number);
    let list = &room.finds.breakables.list;
    let number = list.iter().position(|each| each.kind == Kind::Wall && each.behind == Some(alcove)).expect("its wall");
    assert_eq!(room.finds.breakables.list[number].at, wall);
    assert!(room.finds.breakables.hidden_shut());
    assert!(room.break_at(player, middle(&wall), 0.15));
    assert!(!room.finds.breakables.list[number].standing);
    assert!(room.finds.breakables.hidden_shut(), "the hidden vault's walls are its own");
    room.finds.drawn = false;
    room.keep_finds();
    stand(&mut room, player, [x, y, wall[4]], middle(&wall));
    room.keep_breakables();
    assert!(!room.finds.breakables.list[number].standing, "it waits while a player is in the alcove");
    let away = [x + 40.0, y, wall[4]];
    stand(&mut room, player, away, middle(&wall));
    room.keep_breakables();
    assert!(room.finds.breakables.list[number].standing, "and stands again once none is");
}

#[test]
fn a_collapse_smashes_every_wooden_piece_pot_and_barrel_on_the_floor_it_crushes_each_told_once() {
    let meets = |crushed: &[f64; 6], each: &Breaks| {
        let at = each.at;
        each.kind.smashes()
            && at[0] < crushed[2]
            && crushed[0] < at[2]
            && at[1] < crushed[3]
            && crushed[1] < at[3]
            && (at[4] - crushed[4]).abs() < TUNING.step
    };
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let ground = DungeonGround::of_room(&laid, &[]).expect("its ground");
        let collapse = laid
            .collapses
            .iter()
            .find(|collapse| ground.breakable.iter().any(|each| meets(&collapse.crushed, each)))?;
        Some((patrol, number, *collapse))
    });
    let (patrol, number, collapse) = found.expect("a collapse falling on what smashes");
    let (mut room, player) = room_of(patrol, number);
    let Floor::Dungeon(ground) = &room.floor else { panic!("a dungeon's floor") };
    let pieces: Vec<usize> =
        (0..ground.breakable.len()).filter(|&nth| meets(&collapse.crushed, &ground.breakable[nth])).collect();
    room.events.clear();
    assert!(room.break_at(player, middle(&collapse.struck), 0.15));
    let broke: Vec<usize> =
        room.events.iter().filter(|event| event.kind == EventKind::Broke).map(|event| event.amount as usize).collect();
    for &piece in &pieces {
        assert!(!room.finds.breakables.list[piece].standing, "{piece} smashed");
        assert!(broke.contains(&piece), "{piece} told");
    }
    assert_eq!(broke.len(), pieces.len() + 1, "it and they, each once");
}

#[test]
fn every_collapse_heap_and_alcove_wall_breaks_laid_after_the_pots_in_the_order_the_bits_name_them() {
    let (mut collapses, mut heaps, mut alcoves, mut kinds) = (0, 0, 0, [0; 4]);
    for (patrol, number, laid) in patrol_dungeons() {
        let ground = DungeonGround::of_room(&laid, &[]).expect("its ground");
        let list = &ground.breakable;
        let rank = |each: &Breaks| match each.kind {
            Kind::Wall if each.behind == laid.hidden => 0,
            Kind::Wood => 1,
            Kind::Clay | Kind::Barrel => 2,
            Kind::Wall => 3,
            Kind::Rubble => 4,
            Kind::Pillar | Kind::Chandelier | Kind::Masonry | Kind::Scaffold => 5,
            Kind::Lever | Kind::Wheel | Kind::Flood => 6,
        };
        assert!(list.windows(2).all(|pair| rank(&pair[0]) <= rank(&pair[1])), "{patrol} {number}: in order");
        let walls: Vec<&Breaks> = list.iter().filter(|each| rank(each) == 3).collect();
        let laid_walls = laid.alcove_walls();
        assert_eq!(walls.len(), laid_walls.len(), "{patrol} {number}: a wall each");
        for (wall, (at, alcove)) in walls.iter().zip(&laid_walls) {
            assert_eq!(
                (wall.at, wall.behind, wall.solid.map(|solid| ground.solids[solid])),
                (*at, Some(*alcove), Some(*at))
            );
        }
        let rubble: Vec<&Breaks> = list.iter().filter(|each| each.kind == Kind::Rubble).collect();
        assert_eq!(rubble.len(), laid.rubble.len(), "{patrol} {number}: a heap each");
        for (heap, &cell) in rubble.iter().zip(&laid.rubble) {
            assert_eq!(heap.at, laid.rubble_box(cell));
            assert_eq!(heap.solid.map(|solid| ground.solids[solid]), Some(heap.at), "a solid");
        }
        let falls: Vec<&Breaks> = list.iter().filter(|each| rank(each) == 5).collect();
        assert_eq!(falls.len(), laid.collapses.len(), "{patrol} {number}: a breakable each");
        for (nth, (each, collapse)) in falls.iter().zip(&laid.collapses).enumerate() {
            assert_eq!(
                (each.kind, each.at, each.of, each.crushed),
                (Kind::falls(collapse.falls), collapse.struck, Some(nth), Some(collapse.crushed))
            );
            let solid = each.solid.map(|solid| ground.solids[solid]);
            match collapse.falls {
                Falls::Chandelier => assert_eq!(solid, None, "a ring hangs clear of every body"),
                _ => assert_eq!(solid, Some(collapse.struck), "a solid while it stands"),
            }
            kinds[collapse.falls as usize] += 1;
        }
        // Each alcove's pots in the corner of its back wall.
        for &alcove in &laid.alcoves {
            let cell = laid.rooms[alcove].cells[0];
            let pots = list
                .iter()
                .filter(|each| matches!(each.kind, Kind::Clay | Kind::Barrel))
                .filter(|each| laid.cell_at(middle(&each.at)) == cell);
            assert!((2..=3).contains(&pots.count()), "{patrol} {number}: an alcove's pots");
        }
        (collapses, heaps, alcoves) = (collapses + falls.len(), heaps + rubble.len(), alcoves + walls.len());
    }
    assert!(collapses > 50 && heaps > 10 && alcoves > 30, "{collapses} collapses, {heaps} heaps, {alcoves} alcoves");
    assert!(kinds.iter().all(|&count| count > 0), "every kind: {kinds:?}");
}

#[test]
fn only_a_wooden_piece_a_pot_and_a_barrel_pay_as_they_break_and_each_kind_keeps_the_pages_number() {
    use Kind::{Barrel, Chandelier, Clay, Masonry, Pillar, Rubble, Scaffold, Wall, Wood};
    let all = [Wall, Wood, Clay, Barrel, Rubble, Pillar, Chandelier, Masonry, Scaffold];
    let paying: Vec<Kind> = all.into_iter().filter(|kind| kind.smashes()).collect();
    assert_eq!(paying, [Wood, Clay, Barrel], "a wall, rubble and what comes down hold nothing");
    assert_eq!(all.map(|kind| kind as u8), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    let falls = [Falls::Pillar, Falls::Chandelier, Falls::Masonry, Falls::Scaffold].map(Kind::falls);
    assert_eq!(falls, [Pillar, Chandelier, Masonry, Scaffold]);
}

/// Whether a line runs clear from the chest of feet at `spot` to just short of a box's nearest face, as a swing's does.
fn clear_to(room: &Room, spot: [f64; 3], at: &[f64; 6]) -> bool {
    let foot = [spot[0].clamp(at[0], at[2]), spot[1].clamp(at[1], at[3])];
    let across = libm::hypot(foot[0] - spot[0], foot[1] - spot[1]);
    let short = (across - 0.05).max(0.0) / across.max(1e-9);
    let end = [spot[0] + (foot[0] - spot[0]) * short, spot[1] + (foot[1] - spot[1]) * short, at[4] + CHEST];
    clear_line(&room.blocks, &room.floor, [spot[0], spot[1], spot[2] + CHEST], end)
}

/// The feet at each open cell's middle on a box's floor within `radius` of it across and 0.3 m or more off it, with
/// whether a line runs clear from there to it.
fn spots_round(room: &Room, laid: &Dungeon, at: &[f64; 6], radius: f64) -> Vec<([f64; 3], bool)> {
    let [x, y, floor] = middle(at);
    let reach = (radius / CELL_M).ceil() as i64 + 1;
    let mut spots = Vec::new();
    for (dx, dy) in (-reach..=reach).flat_map(|dx| (-reach..=reach).map(move |dy| (dx, dy))) {
        let (column, row) = ((x / CELL_M).floor() as i64 + dx, (y / CELL_M).floor() as i64 + dy);
        if column < 0 || row < 0 || column >= laid.columns as i64 || row >= laid.rows as i64 {
            continue;
        }
        let cell = laid.cell_at([(column as f64 + 0.5) * CELL_M, (row as f64 + 0.5) * CELL_M, floor + 0.1]);
        let spot = laid.standing_point(cell);
        let open = matches!(laid.cells[cell], dungeon::Cell::Room(_) | dungeon::Cell::Corridor);
        let across = libm::hypot(spot[0] - spot[0].clamp(at[0], at[2]), spot[1] - spot[1].clamp(at[1], at[3]));
        if open && (spot[2] - floor).abs() < 0.1 && (0.3..radius - 0.2).contains(&across) {
            spots.push((spot, clear_to(room, spot, at)));
        }
    }
    spots
}

/// Stands again every breakable that broke.
fn mend(room: &mut Room) {
    let list = &mut room.finds.breakables.list;
    let down: Vec<usize> = (0..list.len()).filter(|&number| !list[number].standing).collect();
    for &number in &down {
        list[number].standing = true;
    }
    room.set_breakables_down(&down, false);
}

#[test]
fn an_art_reaches_rubble_an_alcoves_wall_or_what_comes_down_only_along_a_clear_line_and_a_pot_as_ever() {
    // An Art as far-reaching as Arc Lash, cast all round feet near what it may break.
    let radius = 7.0;
    let cast = |room: &mut Room, player: PlayerId, spot: [f64; 3], number: usize| {
        room.break_near(player, spot, (radius, crate::spells::SPELL_HEIGHT), None);
        let standing = room.finds.breakables.list[number].standing;
        mend(room);
        standing
    };
    // Each piece behind rock from one spot and in the clear from another, and each pot behind rock.
    let (mut through, mut pots) = (0, 0);
    for (patrol, number, laid) in patrol_dungeons().take(12) {
        let (mut room, player) = room_of(patrol, number);
        let (list, hidden) = (room.finds.breakables.list.clone(), room.finds.breakables.hidden);
        for (nth, each) in list.iter().enumerate() {
            let added = match each.kind {
                Kind::Rubble | Kind::Pillar | Kind::Masonry | Kind::Scaffold => true,
                Kind::Wall => each.behind != hidden,
                _ => false,
            };
            let spots = spots_round(&room, &laid, &each.at, radius);
            let Some(&(behind, _)) = spots.iter().find(|(_, clear)| !clear) else { continue };
            let open = spots.iter().find(|(_, clear)| *clear).map(|&(spot, _)| spot);
            if each.kind.smashes() {
                assert!(!cast(&mut room, player, behind, nth), "{patrol} {number}: a pot breaks as ever");
                pots += 1;
            } else if let Some(open) = open.filter(|_| added) {
                assert!(cast(&mut room, player, behind, nth), "{patrol} {number}: {:?} stands behind rock", each.kind);
                assert!(!cast(&mut room, player, open, nth), "{patrol} {number}: {:?} breaks in the clear", each.kind);
                through += 1;
            }
        }
    }
    assert!(through > 5 && pots > 5, "{through} pieces behind rock, {pots} pots");
}

#[test]
fn no_art_reaches_a_chandelier_not_even_one_cast_from_a_leap_under_its_ring() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let ring = laid.collapses.iter().find(|collapse| collapse.falls == Falls::Chandelier).copied()?;
        Some((room_of(patrol, number), ring))
    });
    let ((mut room, player), ring) = found.expect("a chandelier");
    let number = fallen(&room, &ring);
    let [x, y, floor] = middle(&ring.crushed);
    // A Dawnflare cast on taking off, 0.45 m up, straight under the ring: it flies at the caster's chest.
    room.break_near(player, [x, y, floor + 0.45 + CHEST], (3.0, crate::spells::SPELL_HEIGHT), None);
    assert!(room.finds.breakables.list[number].standing, "out of an Art's reach");
}

#[test]
fn a_crush_takes_a_quarter_of_a_great_foes_health_whatever_statuses_it_or_its_crusher_carry() {
    let found = patrol_dungeons().find_map(|(patrol, number, laid)| {
        let pillar = laid.collapses.iter().find(|collapse| collapse.falls == Falls::Pillar).copied()?;
        let (room, player) = room_of(patrol, number);
        let spot = beside(&room, &pillar.struck, &pillar.crushed)?;
        Some((room, player, pillar, spot))
    });
    let (mut room, player, pillar, (spot, face)) = found.expect("a pillar a player can reach");
    let great = *room.foes.iter().find(|(_, foe)| foe.brain.rank >= ::foes::Rank::Miniboss).expect("the Reeve").0;
    let [fall_x, fall_y] = pillar.fall.expect("the way it falls").unit();
    let [x, y, floor] = middle(&pillar.struck);
    let far = pillar.struck[5] - floor - 0.3;
    stand(&mut room, great, [x + fall_x * far, y + fall_y * far, floor], face);
    room.foes.get_mut(&great).expect("in").shield = None;
    stand(&mut room, player, spot, face);
    // The crusher crits and is Linked; the great foe is Exposed.
    for (who, status) in [(player, Status::Crit), (player, Status::Linked), (great, Status::Expose)] {
        assert!(room.give(who, status, None, Some(player)));
    }
    room.events.clear();
    swing(&mut room, player);
    assert!(!room.finds.breakables.list[fallen(&room, &pillar)].standing, "brought down");
    let reeve = room.fighter(great).expect("in");
    assert!((reeve.health - reeve.health_max * 0.75).abs() < 1e-6, "a quarter, no more: {}", reeve.health);
    let crush = room.events.iter().find(|event| event.how == Some(How::Crush) && event.defender == great);
    assert!(!crush.expect("told").crit, "no crit");
}
