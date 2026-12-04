//! The deeper dungeons' laws over 2000 dungeons: storeys, flights, doorways between blocks, loops, dead ends, great
//! rooms, galleries, vaults and the main way. Each share's bounds were set from what 2000 dungeons measured.

use crate::dungeon_tests::square_of;
use crate::{
    BALUSTRADE_M, BLOCKS, Cell, Dungeon, FLIGHT_CELLS, Kind, PASSAGE_STYLES, SIDES, STOREYS_MOST, STYLES, Side,
    SpaceKind, storey_floor,
};
use std::sync::LazyLock;

const COUNT: usize = 2000;

pub(crate) static DUNGEONS: LazyLock<Vec<Dungeon>> = LazyLock::new(|| {
    (0..COUNT as u32)
        .map(|seed| Dungeon::forge(seed.wrapping_mul(2_654_435_761), STYLES[seed as usize % STYLES.len()]))
        .collect()
});

/// Whether a block is laid as a space (`spaces.rs`).
pub(crate) fn spaced(dungeon: &Dungeon, block: usize) -> bool {
    dungeon.spaces.iter().any(|space| space.block == block)
}

/// Whether a block's storeys are a space's to set: the space's own, or the block a Descent leads down into or a Shaft
/// is climbed from.
fn deepened(dungeon: &Dungeon, block: usize) -> bool {
    dungeon.spaces.iter().any(|space| {
        space.block == block
            || (space.kind == SpaceKind::Descent && space.block + 1 == block)
            || (space.kind == SpaceKind::Shaft && space.block == block + 1)
    })
}

/// A share of the 2000, as a fraction.
fn share(count: usize, of: usize) -> f64 {
    count as f64 / of.max(1) as f64
}

#[test]
fn the_way_ins_block_holds_one_or_two_storeys_any_other_one_to_five_each_about_as_often_and_the_last_the_deepest() {
    let (mut first, mut others) = ([0; STOREYS_MOST + 1], [0; STOREYS_MOST + 1]);
    for dungeon in DUNGEONS.iter() {
        let counts = &dungeon.block_storeys;
        first[counts[0]] += 1;
        for block in (1..counts.len() - 1).filter(|&block| !deepened(dungeon, block)) {
            others[counts[block]] += 1;
        }
        assert_eq!(counts.last(), counts.iter().max(), "the last block as deep as the deepest");
        assert_eq!(dungeon.storeys, counts.iter().copied().max().unwrap());
        assert_eq!(dungeon.cells.len(), dungeon.storeys * dungeon.plane());
    }
    assert!(first[3..].iter().all(|&count| count == 0), "the way in's block is never three deep");
    assert!((0.45..0.55).contains(&share(first[1], COUNT)), "{first:?}");
    let total: usize = others.iter().sum();
    for count in 1..=STOREYS_MOST {
        assert!((0.17..0.23).contains(&share(others[count], total)), "{others:?}");
    }
}

#[test]
fn each_flight_runs_four_cells_in_rock_from_a_landing_above_to_one_below_one_for_each_two_storeys_of_a_block() {
    for dungeon in DUNGEONS.iter() {
        let plane = dungeon.plane();
        let flighted = (0..dungeon.squares.len()).filter(|&block| !spaced(dungeon, block));
        let wanted: usize = flighted.map(|block| dungeon.block_storeys[block] - 1).sum();
        assert_eq!(dungeon.stairs.len(), wanted, "a flight for each two storeys one over the other but in a space");
        for (number, stair) in dungeon.stairs.iter().enumerate() {
            let own = Cell::Stair(u16::try_from(number).unwrap());
            let line = [stair.top].into_iter().chain(stair.cells).chain([stair.bottom]).collect::<Vec<_>>();
            let step = line[1] as isize - line[0] as isize;
            assert!([1, -1, dungeon.columns as isize, -(dungeon.columns as isize)].contains(&step));
            assert!(line.windows(2).all(|pair| pair[1] as isize - pair[0] as isize == step), "a straight line");
            let square = square_of(dungeon, stair.top);
            assert!(line.iter().all(|&cell| square_of(dungeon, cell) == square), "inside its block");
            for storey in 0..dungeon.storeys {
                for &cell in &stair.cells {
                    let want = if storey == stair.upper || storey == stair.upper + 1 { own } else { Cell::Rock };
                    assert_eq!(dungeon.cells[storey * plane + cell], want, "rock over and under a flight");
                }
            }
            assert_eq!(dungeon.cells[stair.upper * plane + stair.top], Cell::Corridor, "its top landing a way");
            assert_eq!(dungeon.cells[(stair.upper + 1) * plane + stair.bottom], Cell::Corridor, "its foot's too");
            let across = if step.unsigned_abs() == 1 { [Side::North, Side::South] } else { [Side::East, Side::West] };
            for storey in [stair.upper, stair.upper + 1] {
                for &cell in &stair.cells {
                    for side in across {
                        assert!(dungeon.rock_beside(storey * plane + cell, side), "walled in rock both sides");
                    }
                }
            }
        }
        assert_eq!(dungeon.stairs.iter().map(|stair| stair.cells.len()).sum::<usize>(), wanted * FLIGHT_CELLS);
    }
}

