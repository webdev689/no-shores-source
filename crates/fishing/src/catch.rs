//! The catch a cast brings up, rolled on the room's dice as the line lands: one cast in `WEAPON_ONE_IN` a weapon from
//! the water; else a kind that bites in these waters at this hour and in this weather, by its rarity's weight, one in
//! `TROPHY_ONE_IN` a trophy, bigger than any ordinary catch of its kind.

use crate::act::Bite;
use crate::fish::{Band, Fish, Place, fish, weight_of};

pub const WEAPON_ONE_IN: f64 = 40.0;
pub const TROPHY_ONE_IN: f64 = 50.0;
/// A trophy's size over the most an ordinary catch of its kind grows: up to this share more.
pub const TROPHY_MORE: f64 = 0.3;
/// A weapon on the hook is dead weight: it comes straight in.
pub const WEAPON_FIGHT: f64 = 0.1;
/// A school's fish fight this much the harder.
pub const SCHOOL_FIGHT: f64 = 0.25;

/// Where and when a cast lands: from the shore or a deck, the shore's band, whether it is night, whether a storm
/// stands over the water, and whether it lands in a school.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Waters {
    pub place: Place,
    pub band: Band,
    pub night: bool,
    pub storm: bool,
    pub school: bool,
}

/// What a cast brings up: a fish by its number, its size in centimetres and whether it is a trophy; or a weapon.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Catch {
    Fish { kind: u8, size_cm: u16, trophy: bool },
    Weapon,
}

/// The kinds that bite in `waters`, by number.
#[must_use]
pub fn biting(waters: &Waters) -> Vec<usize> {
    fish().iter().enumerate().filter(|(_, kind)| kind.bites(waters)).map(|(number, _)| number).collect()
}

/// The catch for a cast into `waters`, from `draw`, which gives numbers in [0, 1); none where nothing bites.
pub fn roll(waters: &Waters, mut draw: impl FnMut() -> f64) -> Option<Catch> {
    let kinds = biting(waters);
    if draw() * WEAPON_ONE_IN < 1.0 {
        return Some(Catch::Weapon);
    }
    let weights: Vec<u32> = kinds.iter().map(|&number| weight_of(&fish()[number].rarity)).collect();
    let total: u32 = weights.iter().sum();
    if total == 0 {
        return None;
    }
    let mut landed = draw() * f64::from(total);
    let mut picked = *kinds.last()?;
    for (number, weight) in kinds.iter().zip(&weights) {
        if landed < f64::from(*weight) {
            picked = *number;
            break;
        }
        landed -= f64::from(*weight);
    }
    let kind = &fish()[picked];
    let trophy = draw() * TROPHY_ONE_IN < 1.0;
    let [least, most] = kind.size;
    // A trophy is at least a centimetre over the biggest an ordinary catch rounds to.
    let size =
        if trophy { (most * (1.0 + TROPHY_MORE * draw())).max(most + 1.0) } else { least + (most - least) * draw() };
    Some(Catch::Fish { kind: u8::try_from(picked).ok()?, size_cm: size.round() as u16, trophy })
}

/// How the catch fights on the line, a school's the harder: the fight, rests and speed `Act::fish_on` takes as it
/// bites, the rest of the bite as plain.
#[must_use]
pub fn bite_of(catch: Catch, school: bool) -> Bite {
    let base = Bite::default();
    match catch {
        Catch::Weapon => Bite { fight: WEAPON_FIGHT, ..base },
        Catch::Fish { kind, .. } => {
            let Some(found): Option<&Fish> = fish().get(usize::from(kind)) else { return base };
            let fight = (found.fight + if school { SCHOOL_FIGHT } else { 0.0 }).min(1.0);
            Bite { fight, rest: found.rest, speed: found.speed, ..base }
        }
    }
}

#[cfg(test)]
#[path = "catch_tests.rs"]
mod tests;
