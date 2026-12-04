//! The dressing as the room holds it: a mural, a statue and a relic stop a body, a vault keeps its chest's place and a
//! dressed room its band's posts with nothing stood on the dressing, and each arena's great braziers keep clear of its
//! seal's pieces.

use crate::dungeon_ground::DungeonGround;
use crate::encounter_plan::{SPOT_CLEAR_M, plan_encounters};
use crate::finds::{CHEST_HALF_DEEP_M, against_walls};
use dungeon::{CELL_M, Dungeon, Kind, MURAL_PROUD_M, STYLES, posts_for};
use movement::{Body, Controls, Mode, TICK_SECONDS, TUNING, standing, step_body};

/// A dungeon as deep as the Forge lays them, and its ground.
fn forged(seed: u32) -> (Dungeon, DungeonGround) {
    let style = STYLES[seed as usize % STYLES.len()];
    let dungeon = Dungeon::forge_storeys(seed, style, dungeon::BLOCKS, dungeon::STOREYS_MOST);
    let ground = DungeonGround::of(&dungeon).unwrap();
    (dungeon, ground)
}

/// A body stepped `ticks` ticks running toward `to` from its feet at `from`, on the ground alone.
fn run(ground: &DungeonGround, from: [f64; 3], to: [f64; 2], ticks: u32) -> Body {
    let yaw = combat::sight::bearing([from[0], from[1]], to);
    let controls = Controls { forward: 1.0, yaw, run: true, ..Controls::default() };
    let start = Body { z: from[2], ..standing(from[0], from[1]) };
    (0..ticks).fold(start, |body, _| step_body(&body, &controls, &[], ground, TICK_SECONDS))
}

/// How far a body stands from a solid across the floor.
fn apart(body: &Body, [min_x, min_y, max_x, max_y, _]: [f64; 5]) -> f64 {
    let [near_x, near_y] = [body.x.clamp(min_x, max_x), body.y.clamp(min_y, max_y)];
    ((body.x - near_x) * (body.x - near_x) + (body.y - near_y) * (body.y - near_y)).sqrt()
}

#[test]
fn a_body_run_at_a_mural_stops_its_half_width_off_its_face_on_the_floor() {
    let tick = TUNING.run * TICK_SECONDS;
    let mut run_at = 0;
    for seed in 0..40 {
        let (dungeon, ground) = forged(seed);
        for mural in &dungeon.murals {
            for cell in mural.cells.into_iter().filter(|&cell| !dungeon.holds_solid(cell)) {
                let [x, y] = dungeon.centre(cell);
                let [wall_x, wall_y] = mural.wall.unit();
                let floor = dungeon.floor_of(cell);
                let body = run(&ground, [x, y, floor], [x + wall_x * CELL_M, y + wall_y * CELL_M], 90);
                let into = (body.x - x) * wall_x + (body.y - y) * wall_y;
                let face = CELL_M / 2.0 - MURAL_PROUD_M - TUNING.radius;
                assert!(into <= face + 1e-9 && into > face - tick, "seed {seed}: {into} m toward its wall");
                assert!((body.z - floor).abs() < 1e-9 && body.mode == Mode::Ground, "seed {seed}: on the floor");
                run_at += 1;
            }
        }
    }
    assert!(run_at > 20, "{run_at} runs at a mural");
}

#[test]
fn a_body_run_at_a_statue_or_a_relic_from_its_room_stops_its_half_width_off_it() {
    let tick = TUNING.run * TICK_SECONDS;
    let (mut runs, mut met) = (0, 0);
    for seed in 0..60 {
        let (dungeon, ground) = forged(seed);
        // A statue from two metres out toward its room's middle; a relic from the middle of a free cell beside it.
        let statues = dungeon.statues.iter().map(|statue| {
            let [x, y, z] = statue.at;
            ([x + statue.facing[0] * 2.0, y + statue.facing[1] * 2.0, z], [x, y], statue.solid)
        });
        let relics = dungeon.relics.iter().filter_map(|relic| {
            let room = dungeon.room_at(relic.cell);
            let next = dungeon::SIDES.into_iter().filter_map(|side| dungeon.beside(relic.cell, side));
            let free = next.into_iter().find(|&next| dungeon.room_at(next) == room && !dungeon.holds_solid(next))?;
            let [x, y] = dungeon.centre(free);
            Some(([x, y, relic.at[2] - dungeon::RELIC_PLINTH_M], [relic.at[0], relic.at[1]], relic.solid))
        });
        for (from, to, solid) in statues.chain(relics) {
            let body = run(&ground, from, to, 120);
            let away = apart(&body, solid);
            assert!(away >= TUNING.radius - 1e-9, "seed {seed}: {away} m from the dressing");
            assert!((body.z - from[2]).abs() < 1e-9 && body.mode == Mode::Ground, "seed {seed}: never on it");
            runs += 1;
            met += usize::from(away < TUNING.radius + tick);
        }
    }
    // Most runs end against the piece itself; a prop between may stop a few sooner.
    assert!(runs > 30 && met * 4 > runs * 3, "{met} of {runs} runs stopped by the piece");
}

