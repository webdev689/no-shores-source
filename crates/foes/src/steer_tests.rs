//! A foe gives way only to an ally on its own storey: one straight under or over it on another of a dungeon's floors
//! neither takes the place it makes for nor pushes it aside.

use crate::roster::{COLLECTOR, spawn, standing};
use crate::senses::Here;
use crate::steer::{Ask, controls, taken};
use crate::{Director, NoSpots, Rank, Straight, World};
use combat::FighterId;
use combat::fighter::Fighter;
use movement::Terrain;

const ME: FighterId = 10;
const ALLY: FighterId = 11;
/// Where an ally stands to leave a foe as good as alone: far off on its own floor.
const FAR_OFF: [f64; 3] = [50.0, 0.0, 0.0];

/// Two floors at every point, one at 0 m and one at -24 m, as a dungeon stands its storeys.
struct TwoFloors;

impl Terrain for TwoFloors {
    fn height_at(&self, _x: f64, _y: f64) -> f64 {
        0.0
    }

    fn height_under(&self, _x: f64, _y: f64, z: f64) -> f64 {
        if z > -12.0 { 0.0 } else { -24.0 }
    }
}

/// What a foe at the origin does making for a place 6 m north, with an ally standing at `ally`: whether the place is
/// taken, and how far north it walks.
fn making_north(ally: [f64; 3]) -> (bool, f64) {
    let foe_type = crate::foe_type(COLLECTOR).unwrap();
    let (fighter, brain) = spawn(foe_type, Rank::Major, 0.0, 0.0, 0.0);
    let (mut other, _) = spawn(foe_type, Rank::Major, ally[0], ally[1], 0.0);
    other.body.z = ally[2];
    let fighters: [(FighterId, Fighter); 2] = [(ME, fighter), (ALLY, other)];
    let world = World {
        tick: 1,
        seed: 0,
        fighters: &fighters,
        blocks: &movement::Blocks::default(),
        terrain: &TwoFloors,
        routes: &Straight,
        spots: &NoSpots,
        director: Director::default(),
    };
    let here = Here {
        me: ME,
        fighter,
        world: &world,
        numbers: standing(&brain, &fighter),
        dice: crate::dice::Dice { seed: 0, tick: 1, foe: ME },
    };
    let mut brain = brain;
    brain.heading = 0.0;
    let north = controls(&mut brain, &here, &Ask::walking(0.0, 1.0, false)).controls.forward;
    (taken(&here, [0.0, -6.0, 0.0]), north)
}

#[test]
fn an_ally_on_its_own_storey_takes_the_place_ahead_and_holds_it_back() {
    let (taken, north) = making_north([0.0, -0.5, 0.0]);
    let (_, alone) = making_north(FAR_OFF);
    assert!(taken, "an ally nearer the place, on its floor, takes it");
    assert!(north < alone, "it is held back from walking into the ally ({north} against {alone} alone)");
}

#[test]
fn an_ally_on_the_storey_under_it_neither_takes_its_place_nor_holds_it_back() {
    let (taken, north) = making_north([0.0, -0.5, -24.0]);
    assert!(!taken, "an ally 24 m under it stands in no place it makes for");
    let (_, alone) = making_north(FAR_OFF);
    assert!(alone > 0.0 && (north - alone).abs() < 1e-9, "it walks on as if alone ({north} against {alone})");
}