/// The doorways between blocks: each pair of blocks by their numbers, and the storeys their doorways are on.
fn doorways(dungeon: &Dungeon) -> std::collections::BTreeMap<(usize, usize), Vec<usize>> {
    let mut found = std::collections::BTreeMap::new();
    for cell in (0..dungeon.cells.len()).filter(|&cell| dungeon.cells[cell] != Cell::Rock) {
        for side in [Side::East, Side::South] {
            let Some(next) = dungeon.beside(cell, side) else { continue };
            let (here, there) = (square_of(dungeon, cell), square_of(dungeon, next));
            if here != there && dungeon.cells[next] != Cell::Rock {
                let first = dungeon.squares.iter().position(|&square| square == here).unwrap();
                let second = dungeon.squares.iter().position(|&square| square == there).unwrap();
                found
                    .entry((first.min(second), first.max(second)))
                    .or_insert_with(Vec::new)
                    .push(dungeon.storey_of(cell));
            }
        }
    }
    found
}

#[test]
fn blocks_next_in_the_chain_share_the_way_on_on_their_deepest_storey_and_others_side_by_side_one_time_in_two() {
    let (mut others, mut shared) = (0, 0);
    // A space stands between any two of the six styles' blocks that are not next in the chain, so the passages, which
    // lay none, show the others.
    let passages: Vec<Dungeon> = (0..600_u32)
        .map(|seed| {
            Dungeon::forge_storeys(seed.wrapping_mul(2_654_435_761), PASSAGE_STYLES[seed as usize % 2], BLOCKS, 1)
        })
        .collect();
    for dungeon in DUNGEONS.iter().chain(&passages) {
        let found = doorways(dungeon);
        let squares = &dungeon.squares;
        for first in 0..squares.len() {
            for second in first + 1..squares.len() {
                let beside =
                    squares[first].0.abs_diff(squares[second].0) + squares[first].1.abs_diff(squares[second].1);
                let storeys = found.get(&(first, second));
                let deepest = dungeon.block_storeys[first].min(dungeon.block_storeys[second]) - 1;
                // A space opens at the top, but onto a Shaft's foot and out of a Descent's on the floor.
                let space_door = |block: usize, out: bool| {
                    let space = dungeon.spaces.iter().find(|space| space.block == block)?;
                    let floor = (space.kind == SpaceKind::Descent && out) || (space.kind == SpaceKind::Shaft && !out);
                    Some(if floor { dungeon.block_storeys[block] - 1 } else { 0 })
                };
                if second == first + 1 {
                    let want = space_door(second, false).or(space_door(first, true)).unwrap_or(deepest);
                    assert_eq!(storeys, Some(&vec![want]), "the way on, one doorway on the deepest both hold");
                } else if dungeon.spaces.iter().any(|space| (first..=second).contains(&space.block)) {
                    assert!(storeys.is_none(), "a space opens onto the blocks before and after it alone, unskirted");
                } else if beside == 1 {
                    others += 1;
                    if let Some(storeys) = storeys {
                        shared += 1;
                        assert!(storeys.len() == 1 && storeys[0] <= deepest, "one, on a storey both hold");
                    }
                } else {
                    assert!(storeys.is_none(), "only blocks side by side open onto each other");
                }
            }
        }
    }
    assert!(others > 100 && (0.4..0.6).contains(&share(shared, others)), "{shared} of {others}");
}

