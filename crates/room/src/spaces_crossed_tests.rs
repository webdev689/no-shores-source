//! That a body crosses every great space as a player would, by the room's own movement rules: from its way in's
//! landing onto its first ledge, ledge to ledge (a running jump at the edge over a gap, a walk off the edge down onto a
//! lower one, a press into the face of a higher one), and from its last onto its way out's landing; that a body falling
//! past a ledge catches its lip and hangs; that a long fall in one kills; that a Chasm's piers wall a falling body;
//! that a fallen colossus bears one dropped on it; that a Crossing is crossed only once open, each lever and wheel
//! reached on the way; and that a Chasm's platform's gap is leapt by no body and ridden across on it.

use crate::dungeon_ground::platforms::dungeon_platforms_tests::rider;
use crate::dungeon_ground::platforms::platform_blocks;
use crate::{Floor, Room};
use dungeon::{BLOCK_M, CELL_M, Dungeon, PLATFORM_WAIT_S, Platform, Space, SpaceKind, storey_floor};
use movement::blocks::ground_at;
use movement::{Block, Body, Controls, Mode, PlatformCourse, TICK_SECONDS, TUNING, platform_ride, step_body};

/// The dungeons the crossing is run in: a seed's in each style, and every Elite Dungeon's.
fn dungeons() -> Vec<(String, Dungeon)> {
    let styles = dungeon::STYLES;
    let laid =
        (0..500_u32).map(|seed| (format!("seed {seed}"), Dungeon::forge(seed, styles[seed as usize % styles.len()])));
    let elites = gear::activities::elite_dungeons()
        .map(|elite| (elite.id.to_owned(), crate::encounters::encounters_tests::laid_dungeon(elite.id)));
    laid.chain(elites).collect()
}

/// A box (min x, min y, max x, max y, bottom, top) as a block.
fn block(&[min_x, min_y, max_x, max_y, bottom, top]: &[f64; 6]) -> Block {
    Block { min_x, min_y, max_x, max_y, top, bottom }
}

/// A landing's cell as a footing, level with its floor.
fn landing(laid: &Dungeon, cell: usize) -> Block {
    let ([x, y], floor, half) = (laid.centre(cell), laid.floor_of(cell), CELL_M / 2.0);
    Block { min_x: x - half, min_y: y - half, max_x: x + half, max_y: y + half, top: floor, bottom: floor - 1.0 }
}

/// A footing's middle.
fn middle(footing: &Block) -> [f64; 2] {
    [(footing.min_x + footing.max_x) / 2.0, (footing.min_y + footing.max_y) / 2.0]
}

/// The gap between two footings on the plane, edge to edge, 0 where they meet.
fn gap(one: &Block, two: &Block) -> f64 {
    let across = (two.min_x - one.max_x).max(one.min_x - two.max_x).max(0.0);
    let down = (two.min_y - one.max_y).max(one.min_y - two.max_y).max(0.0);
    (across * across + down * down).sqrt()
}

