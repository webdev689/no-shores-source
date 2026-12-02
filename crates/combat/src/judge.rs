//! A blow judged against the fighter it reaches, and what the verdict does to both: a parry staggers the striker and
//! opens a riposte; a guard takes the blow at a cost in Grace, or is felled; a dodge lets it pass, and a perfect one
//! earns a counter and mends Grace; anything else lands, wearing Grace until the fighter is felled.

use crate::arms::{OffHand, Ranged, Stroke, stroke_shape, weapon};
use crate::fighter::{Action, Attack, Cause, Fighter, FighterId, Swing};
use crate::shapes::{Shape, Telegraph, numbers};
use crate::sight::{bearing, off};
use crate::tuning::{
    BEHIND, COUNTER_DAMAGE, COUNTER_GRACE, COUNTER_TICKS, FELLED_THROUGH, FLINCH, GRACE_BEHIND, GRACE_IMMUNE,
    GRACE_PER_WEIGHT, GUARD_ARC, KNOCKED_DOWN, PARRIED, PUNISH_IRON, PUNISH_PERFECT, PUNISH_TAKEN, RIPOSTE_DAMAGE,
    STAGGER_TAKEN,
};

/// What struck the blow.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BlowKind {
    Swing(Stroke),
    Telegraph(Shape),
    Shot(Ranged),
    /// A player's spell, by its number among the Arts' (1 Tempest to 9 Vanish, 10 a Duskraven's bolt): never parried or
    /// guarded.
    Spell(u8),
}

/// A blow on its way to a fighter: who struck it and from where, what it does, and what may stop it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Blow {
    pub striker: FighterId,
    pub kind: BlowKind,
    pub from: [f64; 2],
    pub damage: f64,
    /// The Grace it takes as it lands; and the Grace a guard pays for it, before a shield's share.
    pub grace: f64,
    pub guard: f64,
    pub parryable: bool,
    pub blockable: bool,
    pub knocks_down: bool,
    /// What a guard lets through of it, times its share; and how long a stagger it causes lasts, times: its striker's
    /// gear.
    pub through: f64,
    pub stagger: f64,
    /// Its striker's weapon's element, by the gear's number, 0 for none: combat carries it, and the host weighs it
    /// against a shield.
    pub element: u8,
    /// Marked a crit by what struck it, whatever its striker holds (`status::crits`).
    pub crit: bool,
}

impl Blow {
    /// Whether it is a riposte: the one swing no guard can answer.
    #[must_use]
    pub fn riposte(&self) -> bool {
        matches!(self.kind, BlowKind::Swing(_)) && !self.parryable
    }
}

/// What a blow came to.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Verdict {
    Parried,
    Blocked {
        damage: f64,
        grace: f64,
    },
    /// A guard felled: the blow cost more Grace than was left.
    GuardBroken {
        damage: f64,
    },
    Dodged {
        perfect: bool,
    },
    Hit {
        damage: f64,
        grace: f64,
    },
}

/// The blow a swing lands on `defender`: a riposte at the fighter its striker parried strikes harder and cannot be
/// guarded; a counter strikes harder and heavier.
#[must_use]
pub fn swing_blow(striker_id: FighterId, striker: &Fighter, attack: &Attack, defender: FighterId) -> Blow {
    let held = weapon(striker.arms.melee);
    let shape = stroke_shape(attack.stroke);
    let riposte = attack.swing == Swing::Riposte(defender);
    let counter = attack.swing == Swing::Counter;
    let blow = striker.tiers().map_or(held.damage, |tiers| tiers.damage.of(crate::tiers::BLOW));
    let damage = blow * shape.damage * striker.might;
    let weight = held.weight * GRACE_PER_WEIGHT;
    let trim = &striker.trim;
    Blow {
        striker: striker_id,
        kind: BlowKind::Swing(attack.stroke),
        from: [striker.body.x, striker.body.y],
        damage: damage
            * if riposte {
                RIPOSTE_DAMAGE * trim.riposte
            } else if counter {
                COUNTER_DAMAGE * trim.counter
            } else {
                1.0
            },
        grace: weight * shape.grace * if counter { COUNTER_GRACE } else { 1.0 } * trim.grace_given,
        guard: weight * shape.guard * trim.guard_wear,
        parryable: !riposte,
        blockable: !riposte,
        knocks_down: false,
        through: trim.guard_through,
        stagger: trim.stagger_given,
        element: 0,
        crit: false,
    }
}