#[test]
fn every_dead_end_holds_a_chest_a_vault_a_landmark_the_way_in_or_the_end_and_a_storey_has_one_at_most() {
    let (mut dead, mut rooms) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        // An alcove is its room's own, carved off it.
        rooms += dungeon.rooms.len() - dungeon.alcoves.len();
        for room in (0..dungeon.rooms.len()).filter(|&room| dungeon.dead_end(room) && !dungeon.alcoves.contains(&room))
        {
            dead += 1;
            let holds = room == dungeon.way_in.room
                || room == dungeon.end()
                || dungeon.vaults.contains(&room)
                || dungeon.chest_rooms.contains(&room)
                || dungeon.in_space(room)
                || dungeon.landmarks.iter().any(|placed| placed.room == room);
            assert!(holds, "{} is a dead end holding nothing", dungeon.rooms[room].name);
        }
        for &room in &dungeon.chest_rooms {
            assert!(dungeon.dead_end(room), "a chest room first is a dead end");
            let mates = dungeon.chest_rooms.iter().filter(|&&other| {
                let (one, two) = (&dungeon.rooms[room], &dungeon.rooms[other]);
                one.storey == two.storey && square_of(dungeon, one.cells[0]) == square_of(dungeon, two.cells[0])
            });
            assert_eq!(mates.count(), 1, "one a block storey");
        }
    }
    assert!((0.2..0.32).contains(&share(dead, rooms)), "{dead} of {rooms} rooms are dead ends");
}

/// The loops a dungeon's cells hold, those of its warrens' storeys apart or alone: over a graph whose nodes are rooms
/// and open cells but theirs, a flight's cell one node on both its storeys, its edges past a forest's, one tree a
/// piece.
fn loops(dungeon: &Dungeon, warren: bool) -> usize {
    let in_warren = |cell: usize| {
        let square = square_of(dungeon, cell);
        // A square of the grid no block stands on is rock.
        let block = dungeon.squares.iter().position(|&each| each == square);
        block.is_some_and(|block| dungeon.warrens.contains(&(block, dungeon.storey_of(cell))))
    };
    let node = |cell: usize| match dungeon.cells[cell] {
        _ if in_warren(cell) != warren => None,
        Cell::Rock | Cell::Void => None,
        Cell::Room(number) => Some(usize::from(number)),
        Cell::Corridor => Some(dungeon.rooms.len() + cell),
        Cell::Stair(_) => Some(dungeon.rooms.len() + dungeon.cells.len() + cell % dungeon.plane()),
    };
    let mut joined = std::collections::BTreeSet::new();
    let mut nodes = std::collections::BTreeSet::new();
    for cell in 0..dungeon.cells.len() {
        let Some(here) = node(cell) else { continue };
        nodes.insert(here);
        for next in dungeon.walk_from(cell).filter_map(node).filter(|&there| there != here) {
            joined.insert((here.min(next), here.max(next)));
        }
    }
    let mut head: std::collections::BTreeMap<usize, usize> = nodes.iter().map(|&node| (node, node)).collect();
    fn root(head: &mut std::collections::BTreeMap<usize, usize>, mut node: usize) -> usize {
        while head[&node] != node {
            node = head[&node];
        }
        node
    }
    let mut pieces = nodes.len();
    for &(one, other) in &joined {
        let (one, other) = (root(&mut head, one), root(&mut head, other));
        if one != other {
            head.insert(one, other);
            pieces -= 1;
        }
    }
    (joined.len() + pieces).saturating_sub(nodes.len())
}

#[test]
fn loops_come_now_and_then_as_the_forge_joins_a_storey_and_often_in_a_warren() {
    let (mut found, mut most) = (0, 0);
    let (mut warrens, mut warren_loops) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        let outside = loops(dungeon, false);
        found += outside;
        most = most.max(outside);
        if !dungeon.warrens.is_empty() {
            warrens += dungeon.warrens.len();
            warren_loops += loops(dungeon, true);
        }
    }
    let average = share(found, COUNT);
    assert!((3.0..6.0).contains(&average) && most < 40, "{average} loops a dungeon on average, at most {most}");
    assert!((0.1..0.25).contains(&share(warrens, DUNGEONS.iter().map(laid_storeys).sum())), "{warrens} warrens");
    assert!((6.0..11.0).contains(&share(warren_loops, warrens)), "{warren_loops} loops in {warrens} warrens");
}