/// The floor of a space's block before its lowest ledge: out from a wall the ledge stands against, into the open, where
/// no other ledge hangs within a body's height of the floor, so a body comes at its face square.
fn before(laid: &Dungeon, space: &Space, ledge: &Block) -> Block {
    let (column, row) = laid.squares[space.block];
    let (west, north) = (column as f64 * BLOCK_M + CELL_M, row as f64 * BLOCK_M + CELL_M);
    let (east, south) = (west + BLOCK_M - 2.0 * CELL_M, north + BLOCK_M - 2.0 * CELL_M);
    let touches = |one: f64, two: f64| f64::from(u8::from((one - two).abs() < 1e-6));
    let outs = [
        [touches(ledge.min_x, west) - touches(ledge.max_x, east), 0.0],
        [0.0, touches(ledge.min_y, north) - touches(ledge.max_y, south)],
    ];
    let ([x, y], half) = (middle(ledge), 0.8);
    let floor = storey_floor(laid.block_storeys[space.block] - 1);
    // Its middle stands this far out from the face.
    let out = half + 0.7;
    let spot = |[out_x, out_y]: [f64; 2]| {
        let face = |low: f64, high: f64, toward: f64| if toward > 0.0 { high } else { low };
        let x = if out_x == 0.0 { x } else { face(ledge.min_x, ledge.max_x, out_x) + out_x * out };
        let y = if out_y == 0.0 { y } else { face(ledge.min_y, ledge.max_y, out_y) + out_y * out };
        Block { min_x: x - half, min_y: y - half, max_x: x + half, max_y: y + half, top: floor, bottom: floor - 1.0 }
    };
    let clear = |spot: &Block| {
        let low = |other: &&[f64; 6]| other[4] < floor + TUNING.height + 0.2;
        space.ledges.iter().filter(low).all(|other| gap(&block(other), spot) > TUNING.radius)
    };
    let open = outs.into_iter().filter(|out| out != &[0.0, 0.0]).map(spot).find(clear);
    open.unwrap_or_else(|| panic!("a clear floor before the lowest ledge {ledge:?} of {:?}", space.ledges))
}

/// The floor's cell just inside a landing on the floor, as a footing.
fn inside(laid: &Dungeon, space: &Space, cell: usize) -> Block {
    let beside = dungeon::SIDES.into_iter().filter_map(|side| laid.beside(cell, side));
    let inner = beside.into_iter().find(|&next| laid.room_at(next) == Some(space.floor)).expect("the floor inside");
    landing(laid, inner)
}

/// The middle of a space's floor, as a footing: the spot nearest it clear of every solid on the floor (its lights').
fn floor_middle(laid: &Dungeon, space: &Space) -> Block {
    let (column, row) = laid.squares[space.block];
    let [x, y] = [(column as f64 + 0.5) * BLOCK_M, (row as f64 + 0.5) * BLOCK_M];
    let (floor, half) = (storey_floor(laid.block_storeys[space.block] - 1), 0.8);
    let spot = |[x, y]: [f64; 2]| Block {
        min_x: x - half,
        min_y: y - half,
        max_x: x + half,
        max_y: y + half,
        top: floor,
        bottom: floor - 1.0,
    };
    let boxes = laid.boxes();
    let clear = |spot: &Block| boxes.iter().all(|solid| solid[5] < floor || gap(&block(solid), spot) > 1.0);
    let rings = (0..8).flat_map(|ring| (0..8).map(move |nth| (f64::from(ring), f64::from(nth))));
    let tried = rings.map(|(ring, nth)| {
        let turn = core::f64::consts::TAU * nth / 8.0;
        [x + ring * CELL_M / 2.0 * libm::cos(turn), y + ring * CELL_M / 2.0 * libm::sin(turn)]
    });
    tried.map(spot).find(clear).expect("a clear floor near its middle")
}

/// The blocks a body climbs in a dungeon with every Crossing open: its ledges, and each one's sections or floats.
fn opened_blocks(laid: &Dungeon) -> Vec<Block> {
    let crossings = laid.spaces.iter().filter_map(|space| space.crossing.as_ref());
    let opens = crossings.flat_map(|crossing| crossing.opens.iter().map(block));
    crate::climbed_blocks(laid).into_iter().chain(opens).collect()
}

/// The footings a body takes across a space in turn: its way in's landing, its ledges (a Crossing's open, its
/// sections or floats among them), and its way out's landing;
/// where the way in or out is on the floor, the floor's cell inside it, its middle, out from the walls the ledges
/// stand along, and the floor before the lowest ledge.
fn footings(laid: &Dungeon, space: &Space) -> Vec<Block> {
    let ledges: Vec<Block> = space.crossing_walk().iter().map(block).collect();
    let mut taken = vec![landing(laid, space.entry)];
    let middle = floor_middle(laid, space);
    if space.kind == SpaceKind::Shaft {
        taken.extend([inside(laid, space, space.entry), middle, before(laid, space, &ledges[0])]);
    }
    taken.extend(ledges.iter().copied());
    if space.kind == SpaceKind::Descent {
        taken.extend([before(laid, space, &ledges[ledges.len() - 1]), middle, inside(laid, space, space.exit)]);
    }
    taken.push(landing(laid, space.exit));
    taken
}

