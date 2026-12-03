//! Who a swing's blow reaches: a fighter on another side, alive, within the weapon's reach and the stroke's arc
//! (close in, almost any way it faces), near the striker's own height, with no block nor wall of the ground between.
//! The nearest first, the soft lock's target before all; every one reached is struck.

use crate::arms::{Arms, Stroke, WeaponClass, stroke_shape, weapon};
use crate::fighter::{Attack, Fighter, FighterId};
use crate::sight::{apart, bearing, clear_line, off};
use crate::tuning::{BODY_RADIUS, CHEST, CLOSE_ARC, CLOSE_IN, PLAYER_REACH, STRIKE_HEIGHT};
use movement::{Block, Terrain};

/// How far a melee weapon reaches: a player's loadout by its Reach tier, else its class's reach, further by
/// `PLAYER_REACH` when a player holds it. Bare fists reach as far for everyone.
#[must_use]
pub fn weapon_reach(arms: Arms, player: bool) -> f64 {
    if let Some(tiers) = crate::tiers::melee_tiers(arms).filter(|_| player) {
        return tiers.reach.of(crate::tiers::REACH);
    }
    let reach = weapon(arms.melee).reach;
    if player && arms.melee != WeaponClass::Fists { reach * PLAYER_REACH } else { reach }
}

/// How far this fighter's melee weapon reaches.
#[must_use]
pub fn reach_of(fighter: &Fighter) -> f64 {
    weapon_reach(fighter.arms, fighter.is_player())
}

/// The farthest a stroke of this weapon reaches, from the striker's feet to the middle of a body it strikes.
#[must_use]
pub fn stroke_reach(arms: Arms, stroke: Stroke, player: bool) -> f64 {
    weapon_reach(arms, player) + stroke_shape(stroke).reach + BODY_RADIUS
}

/// Whether a swing's blow, struck along `aim`, reaches a body standing at `feet`.
#[must_use]
pub fn reaches(striker: &Fighter, attack: &Attack, feet: [f64; 3], blocks: &[Block], terrain: &dyn Terrain) -> bool {
    reaches_further(striker, attack, 0.0, feet, (blocks, terrain))
}

/// Whether a swing's blow reaches a body standing at `feet`, reaching `further` metres past its stroke's reach (the
/// Sword's Agile, which its host counts).
#[must_use]
pub fn reaches_further(
    striker: &Fighter,
    attack: &Attack,
    further: f64,
    feet: [f64; 3],
    (blocks, terrain): (&[Block], &dyn Terrain),
) -> bool {
    let body = striker.body;
    let shape = stroke_shape(attack.stroke);
    let distance = apart([body.x, body.y], [feet[0], feet[1]]);
    let reach = stroke_reach(striker.arms, attack.stroke, striker.is_player()) + further.max(0.0);
    if distance > reach || (feet[2] - body.z).abs() > STRIKE_HEIGHT {
        return false;
    }
    let arc = if distance <= CLOSE_IN { CLOSE_ARC } else { shape.half_arc };
    let facing = off(striker.aim, bearing([body.x, body.y], [feet[0], feet[1]]));
    let chest = |at: [f64; 3]| [at[0], at[1], at[2] + CHEST];
    (distance < 1e-6 || facing <= arc) && clear_line(blocks, terrain, chest([body.x, body.y, body.z]), chest(feet))
}

/// The fighters a swing's blow lands on, from `fighters` (`(id, fighter)`): those it reaches, `further` metres past its
/// stroke's reach, on another side, alive, the striker's soft-lock target first and then the nearest. None for a lash's
/// crack, a spell the room judges: one swung under the lashes, or a player's swing at the crack's own pace, which no
/// weapon of theirs swings at, so a crack whose lashes end before its blow lands is still one.
#[must_use]
pub fn struck(
    (striker_id, striker): (FighterId, &Fighter),
    attack: &Attack,
    further: f64,
    fighters: &[(FighterId, Fighter)],
    blocks: &[Block],
    terrain: &dyn Terrain,
) -> Vec<FighterId> {
    let crack_paced = striker.is_player() && (attack.strike, attack.end) == crate::anima::LASH_TICKS;
    if crate::anima::lashing(striker) || crack_paced {
        return Vec::new();
    }
    let feet = |other: &Fighter| [other.body.x, other.body.y, other.body.z];
    let mut reached: Vec<(bool, f64, FighterId)> = fighters
        .iter()
        .filter(|(id, other)| *id != striker_id && other.side != striker.side && !other.dead())
        .filter(|(_, other)| reaches_further(striker, attack, further, feet(other), (blocks, terrain)))
        .map(|(id, other)| {
            let distance = apart([striker.body.x, striker.body.y], [other.body.x, other.body.y]);
            (striker.target != Some(*id), distance, *id)
        })
        .collect();
    reached.sort_by(|first, second| {
        first.0.cmp(&second.0).then(first.1.total_cmp(&second.1)).then(first.2.cmp(&second.2))
    });
    reached.into_iter().map(|(_, _, id)| id).collect()
}
