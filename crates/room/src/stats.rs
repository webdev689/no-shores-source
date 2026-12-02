//! An item's fight numbers as its page shows them, by the rules the room fights by: what its weapon does under the
//! traits it gives (a blow's or a shot's damage on a foe, how often it comes, how long a swing or a reload takes, how
//! far a blow reaches or a shot strikes whole, the share of a blow its guard stops, the Grace it takes, the Grace a
//! blow landed mends, the shots it carries, and its loadout's tiers), and what a body wearing it keeps (its Grace's
//! mending, a perfect dodge's, the Grace it holds, a healing charge), a weapon's while it is drawn.

use crate::perks::trim_by;
use crate::power::{PLAYER_HARM, loadout_arms};
use combat::Trim;
use combat::arms::{Arms, OffHand, Ranged, Stroke, weapon};
use combat::shots::{BRACE_GAP, DRAW_FULL, aimed_power, player_power, shot_numbers};
use combat::step::AIM_PACE;
use combat::strike::stroke_reach;
use combat::tiers::{RANGE, RELOAD, Tier, ranged_tiers};
use combat::tuning::{DODGE_MEND, DRINK_HEALS, GRACE_MEND, GRACE_PER_WEIGHT, PLAYER_GRACE};
use gear::Kind;
use movement::TICK_SECONDS;

/// Which loadout an item fights as: none (armour, the cloak, a horse, a ship's module), Melee or Ranged.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Loadout {
    None = 0,
    Melee = 1,
    Ranged = 2,
}

/// How a loadout is held: a hand left free for a torch, a shield that blocks, a pair whose blows or shots take turns
/// between the hands, one weapon in both hands (a two-handed blade, a bow, a crossbow, a thunderlock), or a weapon in
/// one hand that leaves the other no torch.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Hands {
    Free = 0,
    Shield = 1,
    Pair = 2,
    Both = 3,
    Held = 4,
}

/// An item's fight numbers, each 0 where its loadout has none. Damage is a player's on a foe of level 0, before
/// their Attack and the levels weigh it (`by_player` is 1 there): a blow by the diagonal stroke, a shot quick or at its
/// full draw. The body's are a player's own with only this item's traits, a weapon's while it is drawn.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stats {
    pub loadout: Loadout,
    /// A blow's damage, or a quick shot's.
    pub impact: f64,
    /// An aimed shot's damage.
    pub aimed: f64,
    /// Blows or shots a second, swung or fired as fast as the weapon comes round.
    pub rate: f64,
    /// How far a diagonal blow reaches in a player's hands, from their feet to a body's middle, in metres.
    pub reach: f64,
    /// The Grace a blow or a shot takes from a foe as it lands.
    pub grace: f64,
    /// The Grace a blow it lands mends of its wielder's.
    pub hit_grace: f64,
    /// The shots it carries.
    pub ammo: f64,
    /// How fast an arrow or a bolt flies, in metres a second; a ball reaches its mark at once (0).
    pub flight: f64,
    /// The share of their pace a player keeps while aiming it.
    pub aim_pace: f64,
    pub hands: Hands,
    /// The Grace mended each second, resting at whole health.
    pub mend: f64,
    /// The Grace a perfect dodge mends.
    pub dodge_mend: f64,
    /// The Grace a body holds before it is felled: the blows it can take, as they take less of it.
    pub grace_held: f64,
    /// The share of the most health a healing charge restores.
    pub healing: f64,
    /// The share of a blow its raised guard stops.
    pub mitigation: f64,
    /// How far its shot strikes whole, in metres.
    pub range: f64,
    /// The seconds a swing takes, or a reload from one shot to the next (a pair of pistolets', once both have fired).
    pub seconds: f64,
    /// Its tiers, 1 Low to 4 Very High, 0 where it has none: Damage, then a Melee loadout's Speed, Reach and
    /// Mitigation, a Ranged one's Range, Ammo and Reload speed.
    pub tiers: [f64; 4],
}

/// How many numbers `Stats` crosses as.
pub const STATS_FLOATS: usize = 22;

impl Stats {
    /// Its numbers, in order, for a browser's door.
    #[must_use]
    pub fn to_floats(&self) -> [f64; STATS_FLOATS] {
        [
            f64::from(self.loadout as u8),
            self.impact,
            self.aimed,
            self.rate,
            self.reach,
            self.grace,
            self.hit_grace,
            self.ammo,
            self.flight,
            self.aim_pace,
            f64::from(self.hands as u8),
            self.mend,
            self.dodge_mend,
            self.grace_held,
            self.healing,
            self.mitigation,
            self.range,
            self.seconds,
            self.tiers[0],
            self.tiers[1],
            self.tiers[2],
            self.tiers[3],
        ]
    }
}