/// The ticks a body walks aside round what stops it dead.
const ROUND_TICKS: u32 = 30;

/// A body standing on `from`, away from `to`, heading for it: jumping at the edge over a gap (running at it if
/// `runs`, else walking, as a short hop down wants), walking off the edge onto a lower one it meets, pressing into the
/// face of a higher one it meets. Whether it ever stands on `to`, never once falling below the lower of the two.
fn crossed(blocks: &[Block], floor: &Floor, from: &Block, to: &Block, runs: bool) -> bool {
    let ([x, y], [to_x, to_y]) = (middle(from), middle(to));
    let aim = |x: f64, y: f64| libm::atan2(to_x - x, -(to_y - y));
    let mut yaw = aim(x, y);
    let mut round: u32 = 0;
    // A leap is over open air: the ground in the gap between their near edges lies well under both.
    let gap_middle = |low: f64, high: f64, other_low: f64, other_high: f64| {
        f64::midpoint(low.max(other_low).min(high.min(other_high)), high.min(other_high).max(low.max(other_low)))
    };
    let (gap_x, gap_y) = (
        gap_middle(from.min_x, from.max_x, to.min_x, to.max_x),
        gap_middle(from.min_y, from.max_y, to.min_y, to.max_y),
    );
    let between = ground_at(blocks, floor, gap_x, gap_y, from.top + TUNING.step);
    let leap = gap(from, to) > 1e-6 && between < from.top.min(to.top) - 1.0;
    // A leap is run at from the far side; anything else from the middle.
    let (half_x, half_y) = ((from.max_x - from.min_x) / 2.0, (from.max_y - from.min_y) / 2.0);
    let back = if leap { 0.7 } else { 0.0 };
    let (x, y) = (x - half_x * back * libm::sin(yaw), y + half_y * back * libm::cos(yaw));
    let mut body = Body { z: from.top, ..movement::standing(x, y) };
    let lowest = from.top.min(to.top);
    // Run at a leap and along the level; walk off a drop or up to a face, as a run would carry the body past.
    let level = (to.top - from.top).abs() < 1e-6;
    for _ in 0..(8.0 / TICK_SECONDS) as usize {
        let on = (to.min_x..=to.max_x).contains(&body.x) && (to.min_y..=to.max_y).contains(&body.y);
        if body.mode == Mode::Ground && (body.z - to.top).abs() < 1e-6 && on {
            return true;
        }
        if body.z < lowest - 0.5 {
            return false;
        }
        // Aimed afresh on the ground, as a player steers, and stepping round what stops it dead on a level walk;
        // held through the air.
        if body.mode == Mode::Ground {
            yaw = aim(body.x, body.y) + if round > 0 { core::f64::consts::FRAC_PI_2 } else { 0.0 };
            round = round.saturating_sub(1);
        }
        let ahead = ground_at(blocks, floor, body.x + libm::sin(yaw) * 0.45, body.y - libm::cos(yaw) * 0.45, body.z);
        let edge = leap && body.mode == Mode::Ground && ahead < body.z - 0.05;
        // At the face of a higher footing in reach, a jump mantles it; a taller one is climbed by pressing into it.
        let rise = to.top - body.z;
        let at_face = gap(&Block { min_x: body.x, min_y: body.y, max_x: body.x, max_y: body.y, ..*to }, to) < 0.5;
        let mantle = !leap && at_face && rise > TUNING.step && rise <= TUNING.reach;
        let walk = libm::hypot(body.x - to_x, body.y - to_y) > 0.3;
        let jump = edge || mantle;
        let controls = Controls {
            forward: f64::from(u8::from(walk)),
            yaw,
            run: (leap && runs) || level,
            jump,
            ..Controls::default()
        };
        let was = body;
        body = step_body(&body, &controls, blocks, floor, TICK_SECONDS);
        let stopped = libm::hypot(body.x - was.x, body.y - was.y) < 1e-3 && body.mode == Mode::Ground;
        if level && walk && stopped && round == 0 {
            round = ROUND_TICKS;
        }
    }
    false
}

