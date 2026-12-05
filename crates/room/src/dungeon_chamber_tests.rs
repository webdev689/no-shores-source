//! A hand-built chamber in a room (crates/dungeon/src/chamber.rs): a body climbs a flooded chapel's dais as the
//! movement crate climbs, runs into its pews, walks into a sunken ship's hold through its breach; no pot stands in one.

use super::*;
use ::foes::Rank::Miniboss;
use ::foes::roster::REEVE;
use dungeon::{ChamberKind, ChamberPiece, ChamberStands, STYLES, Side, storey_floor};
use movement::{Body, Controls, Mode, TICK_SECONDS, TUNING, standing, step_body};

const LEVELS: Option<(u8, u8)> = Some((10, 14));

/// The first dungeon of the seeds whose chamber is of `kind`, and its room.
fn chambered(kind: ChamberKind) -> (Dungeon, Room) {
    let laid = (0..400_u32)
        .map(|seed| Dungeon::forge(seed, STYLES[seed as usize % STYLES.len()]))
        .find(|laid| laid.chamber.as_ref().is_some_and(|chamber| chamber.kind == kind))
        .expect("a dungeon with one");
    let room = Room::laid_dungeon("chamber", &laid, LEVELS, (REEVE, Miniboss), None).expect("its room");
    (laid, room)
}

/// A body stood at (x, y) on a floor at `z` and run `ticks` ticks the way `side` faces, in the room.
fn run(room: &Room, [x, y]: [f64; 2], z: f64, side: Side, ticks: u32) -> Body {
    let controls = Controls { forward: 1.0, yaw: side.bearing(), run: true, ..Controls::default() };
    let start = Body { z, ..standing(x, y) };
    (0..ticks).fold(start, |body, _| step_body(&body, &controls, &room.blocks, &room.floor, TICK_SECONDS))
}

/// A box's plan's middle, and how far its near and far faces lie along `side`.
fn seen(bounds: &[f64; 6], side: Side) -> ([f64; 2], f64, f64) {
    let [dx, dy] = side.unit();
    let middle = [(bounds[0] + bounds[2]) / 2.0, (bounds[1] + bounds[3]) / 2.0];
    let ends = [bounds[0] * dx + bounds[1] * dy, bounds[2] * dx + bounds[3] * dy];
    (middle, ends[0].min(ends[1]), ends[0].max(ends[1]))
}

/// How far a point lies along `side`.
fn along([x, y]: [f64; 2], side: Side) -> f64 {
    let [dx, dy] = side.unit();
    x * dx + y * dy
}

/// The point `metres` along `side` from where `side`'s line through `middle` crosses `at` along it.
fn on_line(middle: [f64; 2], side: Side, at: f64) -> [f64; 2] {
    let [dx, dy] = side.unit();
    let off = at - along(middle, side);
    [middle[0] + dx * off, middle[1] + dy * off]
}

#[test]
fn a_body_runs_up_a_flooded_chapels_dais_in_its_two_steps_and_a_pew_walls_it() {
    let (laid, room) = chambered(ChamberKind::Chapel);
    let chamber = laid.chamber.as_ref().unwrap();
    let floor = storey_floor(laid.rooms[chamber.room].storey);
    let climbed: Vec<&ChamberPiece> =
        chamber.pieces.iter().filter(|piece| piece.stands == ChamberStands::Climbed).collect();
    assert_eq!(climbed.len(), 2, "two steps");
    for piece in &climbed {
        let [min_x, min_y, max_x, max_y, bottom, top] = piece.bounds;
        assert!(room.blocks.contains(&Block { min_x, min_y, max_x, max_y, top, bottom }), "the room's block");
        assert!(top - bottom <= 2.0 * dungeon::CHAMBER_STEP_M && dungeon::CHAMBER_STEP_M < TUNING.step);
    }
    // Run from a metre short of the dais at its middle toward the far end: up both steps, on to the altar.
    let far = chamber.far;
    let lower = climbed.iter().min_by(|one, two| one.bounds[5].total_cmp(&two.bounds[5])).unwrap().bounds;
    let (middle, near_face, _) = seen(&lower, far);
    let body = run(&room, on_line(middle, far, near_face - 1.0), floor, far, 120);
    assert!(body.mode == Mode::Ground && (body.z - floor - 2.0 * dungeon::CHAMBER_STEP_M).abs() < 1e-6, "{body:?}");
    assert!(along([body.x, body.y], far) > near_face + 0.8, "past the lower step");
    // Run at a pew from the gap before it: it walls the body, which stays on the floor.
    let pew = chamber.pieces.iter().find(|piece| piece.kind == "pew").expect("a pew").bounds;
    let (middle, near_face, _) = seen(&pew, far);
    let body = run(&room, on_line(middle, far, near_face - 0.55), floor, far, 60);
    assert!((body.z - floor).abs() < 1e-9 && along([body.x, body.y], far) < near_face, "walled: {body:?}");
}

#[test]
fn a_body_walks_into_a_sunken_ships_hold_through_the_breach_in_its_side() {
    let (laid, room) = chambered(ChamberKind::Ship);
    let chamber = laid.chamber.as_ref().unwrap();
    let floor = storey_floor(laid.rooms[chamber.room].storey);
    let piece = |kind: &str| chamber.pieces.iter().find(|piece| piece.kind == kind).expect(kind);
    let (breach, hull) = (piece("breach"), piece("hull"));
    // The breach faces out of the hull: from outside it, run into the hold.
    let inward = breach.facing.opposite();
    let (middle, _, outer_face) = seen(&breach.bounds, inward);
    let body = run(&room, on_line(middle, inward, outer_face - 1.2), floor, inward, 90);
    let (_, hold_from, hold_to) = seen(&hull.bounds, inward);
    let reached = along([body.x, body.y], inward);
    assert!((body.z - floor).abs() < 1e-9, "on the floor: {body:?}");
    assert!(reached > outer_face + TUNING.radius && reached < hold_to && reached > hold_from, "in the hold: {body:?}");
}

#[test]
fn no_pot_stands_in_a_chamber() {
    let mut chambers = 0;
    for seed in 0..60_u32 {
        let laid = Dungeon::forge(seed, STYLES[seed as usize % STYLES.len()]);
        let Some(chamber) = laid.chamber.as_ref() else { continue };
        chambers += 1;
        let ground = crate::dungeon_ground::DungeonGround::of(&laid).expect("its ground");
        for (_, at) in crate::dungeon_ground::pots::pots_of(&laid, &ground, &[]) {
            let middle = [(at[0] + at[2]) / 2.0, (at[1] + at[3]) / 2.0, at[4]];
            assert_ne!(laid.room_at(laid.cell_at(middle)), Some(chamber.room), "seed {seed}: a pot in its chamber");
        }
    }
    assert!(chambers > 50, "{chambers} chambers");
}