/// The block storeys a dungeon lays rooms on: every block's but a space's.
fn laid_storeys(dungeon: &Dungeon) -> usize {
    (0..dungeon.squares.len()).filter(|&block| !spaced(dungeon, block)).map(|block| dungeon.block_storeys[block]).sum()
}

#[test]
fn now_and_then_a_block_storey_is_one_great_room_and_one_under_a_storey_rises_into_a_gallery_where_it_fits() {
    let (mut great, mut storeys, mut under, mut galleries) = (0, 0, 0, 0);
    for dungeon in DUNGEONS.iter() {
        storeys += laid_storeys(dungeon);
        let greats: Vec<usize> = (0..dungeon.rooms.len())
            .filter(|&room| dungeon.rooms[room].width.min(dungeon.rooms[room].depth) >= 9 && !dungeon.in_space(room))
            .collect();
        great += greats.len();
        if greats.iter().any(|&room| dungeon.rooms[room].storey > 0) {
            under += 1;
        }
        let plane = dungeon.plane();
        let in_space = |cell: usize| {
            let square = square_of(dungeon, cell);
            dungeon.spaces.iter().any(|space| dungeon.squares[space.block] == square)
        };
        let voids: Vec<usize> =
            (0..dungeon.cells.len()).filter(|&cell| dungeon.cells[cell] == Cell::Void && !in_space(cell)).collect();
        if voids.is_empty() {
            assert!(dungeon.balustrades.is_empty());
            continue;
        }
        galleries += 1;
        for &cell in &voids {
            let room = dungeon.room_at(cell + plane).expect("open air over a room");
            assert!(greats.contains(&room), "over a great room");
            for side in SIDES {
                let next = dungeon.beside(cell, side).unwrap();
                assert!(matches!(dungeon.cells[next], Cell::Void | Cell::Rock | Cell::Corridor), "rock or gallery");
            }
        }
        let edges = voids
            .iter()
            .flat_map(|&cell| SIDES.into_iter().filter_map(move |side| dungeon.beside(cell, side)))
            .filter(|&next| dungeon.cells[next] == Cell::Corridor)
            .count();
        assert_eq!(dungeon.balustrades.len(), edges, "a balustrade along each edge the gallery meets the air");
        // Up to two galleries, each rail on the floor of a storey that holds open air.
        let floors: Vec<f64> = voids.iter().map(|&cell| storey_floor(dungeon.storey_of(cell))).collect();
        assert!(dungeon.balustrades.iter().all(|rail| floors.contains(&rail[4]) && rail[5] == rail[4] + BALUSTRADE_M));
    }
    assert!((0.02..0.04).contains(&share(great, storeys)), "{great} great rooms in {storeys} block storeys");
    // Beside a space a block goes as deep as it, its flights rock on every storey, so fewer great rooms rise.
    assert!((0.15..0.4).contains(&share(galleries, under)), "{galleries} galleries of {under}");
}

#[test]
fn a_vault_stands_off_the_main_way_one_in_a_short_dungeon_two_in_a_long_one_on_its_deepest_storey_it_can() {
    for dungeon in DUNGEONS.iter() {
        let want = if dungeon.squares.len() > 3 { 2 } else { 1 };
        let on_way = |room: usize| dungeon.rooms[room].cells.iter().any(|cell| dungeon.main_way.contains(cell));
        let off: Vec<usize> = (0..dungeon.rooms.len())
            .filter(|&room| room != dungeon.way_in.room && room != dungeon.end() && !on_way(room))
            .filter(|&room| !dungeon.set_apart(room) && !dungeon.alcoves.contains(&room))
            .collect();
        assert_eq!(dungeon.vaults.len(), want.min(off.len()));
        let deepest = off.iter().map(|&room| dungeon.rooms[room].storey).max();
        // The first stands on the deepest storey it can, but where the hidden vault, which must be walled off, took
        // the last vault's place: then no vault the order chose could be, nor any off-way room deeper than it.
        if let Some(&first) = dungeon.vaults.first()
            && Some(dungeon.rooms[first].storey) != deepest
        {
            assert_eq!((dungeon.vaults.len(), dungeon.hidden), (1, Some(first)), "the deepest storey it can");
            let deeper = off.iter().filter(|&&room| dungeon.rooms[room].storey > dungeon.rooms[first].storey);
            assert!(deeper.copied().all(|room| !dungeon.sealable(room)), "none deeper could be walled off");
        }
        assert!(dungeon.vaults.iter().all(|vault| off.contains(vault)));
    }
}