/// A body standing on the middle of `from` as `platform` waits at it from the room's first tick, riding it across as
/// a player would (`rider`). Whether it stands on `to` before the platform leaves it, never once falling.
fn rode(blocks: &[Block], floor: &Floor, platform: &Platform, from: &Block, to: &Block) -> bool {
    let [x, y] = middle(from);
    let mut body = Body { z: from.top, ..movement::standing(x, y) };
    for tick in 1..((2.0 * PLATFORM_WAIT_S + platform.glide_s()) / TICK_SECONDS) as u64 {
        let on = (to.min_x..=to.max_x).contains(&body.x) && (to.min_y..=to.max_y).contains(&body.y);
        if body.mode == Mode::Ground && (body.z - to.top).abs() < 1e-6 && on {
            return true;
        }
        if body.z < from.top.min(to.top) - 0.5 {
            return false;
        }
        let [was, now] = [tick - 1, tick].map(|at| platform_blocks(&[*platform], at)[0]);
        let course = PlatformCourse::new(blocks, core::slice::from_ref(&now));
        let carried = platform_ride(&body, &was, &now, &course, floor);
        body = step_body(&carried, &rider(&body, platform, tick, to), &course, floor, TICK_SECONDS);
    }
    false
}

#[test]
fn a_body_crosses_every_great_space_from_landing_to_landing_ledge_by_ledge() {
    let (mut spaces, mut steps, mut crossings, mut ridden) = (0, 0, 0, 0);
    for (place, laid) in dungeons() {
        let (blocks, floor) = (opened_blocks(&laid), Floor::of_dungeon(&laid).expect("its ground"));
        for space in &laid.spaces {
            spaces += 1;
            crossings += usize::from(space.kind == SpaceKind::Crossing);
            let taken = footings(&laid, space);
            for (nth, pair) in taken.windows(2).enumerate() {
                steps += 1;
                // A Chasm's platform's gap, past the way in's landing: leapt by no body, ridden across on it.
                if let Some(platform) = space.platform.filter(|platform| nth == platform.after + 1) {
                    let leapt =
                        [true, false].into_iter().any(|runs| crossed(&blocks, &floor, &pair[0], &pair[1], runs));
                    assert!(!leapt, "{place}: no leap over its platform's gap");
                    assert!(rode(&blocks, &floor, &platform, &pair[0], &pair[1]), "{place}: ridden across");
                    ridden += 1;
                    continue;
                }
                assert!(
                    [true, false].into_iter().any(|runs| crossed(&blocks, &floor, &pair[0], &pair[1], runs)),
                    "{place}: {:?} step {nth} of {}",
                    space.kind,
                    taken.len() - 1
                );
            }
        }
    }
    let chasms = (spaces, steps, crossings, ridden);
    assert!(
        spaces > 600 && steps > 6000 && crossings > 100 && ridden > 100,
        "{chasms:?} spaces, steps, crossings, rides"
    );
}