#[test]
fn every_vault_keeps_a_chests_place_and_a_dressed_room_its_posts_none_on_the_dressing() {
    let (mut vaults, mut dressed) = (0, 0);
    for seed in 0..40 {
        let (dungeon, ground) = forged(seed);
        let solids: Vec<[f64; 5]> = dungeon
            .murals
            .iter()
            .map(|mural| mural.solid)
            .chain(
                dungeon.statues.iter().map(|statue| statue.solid).chain(dungeon.relics.iter().map(|relic| relic.solid)),
            )
            .collect();
        for &vault in &dungeon.vaults {
            let places = dungeon.rooms[vault].cells.iter().flat_map(|&cell| against_walls(&dungeon, &ground, cell));
            assert!(places.count() > 0, "seed {seed}: vault {vault} keeps a place for its chest");
            vaults += 1;
        }
        for (room, found) in dungeon.rooms.iter().enumerate() {
            for [x, y, z, _] in found.cells.iter().flat_map(|&cell| against_walls(&dungeon, &ground, cell)) {
                let chest = Body { z, ..standing(x, y) };
                assert!(solids.iter().all(|&solid| apart(&chest, solid) >= CHEST_HALF_DEEP_M), "seed {seed}");
            }
            let holds = |cell: &usize| {
                dungeon.statues.iter().any(|statue| statue.cell == *cell)
                    || dungeon.relics.iter().any(|relic| relic.cell == *cell)
            };
            if !found.cells.iter().any(holds) {
                continue;
            }
            let posts = dungeon.nearest_middle(room, posts_for(found.cells.len()));
            assert_eq!(posts.len(), posts_for(found.cells.len()), "seed {seed}: room {room} keeps its band's posts");
            assert!(!posts.iter().any(holds), "seed {seed}: no post on a statue or a relic");
            dressed += 1;
        }
    }
    assert!(vaults > 0 && dressed > 0, "{vaults} vaults, {dressed} dressed rooms");
}

#[test]
fn every_elite_dungeon_lays_every_seal_clear_of_its_arenas_great_braziers() {
    let mut braziers = 0;
    for elite in gear::activities::elite_dungeons() {
        let (seed, style) = crate::elite_laid(elite.id).expect("an Elite Dungeon's seed and style");
        let laid = Dungeon::forge_elite(seed, style);
        let plan = plan_encounters(&laid);
        assert_eq!(plan.seals.len(), laid.arenas.len(), "{}: every seal laid", elite.id);
        for seal in &plan.seals {
            let within = |at: [f64; 3]| laid.room_at(laid.cell_at(at)) == Some(seal.room);
            let great = laid.fixtures.iter().filter(|fixture| fixture.kind == Kind::GreatBrazier && within(fixture.at));
            let solids: Vec<[f64; 5]> = great.filter_map(|fixture| fixture.solid).collect();
            assert_eq!(solids.len(), 4, "{}: four great braziers in its arena", elite.id);
            for &solid in &solids {
                braziers += 1;
                for &[x, y, z] in &seal.pieces {
                    let piece = Body { z, ..standing(x, y) };
                    assert!(apart(&piece, solid) >= SPOT_CLEAR_M - 1e-9, "{}: a piece by a brazier", elite.id);
                }
                for pad in &seal.pads {
                    let gap_x = (pad.min_x - solid[2]).max(solid[0] - pad.max_x);
                    let gap_y = (pad.min_y - solid[3]).max(solid[1] - pad.max_y);
                    assert!(gap_x.max(gap_y) > 0.0, "{}: a pad over a brazier", elite.id);
                }
            }
        }
    }
    assert!(braziers > 0, "no great brazier");
}