/// The blow a telegraphed blow lands: its foe's weapon at the shape's multiplier, half again as heavy; an iron one
/// can be neither parried nor guarded, and an iron slam or ring knocks down.
#[must_use]
pub fn telegraph_blow(striker_id: FighterId, striker: &Fighter, telegraph: &Telegraph) -> Blow {
    let held = weapon(striker.arms.melee);
    let weight = held.weight * GRACE_PER_WEIGHT * 1.5;
    Blow {
        striker: striker_id,
        kind: BlowKind::Telegraph(telegraph.shape),
        from: [telegraph.origin[0], telegraph.origin[1]],
        damage: held.damage * numbers(telegraph.shape).damage * striker.might,
        grace: weight,
        guard: weight,
        parryable: !telegraph.iron,
        blockable: !telegraph.iron,
        knocks_down: telegraph.iron && matches!(telegraph.shape, Shape::Slam | Shape::Ring),
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

/// The blow a shot lands: never parried, and guarded only behind a shield.
#[must_use]
pub fn shot_blow(shot: &crate::shots::Shot, from: [f64; 2]) -> Blow {
    let weight = shot.weight * GRACE_PER_WEIGHT;
    Blow {
        striker: shot.owner,
        kind: BlowKind::Shot(shot.ranged),
        from,
        damage: shot.damage,
        grace: weight,
        guard: weight,
        parryable: false,
        blockable: true,
        knocks_down: false,
        through: 1.0,
        stagger: 1.0,
        element: 0,
        crit: false,
    }
}

/// What the blow comes to against the defender as it stands.
#[must_use]
pub fn judge(blow: &Blow, defender: &Fighter) -> Verdict {
    if let Some(perfect) = defender.dodging() {
        return Verdict::Dodged { perfect };
    }
    let toward = bearing([defender.body.x, defender.body.y], blow.from);
    let behind = off(defender.aim, toward) > BEHIND;
    if let Some(window) = defender.guarding() {
        let (arc, chip, share) = defender.guard();
        let shield = defender.arms.off_hand == OffHand::Shield;
        let blockable = blow.blockable && (shield || !matches!(blow.kind, BlowKind::Shot(_)));
        let facing = off(defender.aim, toward);
        // A parry reads a blow at least as wide as a blade's guard: a loadout's Mitigation narrows only its block.
        if window && blow.parryable && facing <= arc.max(GUARD_ARC) {
            return Verdict::Parried;
        }
        if facing <= arc && blockable {
            // A guard pays even just after a fell: the stretch after one keeps only blows that land from wearing
            // it.
            let worn = blow.guard * share * defender.trim.guard_grace;
            if worn > 0.0 && worn >= defender.grace {
                return Verdict::GuardBroken { damage: taken(defender, blow, behind) * FELLED_THROUGH };
            }
            return Verdict::Blocked {
                damage: blow.damage * chip * blow.through * telegraphed(defender, blow) * by_health(defender),
                grace: worn,
            };
        }
    }
    Verdict::Hit { damage: taken(defender, blow, behind), grace: blow.grace * if behind { GRACE_BEHIND } else { 1.0 } }
}

/// A verdict judged against the defender as its striker saw it, settled on the defender as it stands now: a block that
/// costs more Grace than is left now is a guard felled, as `judge` would have had it.
#[must_use]
pub fn judged_now(blow: &Blow, verdict: Verdict, defender: &Fighter) -> Verdict {
    match verdict {
        Verdict::Blocked { grace, .. } if grace > 0.0 && grace >= defender.grace && !defender.staggered() => {
            let behind = off(defender.aim, bearing([defender.body.x, defender.body.y], blow.from)) > BEHIND;
            Verdict::GuardBroken { damage: taken(defender, blow, behind) * FELLED_THROUGH }
        }
        other => other,
    }
}

/// A blow's damage as this fighter takes it: more while staggered (but a riposte, the stagger's own answer, does not
/// count it twice) or overreached; less from behind, telegraphed, or while it is hale or low as its gear trims.
fn taken(defender: &Fighter, blow: &Blow, behind: bool) -> f64 {
    let staggered = if defender.staggered() && !blow.riposte() { STAGGER_TAKEN } else { 1.0 };
    let punished = if defender.punished > 0 { PUNISH_TAKEN } else { 1.0 };
    let from_behind = if behind { defender.trim.behind_taken } else { 1.0 };
    blow.damage * staggered * punished * from_behind * telegraphed(defender, blow) * by_health(defender)
}

/// What of a blow this fighter's gear lets reach them by their health: while they are above three quarters of it
/// (Crystal Skin) and while they are below a quarter of it (Lattice Shell), through a guard or not.
fn by_health(defender: &Fighter) -> f64 {
    if defender.health > defender.health_max * 0.75 {
        defender.trim.hale_taken
    } else if defender.health < defender.health_max * 0.25 {
        defender.trim.low_taken
    } else {
        1.0
    }
}

/// What of a telegraphed blow this fighter's gear lets reach them, through a guard or not.
fn telegraphed(defender: &Fighter, blow: &Blow) -> f64 {
    if matches!(blow.kind, BlowKind::Telegraph(_)) { defender.trim.telegraph_taken } else { 1.0 }
}

/// The defender after the verdict.
#[must_use]
pub fn suffer(defender: &Fighter, blow: &Blow, verdict: &Verdict) -> Fighter {
    let mut next = *defender;
    if next.target.is_none() {
        next.target = Some(blow.striker);
    }
    match *verdict {
        Verdict::Parried => {
            // The riposte is at the fighter it parried, so the lock takes that one. A parry judged against the guard as
            // it stood a moment ago leaves a fell since then to run its course.
            next.target = Some(blow.striker);
            if !next.felled() {
                next.action = Action::Parry { elapsed: 0 };
                next.riposte = Some((blow.striker, PARRIED));
                next.missed_parry = 0;
            }
        }
        Verdict::Blocked { damage, grace } => {
            next.health -= damage;
            if grace > 0.0 {
                next.grace = (next.grace - grace).max(0.0);
                next.grace_rest = 0;
            }
            // A block judged against the guard as it stood a moment ago may cost what is left now: it fells.
            if next.grace <= 0.0 && !next.staggered() {
                fell(&mut next, blow);
            }
        }
        Verdict::GuardBroken { damage } => {
            next.health -= damage;
            if !next.staggered() {
                fell(&mut next, blow);
            }
        }
        Verdict::Dodged { perfect } => {
            if perfect {
                next.counter = COUNTER_TICKS;
                let mended = next.dodge_mend();
                next.mend(mended);
            }
        }
        Verdict::Hit { damage, grace } => landed(&mut next, blow, damage, grace),
    }
    if next.health <= 0.0 {
        next.health = 0.0;
        next.action = Action::Dead { elapsed: 0 };
    }
    next
}

/// A blow that landed: it wears Grace (not through an iron wind-up, nor while no blow wears it), and the fighter is
/// felled when its Grace is gone or it was overreached (that opening was earned, immune or not), is knocked down by an
/// iron slam, or as a player flinches.
fn landed(next: &mut Fighter, blow: &Blow, damage: f64, grace: f64) {
    next.health -= damage;
    let iron_windup = matches!(next.action, Action::Telegraph(telegraph) if telegraph.iron);
    let drawn = if next.arms == crate::arms::BARE_HANDS { 1.0 } else { next.trim.drawn_grace_taken };
    let worn = grace * next.trim.grace_taken * drawn;
    let wears = !iron_windup && next.grace_immune == 0 && worn > 0.0;
    if wears {
        next.grace = (next.grace - worn).max(0.0);
        next.grace_rest = 0;
    }
    // Only a blow that wore Grace fells by it: a spell, or a blow a shield held whole, does not.
    let may_fell = (next.grace_immune == 0 || next.punished > 0) && !next.staggered();
    if may_fell && (next.punished > 0 || (wears && next.grace <= 0.0)) && !iron_windup {
        fell(next, blow);
    } else if blow.knocks_down && !next.felled() {
        next.action = Action::Down { left: KNOCKED_DOWN };
    } else if next.is_player() && flinches(&next.action) {
        next.action = Action::Flinch { left: FLINCH };
    }
}

/// Grace Felled: none left, staggered for its weight's time (as long again as the striker's gear makes it), and no blow
/// wears its Grace until a while after; it stands whole as the stagger ends (`step::rest`).
fn fell(next: &mut Fighter, blow: &Blow) {
    let stagger = (f64::from(next.weight.stagger_ticks()) * blow.stagger).round() as u32;
    next.action = Action::Staggered { left: stagger, cause: Cause::Felled };
    next.grace = 0.0;
    next.grace_rest = 0;
    next.punished = 0;
    next.grace_immune = stagger + GRACE_IMMUNE;
}

/// A player flinches out of rest, a swing's wind-up, a guard turned the wrong way, a draw or a drink (cut short, its
/// charge kept); not out of a swing's follow-through (that would end it sooner), a reload (that would load it sooner),
/// a flinch already under way (blow on blow would hold them for good), a dodge's end, or anything else that already
/// holds them.
fn flinches(action: &Action) -> bool {
    match action {
        Action::Idle | Action::Guard { .. } | Action::Draw { .. } | Action::Drink { .. } => true,
        Action::Attack(attack) => attack.elapsed < attack.strike,
        _ => false,
    }
}

/// The striker after the verdict: parried, it staggers open to the riposte; landing or guarded, its lock takes the
/// fighter it struck.
#[must_use]
pub fn answered(striker: &Fighter, defender: FighterId, verdict: &Verdict) -> Fighter {
    let mut next = *striker;
    match verdict {
        // A fell under way since the striker swung runs its course.
        Verdict::Parried if next.felled() => {}
        Verdict::Parried => next.action = Action::Staggered { left: PARRIED, cause: Cause::Parried },
        // A blow that lands on several leaves the lock where it was; a lock takes the one struck only if it had none.
        Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. } => {
            next.target = next.target.or(Some(defender));
        }
        Verdict::Dodged { .. } => {}
    }
    next
}

/// A foe whose telegraphed blow found no one: overreached for its shape's punish (longer for iron, longer again when
/// it was dodged perfectly), taking more, and staggered by the first blow landed.
#[must_use]
pub fn overreached(foe: &Fighter, telegraph: &Telegraph, perfectly_dodged: bool) -> Fighter {
    let punish = crate::ticks(numbers(telegraph.shape).punish) + if telegraph.iron { PUNISH_IRON } else { 0 };
    let punish = if perfectly_dodged { crate::ticks(f64::from(punish) / 60.0 * PUNISH_PERFECT) } else { punish };
    Fighter { action: Action::Overreach { left: punish }, punished: punish, ..*foe }
}