/// What an item of `kind` giving `traits` fights with, and the trim those traits make; an item that is no weapon has
/// only a body's numbers.
#[must_use]
pub fn stats<'a>(kind: Kind, traits: impl IntoIterator<Item = &'a str>) -> (Stats, Trim) {
    // An item's page shows no harm taken, the only numbers a Forged grade trims, so it reads each trait plain.
    let trim = trim_by(traits, |_| false);
    let arms = loadout_arms(kind);
    let fights = match arms.ranged {
        Some(ranged) => shooting(kind, ranged, &trim),
        None if kind.weapon() => swinging(arms, kind, &trim),
        None => ZERO,
    };
    // A weapon's finish trims the body while it is drawn (`Fighter::dodge_mend`, `judge`'s Grace taken).
    let drawn = if kind.weapon() { (trim.drawn_dodge_grace, trim.drawn_grace_taken) } else { (1.0, 1.0) };
    let body = Stats {
        mend: GRACE_MEND * PLAYER_GRACE * trim.mend,
        dodge_mend: DODGE_MEND * PLAYER_GRACE * trim.dodge_grace * drawn.0,
        grace_held: PLAYER_GRACE / (trim.grace_taken * drawn.1),
        healing: DRINK_HEALS * trim.drink_heal,
        ..fights
    };
    (body, trim)
}

const ZERO: Stats = Stats {
    loadout: Loadout::None,
    impact: 0.0,
    aimed: 0.0,
    rate: 0.0,
    reach: 0.0,
    grace: 0.0,
    hit_grace: 0.0,
    ammo: 0.0,
    flight: 0.0,
    aim_pace: 0.0,
    hands: Hands::Held,
    mend: 0.0,
    dodge_mend: 0.0,
    grace_held: 0.0,
    healing: 0.0,
    mitigation: 0.0,
    range: 0.0,
    seconds: 0.0,
    tiers: [0.0; 4],
};

/// A Melee loadout's numbers, as `judge::swing_blow` weighs a player's blow, the step paces their swing and `judge`
/// guards them: by the loadout's tiers.
fn swinging(arms: Arms, kind: Kind, trim: &Trim) -> Stats {
    let held = weapon(arms.melee);
    let fighter = combat::fighter::player(movement::standing(0.0, 0.0), arms);
    let tiers = fighter.tiers();
    let (_, ends) = fighter.swing_ticks();
    let (_, through, _) = fighter.guard();
    let hands = match arms.off_hand {
        OffHand::Shield => Hands::Shield,
        OffHand::Weapon => Hands::Pair,
        _ if held.two_handed => Hands::Both,
        _ if kind.left_hand_free() => Hands::Free,
        _ => Hands::Held,
    };
    Stats {
        loadout: Loadout::Melee,
        impact: tiers.map_or(held.damage, |tiers| tiers.damage.of(combat::tiers::BLOW)) * PLAYER_HARM * trim.damage,
        rate: 1.0 / (f64::from(ends.max(1)) * TICK_SECONDS),
        seconds: f64::from(ends) * TICK_SECONDS,
        reach: stroke_reach(arms, Stroke::DownLeft, true),
        grace: held.weight * GRACE_PER_WEIGHT * trim.grace_given,
        hit_grace: trim.hit_grace,
        hands,
        mitigation: 1.0 - through,
        tiers: tiers.map_or([0.0; 4], |tiers| numbered([tiers.damage, tiers.speed, tiers.reach, tiers.mitigation])),
        ..ZERO
    }
}

/// Tiers as their numbers, 1 Low to 4 Very High.
fn numbered(tiers: [Tier; 4]) -> [f64; 4] {
    tiers.map(|tier| f64::from(tier as u8))
}

/// A Ranged loadout's numbers, as the step looses a player's shot and reloads after it: the tick its reload ends
/// begins nothing, so the next shot comes a tick later; a pair of pistolets fires the right, the left a brace's gap and
/// a tick later, then reloads both.
fn shooting(kind: Kind, ranged: Ranged, trim: &Trim) -> Stats {
    let (speed, damage, weight, _) = shot_numbers(ranged);
    let tiers = ranged_tiers(ranged);
    let reload = (f64::from(tiers.reload.of(RELOAD)) * trim.reload).round().max(1.0);
    let pair = ranged == Ranged::DoublePistolet;
    let cycle = if pair { f64::from(BRACE_GAP) + reload + 2.0 } else { reload + 1.0 };
    let shots = if pair { 2.0 } else { 1.0 };
    let shot = damage * PLAYER_HARM * trim.damage;
    Stats {
        loadout: Loadout::Ranged,
        impact: shot * player_power(ranged),
        aimed: shot * aimed_power(ranged, DRAW_FULL) * trim.aimed,
        rate: shots / (cycle * TICK_SECONDS),
        // A shot's Grace is its weight's alone (`judge::shot_blow`): no trait trims it.
        grace: weight * GRACE_PER_WEIGHT,
        ammo: gear::ammo::capacity(kind).map_or(0.0, f64::from),
        flight: speed,
        aim_pace: (AIM_PACE * trim.aim_pace).min(1.0),
        hands: if kind.left_hand_free() {
            Hands::Free
        } else if pair {
            Hands::Pair
        } else {
            Hands::Both
        },
        range: tiers.range.of(RANGE).0,
        seconds: (reload + 1.0) * TICK_SECONDS,
        tiers: numbered([tiers.damage, tiers.range, tiers.ammo, tiers.reload]),
        ..ZERO
    }
}

#[cfg(test)]
#[path = "stats_tests.rs"]
mod stats_tests;
