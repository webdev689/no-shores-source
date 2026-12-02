//! A fighter held by its Anima, as the statuses Tempest and Lashes say, stepped alike in the room and in the browser
//! that predicts its own player. Aloft in a Tempest its hands cast: it neither jumps, crouches, dodges, swings, guards,
//! shoots nor drinks, faces its aim, glides at `TEMPEST_PACE` and takes `TEMPEST_TAKEN` of a foe's hit, the room's orbs
//! leaving its hand (room `animas.rs`).
//! Holding the Shadow Lashes its weapon is put away: each swing is a lash's crack, the hands taking turns, at the
//! lash's own pace, moving at full pace; it neither guards nor shoots, and the room judges each crack as a spell.
//! Either taking hold ends a guard, its parry or a draw in hand at once, and Tempest a weapon's swing too, its blow
//! never landing (`step.rs`).

use crate::fighter::Fighter;
use crate::status::Status;
use movement::Controls;

/// A Tempest's caster glides at this share of the pace they would walk or run at.
pub const TEMPEST_PACE: f64 = 0.75;
/// A Tempest's caster takes this share of a foe's hit while it holds them aloft (the room weighs it as it settles a
/// blow); a boss's scripted mechanic or harmful ground does its whole harm.
pub const TEMPEST_TAKEN: f64 = 0.5;
/// A lash's crack: the ticks from its start to its blow, and to the next crack's start (0.15 s and 0.4 s).
pub const LASH_TICKS: (u32, u32) = (9, 24);
/// How far a lash's crack reaches, as the Arts' file has it (metres): the soft lock turns a crack to a foe this far.
pub const LASH_REACH: f64 = 5.5;

/// Whether a Tempest holds the fighter aloft.
#[must_use]
pub fn aloft(fighter: &Fighter) -> bool {
    fighter.statuses.has(Status::Tempest)
}

/// Whether the fighter holds the Shadow Lashes.
#[must_use]
pub fn lashing(fighter: &Fighter) -> bool {
    fighter.statuses.has(Status::Lashes)
}

/// Whether its Anima holds the fighter's hands: aloft they cast and swing nothing, and holding the lashes they swing
/// only them; neither guards, draws nor shoots.
#[must_use]
pub fn holds_hands(fighter: &Fighter) -> bool {
    aloft(fighter) || lashing(fighter)
}

/// Whether its swings take turns between the hands: a player's pair, or the lashes.
#[must_use]
pub fn takes_turns(fighter: &Fighter) -> bool {
    fighter.arms.off_hand == crate::arms::OffHand::Weapon || lashing(fighter)
}

/// The controls a fighter moves by: aloft, it glides, with no jump, crouch or boost.
#[must_use]
pub fn gliding(fighter: &Fighter, controls: Controls) -> Controls {
    if aloft(fighter) { Controls { jump: false, crouch: false, boost: false, ..controls } } else { controls }
}