#[test]
fn a_shut_crossing_is_crossed_by_no_leap_and_each_lever_and_wheel_is_reached_as_the_sections_before_it_lie_lowered() {
    let (mut shut, mut reached) = (0, 0);
    for (place, laid) in dungeons() {
        let (closed, floor) = (crate::climbed_blocks(&laid), Floor::of_dungeon(&laid).expect("its ground"));
        for space in &laid.spaces {
            let Some(crossing) = &space.crossing else { continue };
            // Each gap a section spans, or a flood's whole way, from porch to porch.
            let spans = if crossing.platforms.is_empty() { vec![0] } else { crossing.platforms.clone() };
            for nth in spans {
                shut += 1;
                let (from, to) = (block(&space.ledges[nth]), block(&space.ledges[nth + 1]));
                let leapt = [true, false].into_iter().any(|runs| crossed(&closed, &floor, &from, &to, runs));
                assert!(!leapt, "{place}: no leap over a shut {:?}", crossing.kind);
            }
            // The n-th lever stands on the n-th section's platform, crossed to over the sections before it lowered.
            let (walk, platforms) = (space.crossing_walk(), &crossing.platforms);
            for (nth, lever) in crossing.levers.iter().enumerate() {
                let mut blocks = closed.clone();
                blocks.extend(crossing.opens[..nth].iter().map(block));
                let mut taken = vec![landing(&laid, space.entry)];
                taken.extend(walk[..=platforms.get(nth).map_or(0, |platform| platform + nth)].iter().map(block));
                let ([x, y], half) = ([(lever[0] + lever[2]) / 2.0, (lever[1] + lever[3]) / 2.0], 0.3);
                let (top, bottom) = (lever[4], lever[4] - 1.0);
                taken.push(Block { min_x: x - half, min_y: y - half, max_x: x + half, max_y: y + half, top, bottom });
                for pair in taken.windows(2) {
                    let walked =
                        [true, false].into_iter().any(|runs| crossed(&blocks, &floor, &pair[0], &pair[1], runs));
                    assert!(walked, "{place}: {:?}'s lever {nth} reached", crossing.kind);
                }
                reached += 1;
            }
        }
    }
    assert!(shut > 300 && reached > 300, "{shut} shut, {reached} levers and wheels reached");
}

#[test]
fn a_player_who_falls_into_a_great_space_dies_of_the_fall_on_its_floor_or_a_piers_foot() {
    let (seed, laid) = (0..200_u32)
        .map(|seed| (seed, Dungeon::forge(seed, dungeon::STYLES[seed as usize % dungeon::STYLES.len()])))
        .find(|(_, laid)| laid.spaces.iter().any(|space| space.kind == SpaceKind::Chasm))
        .expect("a Chasm");
    let space = laid.spaces.iter().find(|space| space.kind == SpaceKind::Chasm).expect("a Chasm");
    let pier = space.sights.piers.first().expect("a pier").shaft;
    // Into the open air over the floor's middle, and pressed to a pier's side, where its foot breaks the fall.
    let beside = [pier[2] + TUNING.radius + 0.01, (pier[1] + pier[3]) / 2.0];
    for into in [laid.centre(laid.rooms[space.floor].cells[laid.rooms[space.floor].cells.len() / 2]), beside] {
        let mut room =
            Room::laid_dungeon(&format!("chasm {seed}"), &laid, Some((5, 9)), (1, foes::Rank::Miniboss), None)
                .expect("a dungeon");
        let player = room.join().expect("in");
        // Standing on its porch, then stepped off its side into the open air.
        let porch = block(&space.ledges[0]);
        let found = room.players.get_mut(&player).expect("in");
        let body = &mut found.fighter.body;
        let [x, y] = middle(&porch);
        (body.x, body.y, body.z) = (x, y, porch.top);
        room.tick();
        let found = room.players.get_mut(&player).expect("in");
        (found.fighter.body.x, found.fighter.body.y, found.fighter.body.mode) = (into[0], into[1], Mode::Air);
        for _ in 0..(4.0 / TICK_SECONDS) as usize {
            room.tick();
        }
        let standing = room.players[&player].standing;
        assert!(matches!(standing, reach::Standing::Dead { fell: true, .. }), "dead of the fall at {into:?}");
    }
}

/// How far a point lies from a box's rectangle, 0 inside.
fn from_box(x: f64, y: f64, solid: &[f64; 6]) -> f64 {
    let across = (solid[0] - x).max(x - solid[2]).max(0.0);
    let down = (solid[1] - y).max(y - solid[3]).max(0.0);
    (across * across + down * down).sqrt()
}