#[test]
fn the_main_way_runs_from_the_way_in_to_the_end_and_braziers_flank_the_doorways_it_leaves_rooms_by() {
    let (mut leaving, mut flanked) = (0, 0);
    for dungeon in DUNGEONS.iter() {
        let way = &dungeon.main_way;
        assert_eq!(way.first(), Some(&dungeon.way_in.cell));
        assert_eq!(way.last().and_then(|&cell| dungeon.room_at(cell)), Some(dungeon.end()));
        assert!(way.windows(2).all(|pair| dungeon.walk_from(pair[0]).any(|next| next == pair[1])), "a walk");
        let braziers: Vec<usize> = dungeon
            .fixtures
            .iter()
            .filter(|fixture| fixture.kind == Kind::Brazier)
            .map(|fixture| dungeon.cell_at(fixture.at))
            .collect();
        for room in (0..dungeon.rooms.len()).filter(|&room| room != dungeon.end()) {
            let Some((cell, wall)) = dungeon.way_on(room) else { continue };
            leaving += 1;
            let across = if wall.unit()[0] == 0.0 { [Side::West, Side::East] } else { [Side::North, Side::South] };
            let inside = across
                .map(|side| dungeon.beside(cell, side))
                .iter()
                .all(|at| at.is_some_and(|at| braziers.contains(&at)));
            let outside =
                dungeon.beside(cell, wall).is_some_and(|at| braziers.iter().filter(|&&found| found == at).count() == 2);
            if inside || outside {
                flanked += 1;
            }
        }
    }
    assert!((0.6..1.0).contains(&share(flanked, leaving)), "{flanked} of {leaving} ways on flanked");
}

#[test]
fn a_walk_steps_onto_and_off_a_flight_at_its_landings_alone() {
    for dungeon in DUNGEONS.iter() {
        let plane = dungeon.plane();
        for cell in 0..dungeon.cells.len() {
            for next in dungeon.walk_from(cell) {
                let number = match (dungeon.cells[cell], dungeon.cells[next]) {
                    (Cell::Stair(one), Cell::Stair(other)) => {
                        assert_eq!(one, other, "from one flight onto another");
                        continue;
                    }
                    (Cell::Stair(number), _) | (_, Cell::Stair(number)) => usize::from(number),
                    _ => continue,
                };
                let flight = &dungeon.stairs[number];
                let (upper, lower) = (flight.upper * plane, (flight.upper + 1) * plane);
                let ends =
                    [(upper + flight.cells[0], upper + flight.top), (lower + flight.cells[3], lower + flight.bottom)];
                let step =
                    |(end, landing): (usize, usize)| [cell, next] == [end, landing] || [next, cell] == [end, landing];
                assert!(ends.into_iter().any(step), "a step from {cell} to {next} past flight {number}'s landings");
            }
        }
    }
}

#[test]
fn each_torch_burns_alone_even_on_a_landing_two_flights_share() {
    for dungeon in DUNGEONS.iter() {
        for (number, torch) in dungeon.torches.iter().enumerate() {
            assert!(!dungeon.torches[..number].contains(torch), "two torches at {:?}", torch.at);
        }
    }
}

#[test]
fn a_gallery_never_rises_into_a_storey_that_is_a_great_room_or_keeps_a_gallery_already() {
    use crate::descent::{BlockPlan, Great, StoreyPlan};
    let great = Great { x: 3, y: 3, width: 9, depth: 9 };
    let storey = |great: Option<Great>| StoreyPlan { great, ..StoreyPlan::default() };
    let mut plan =
        BlockPlan { storeys: vec![storey(None), storey(Some(great)), storey(Some(great))], flights: Vec::new() };
    let mut lane = crate::lane::Lane::new(7);
    assert!(plan.plan_gallery(1, &mut lane), "the first great room rises into the plain storey over it");
    assert!(!plan.plan_gallery(1, &mut lane), "never a second gallery on that storey");
    assert!(!plan.plan_gallery(2, &mut lane), "never into the great room over the second");
    assert!(plan.storeys[1].gallery.is_none(), "the great room keeps its floor");
}