#[test]
fn a_pier_walls_a_body_falling_at_it_from_every_side_all_the_way_down_to_its_foot_or_the_floor() {
    let (mut falls, mut pressed) = (0, 0);
    for (place, laid) in dungeons().into_iter().take(150) {
        let (blocks, floor) = (crate::climbed_blocks(&laid), Floor::of_dungeon(&laid).expect("its ground"));
        for space in laid.spaces.iter().filter(|space| space.kind == SpaceKind::Chasm) {
            let bottom = storey_floor(laid.block_storeys[space.block] - 1);
            for pier in space.sights.piers.iter().take(2) {
                let ([x, y], half) = (middle(&block(&pier.shaft)), (pier.shaft[2] - pier.shaft[0]) / 2.0);
                for side in dungeon::SIDES {
                    // Under its stone, a little way out from the shaft, flung at it.
                    let ([out_x, out_y], off) = (side.unit(), half + TUNING.radius + 0.6);
                    let mut body = Body {
                        z: pier.shaft[5] - TUNING.height - 0.2,
                        vx: -out_x * TUNING.run,
                        vy: -out_y * TUNING.run,
                        mode: Mode::Air,
                        ..movement::standing(x + out_x * off, y + out_y * off)
                    };
                    let yaw = libm::atan2(-out_x, out_y);
                    let controls = Controls { forward: 1.0, yaw, run: true, ..Controls::default() };
                    let mut nearest = f64::MAX;
                    for _ in 0..(6.0 / TICK_SECONDS) as usize {
                        body = step_body(&body, &controls, &blocks, &floor, TICK_SECONDS);
                        nearest = nearest.min(from_box(body.x, body.y, &pier.shaft));
                        for solid in [&pier.shaft, &pier.foot] {
                            let apart = from_box(body.x, body.y, solid);
                            assert!(body.z >= solid[5] || apart >= TUNING.radius - 1e-6, "{place}: in a pier, {apart}");
                        }
                    }
                    let landed = [bottom, pier.foot[5]].into_iter().any(|top| (body.z - top).abs() < 1e-6);
                    assert!(body.mode == Mode::Ground && landed, "{place}: down at {} {:?}", body.z, body.mode);
                    falls += 1;
                    // Stopped within one tick's run of its face.
                    pressed += usize::from(nearest < TUNING.radius + TUNING.run * TICK_SECONDS);
                }
            }
        }
    }
    assert!(falls > 300 && pressed == falls, "{pressed} of {falls} falls pressed to their pier");
}

#[test]
fn a_body_dropped_onto_a_fallen_colossus_stands_on_it_and_walks_off_it_onto_the_floor() {
    let mut dropped = 0;
    for (place, laid) in dungeons().into_iter().take(150) {
        let (blocks, floor) = (crate::climbed_blocks(&laid), Floor::of_dungeon(&laid).expect("its ground"));
        for space in laid.spaces.iter().filter(|space| space.kind == SpaceKind::Descent) {
            let bottom = storey_floor(laid.block_storeys[space.block] - 1);
            let colossus = space.sights.colossus.as_ref().expect("a Descent's");
            let body_part = colossus.parts.iter().find(|part| part.kind == dungeon::PartKind::Body).expect("its body");
            let [x, y] = middle(&block(&body_part.solid));
            let mut body = Body { z: body_part.solid[5] + 2.0, mode: Mode::Air, ..movement::standing(x, y) };
            for _ in 0..(2.0 / TICK_SECONDS) as usize {
                body = step_body(&body, &Controls::default(), &blocks, &floor, TICK_SECONDS);
            }
            assert!(body.mode == Mode::Ground && (body.z - body_part.solid[5]).abs() < 1e-6, "{place}: on its top");
            // Walked off its long side, it drops to the floor.
            let [aside_x, aside_y] = body_part.up.expect("fallen").clockwise().unit();
            let controls = Controls { forward: 1.0, yaw: libm::atan2(aside_x, -aside_y), ..Controls::default() };
            let down = (0..(4.0 / TICK_SECONDS) as usize).any(|_| {
                body = step_body(&body, &controls, &blocks, &floor, TICK_SECONDS);
                body.mode == Mode::Ground && (body.z - bottom).abs() < 1e-6
            });
            assert!(down, "{place}: on the floor, not at {}", body.z);
            dropped += 1;
        }
    }
    assert!(dropped > 40, "{dropped}");
}

#[test]
fn a_body_falling_past_a_great_space_ledge_and_pressing_into_its_open_face_catches_the_lip() {
    let (mut caught, mut tried) = (0, 0);
    for (place, laid) in dungeons().into_iter().step_by(4) {
        let (blocks, floor) = (crate::climbed_blocks(&laid), Floor::of_dungeon(&laid).expect("its ground"));
        for space in &laid.spaces {
            let (column, row) = laid.squares[space.block];
            let centre = [(column as f64 + 0.5) * BLOCK_M, (row as f64 + 0.5) * BLOCK_M];
            for (nth, ledge) in space.ledges.iter().map(block).enumerate() {
                // Out from its face toward the space's middle, where a body comes at it from the open air.
                let [x, y] = middle(&ledge);
                let (east, south) = (centre[0] - x, centre[1] - y);
                let out = if east.abs() >= south.abs() { [east.signum(), 0.0] } else { [0.0, south.signum()] };
                let off = TUNING.radius + 0.05;
                let face = |low: f64, high: f64, mid: f64, toward: f64| match toward {
                    t if t > 0.0 => high + off,
                    t if t < 0.0 => low - off,
                    _ => mid,
                };
                let at = [face(ledge.min_x, ledge.max_x, x, out[0]), face(ledge.min_y, ledge.max_y, y, out[1])];
                // Its feet falling past the lip's hang window: over a vault under it, within a reach in the air.
                let z = ledge.top - f64::midpoint(TUNING.vault, TUNING.reach + TUNING.reach_in_air);
                // Only where open air stands round the body (out from the face and to either side) and well under it,
                // as over the drop beside a ledge.
                let [side_x, side_y] = [out[1] * off, out[0] * off];
                let round = [[0.0, 0.0], [out[0] * off, out[1] * off], [side_x, side_y], [-side_x, -side_y]];
                let open = round.iter().all(|[dx, dy]| {
                    ground_at(&blocks, &floor, at[0] + dx, at[1] + dy, z + TUNING.height) < z - TUNING.step - 0.5
                });
                // Nor any other ledge in the room the body falls through to its lip.
                let body_box = Block {
                    min_x: at[0] - off,
                    min_y: at[1] - off,
                    max_x: at[0] + off,
                    max_y: at[1] + off,
                    bottom: z - 1.0,
                    top: z + TUNING.height,
                };
                let others = space.ledges.iter().map(block).enumerate().filter(|&(other, _)| other != nth);
                let crowded = others.into_iter().any(|(_, other)| {
                    gap(&other, &body_box) < 1e-6 && other.bottom < body_box.top && other.top > body_box.bottom
                });
                if !open || crowded {
                    continue;
                }
                tried += 1;
                let yaw = libm::atan2(-out[0], out[1]);
                let mut body = Body { z, vz: -4.0, mode: Mode::Air, facing: yaw, ..movement::standing(at[0], at[1]) };
                let pressing = Controls { forward: 1.0, yaw, ..Controls::default() };
                for _ in 0..10 {
                    body = step_body(&body, &pressing, &blocks, &floor, TICK_SECONDS);
                    if body.mode != Mode::Air {
                        break;
                    }
                }
                let held = body.mode == Mode::Hang;
                assert!(
                    held && (body.lip - ledge.top).abs() < 1e-6,
                    "{place}: {:?} {ledge:?} gave {body:?}",
                    space.kind
                );
                caught += 1;
            }
        }
    }
    assert!(tried > 1500 && caught == tried, "{caught} of {tried} lips caught");
}