#[test]
fn a_mission_s_way_runs_one_way_through_its_blocks_deeper_its_last_in_the_look_below() {
    let (caverns, mines) = (crate::style_of("caverns").unwrap(), crate::style_of("mines").unwrap());
    for seed in 0..40 {
        let dungeon = Dungeon::forge_linear(seed, caverns, mines, &[1, 2, 2, 2, 2]);
        assert_eq!((dungeon.squares.len(), dungeon.block_storeys.as_slice()), (5, &[1, 2, 2, 2, 2][..]));
        assert_eq!(dungeon.storeys, 2);
        assert_eq!(dungeon.looks.iter().map(|look| look.key).collect::<Vec<_>>(), ["caverns", "mines"]);
        assert_eq!(dungeon.block_looks, [0, 0, 0, 0, 1], "the last block alone in the mines' look");
        let joined: Vec<(usize, usize)> = doorways(&dungeon).into_keys().collect();
        assert_eq!(joined, [(0, 1), (1, 2), (2, 3), (3, 4)], "seed {seed}: each block joined to the next alone");
        let end = &dungeon.rooms[dungeon.end()];
        assert_eq!((end.look, end.storey), (1, 1), "the end in the last block, on the deeper storey");
    }
}

#[test]
fn a_mission_s_end_is_the_tithe_s_dig_its_pit_on_whole_cells_of_it_one_solid_nothing_stands_on() {
    let (caverns, mines) = (crate::style_of("caverns").unwrap(), crate::style_of("mines").unwrap());
    for seed in 0..40 {
        let dungeon = Dungeon::forge_linear(seed, caverns, mines, &[1, 2, 2, 2, 2]);
        let end = dungeon.end();
        assert_eq!(dungeon.rooms[end].name, "the Tithe's Dig", "seed {seed}");
        let pit = dungeon.pit.as_ref().unwrap_or_else(|| panic!("seed {seed}: a pit"));
        assert_eq!(pit.room, end);
        assert!(pit.cells.iter().all(|&cell| dungeon.room_at(cell) == Some(end)), "seed {seed}: on the end's cells");
        let [west, north, east, south] = pit.span;
        let inside = |x: f64, y: f64| x > west && x < east && y > north && y < south;
        assert!(pit.cells.iter().all(|&cell| {
            let [x, y] = dungeon.centre(cell);
            inside(x, y)
        }));
        assert!(dungeon.boxes().iter().any(|solid| solid[..4] == pit.span[..] && solid[5] > pit.floor));
        let off = |x: f64, y: f64, z: f64| dungeon.storey_under(z) != dungeon.rooms[end].storey || !inside(x, y);
        assert!(dungeon.props.iter().all(|prop| off(prop.at[0], prop.at[1], prop.at[2])), "seed {seed}: a prop on it");
        assert!(dungeon.fixtures.iter().all(|each| off(each.at[0], each.at[1], each.at[2])), "seed {seed}");
        assert!(dungeon.pillars.iter().all(|&[x, y, top]| off(x, y, top)), "seed {seed}: a pillar in it");
        assert!(!pit.cells.contains(&dungeon.portal.cell), "seed {seed}: clear of the portal");
    }
    let plain = Dungeon::forge(3, caverns);
    assert!(plain.pit.is_none(), "only a mission's way digs one");
}

#[test]
fn no_room_on_a_mission_s_way_names_the_ore_and_a_plain_dungeon_keeps_its_bank_s_names() {
    let (caverns, mines) = (crate::style_of("caverns").unwrap(), crate::style_of("mines").unwrap());
    for seed in 0..40 {
        let dungeon = Dungeon::forge_linear(seed, caverns, mines, &[1, 2, 2, 2, 2]);
        for room in &dungeon.rooms {
            let told = room.name.to_lowercase();
            let ore = told.split_whitespace().any(|word| word == "ore" || word.contains("lode"));
            assert!(!ore, "seed {seed}: {}", room.name);
        }
    }
    let told = (0..40).flat_map(|seed| Dungeon::forge(seed, mines).rooms).any(|room| room.name.contains("Ore Store"));
    assert!(told, "the mines' own store keeps its name off a mission");
}
