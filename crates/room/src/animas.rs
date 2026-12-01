//! The three Animas once cast, each going with its caster while it lasts. Tempest holds them aloft (combat's
//! `anima.rs`), an orb leaving their raised hand every so often to follow where they aim and seek the foe nearest
//! that aim. The Sunwell's ring of light rides at their feet (`spell_steps.rs`). The Shadow Lashes stay in their hands,
//! each swing a lash's crack across the foes before them, judged as the spell. Tempest and the Lashes end with their
//! time or their caster's fall, and take the status that holds the caster with them.

use super::{CRACK, ORB, SPELL_HEIGHT, Spell, distance, enemy, feet_of, moved, touches, toward, turned};
use crate::{PlayerId, Room};
use combat::fighter::{Attack, FighterId};
use combat::sight::{bearing, off};
use combat::status::Given;
use combat::{Fighter, Status, ticks};
use movement::TICK_SECONDS;

/// An orb seeks the living foe nearest the line its caster aims along, within this of it (metres).
const SEEK_NEAR_AIM: f64 = 4.0;
/// An orb aimed at a point with no foe near it is spent on reaching it, within this (metres).
const AIM_REACHED: f64 = 1.0;
/// An orb flies at most this many times its reach's time, curving after the aim.
const ORB_REACHES: f64 = 1.5;
/// The raised hand of a Tempest's caster: this far right of its feet, ahead of them and up from them, lifted by the
/// hover, as the forge poses it (`animas.py`); and a crack's hand, this far to its side of the chest (metres).
const HAND_SIDE: f64 = 0.28;
const HAND_AHEAD: f64 = 0.55;
const HAND_UP: f64 = 1.35;
const CRACK_SIDE: f64 = 0.35;
/// A crack shows from its hand to its reach this long.
const CRACK_TICKS: u32 = 15;

/// Where a player aims, as their last input said: the crosshair's point in the world, if it named one, and the look's
/// pitch (radians, up positive).
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Aimed {
    pub mark: Option<[f64; 3]>,
    pub pitch: f64,
}

impl Aimed {
    /// An input's aim, a mark that is not all numbers taken as none.
    #[must_use]
    pub fn of(input: &combat::CombatInput) -> Aimed {
        let mark = input.mark.filter(|mark| mark.iter().all(|value| value.is_finite()));
        Aimed { mark, pitch: if input.pitch.is_finite() { input.pitch } else { 0.0 } }
    }
}

/// The casters of the Animas among `spells`.
pub(crate) fn animas_of(spells: &[Spell]) -> impl Iterator<Item = PlayerId> + '_ {
    let anima = |kind: u8| (1..=9).contains(&kind) && (kind - 1).is_multiple_of(3);
    spells.iter().filter(move |spell| anima(spell.kind)).map(|spell| spell.caster)
}

/// The raised hand of a fighter hovering `lift` metres up: at its shoulder's height, right of it and ahead along
/// its aim.
pub(crate) fn hand_of(fighter: &Fighter, lift: f64) -> [f64; 3] {
    let feet = feet_of(fighter);
    let [east, south] = [libm::sin(fighter.aim), -libm::cos(fighter.aim)];
    let [x, y] = [east * HAND_AHEAD - south * HAND_SIDE, south * HAND_AHEAD + east * HAND_SIDE];
    [feet[0] + x, feet[1] + y, feet[2] + HAND_UP + lift]
}

/// The point `from` aims at within `reach`: the crosshair's mark if it named one, else along the look.
fn aim_point(from: [f64; 3], fighter: &Fighter, aimed: Aimed, reach: f64) -> [f64; 3] {
    if let Some(mark) = aimed.mark {
        return mark;
    }
    let flat = libm::cos(aimed.pitch);
    let along = [libm::sin(fighter.aim) * flat, -libm::cos(fighter.aim) * flat, libm::sin(aimed.pitch)];
    [0, 1, 2].map(|axis| from[axis] + along[axis] * reach)
}

/// How far a point lies from the line from `from` to `to`, and whether it lies ahead of `from` along it.
fn off_line(point: [f64; 3], from: [f64; 3], to: [f64; 3]) -> (f64, bool) {
    let way = toward(from, to);
    let rel = [0, 1, 2].map(|axis| point[axis] - from[axis]);
    let along = (rel[0] * way[0] + rel[1] * way[1] + rel[2] * way[2]).clamp(0.0, distance(from, to));
    let near = [0, 1, 2].map(|axis| from[axis] + way[axis] * along);
    (distance(point, near), along > 0.0)
}

impl Room {
    /// Tempest cast: its caster aloft for its time, its storm riding their raised hand.
    pub(crate) fn tempest(&mut self, storm: Spell) {
        self.give(storm.caster, Status::Tempest, Some(storm.life), Some(storm.caster));
        self.add_spell(storm);
    }

    /// The Shadow Lashes raised: in their caster's hands for their time.
    pub(crate) fn raise_lashes(&mut self, lashes: Spell) {
        self.give(lashes.caster, Status::Lashes, Some(lashes.life), Some(lashes.caster));
        self.add_spell(lashes);
    }

    /// The status an Anima held its caster in, ended with it.
    fn let_go(&mut self, caster: PlayerId, status: Status) {
        if let Some(found) = self.players.get_mut(&caster) {
            found.fighter.statuses.held[status as usize] = Given::default();
        }
    }

    /// An Anima of the caster's still out, ended as another is cast in its place: none charges while one is out, so
    /// only an Art held unbounded (a horde's, `steps_horde.rs`) or the Test Ground's grant casts one over another.
    pub(crate) fn end_anima(&mut self, caster: PlayerId) {
        let out = |spell: &Spell| spell.caster == caster && animas_of(std::slice::from_ref(spell)).next().is_some();
        self.spells.list.retain(|spell| !out(spell));
        self.let_go(caster, Status::Tempest);
        self.let_go(caster, Status::Lashes);
    }

    /// Whether a player has an Anima out: its spell going with them, or with them as the spells began this tick's
    /// step (a kill made while they step).
    pub(crate) fn anima_out(&self, player: PlayerId) -> bool {
        self.spells.out.contains(&player) || animas_of(&self.spells.list).any(|caster| caster == player)
    }

    /// A tick of a Tempest: riding its caster's raised hand while they stay aloft and alive, and loosing an orb every
    /// so often (Pursuit's sooner) while they may act; ended, its status goes with it.
    pub(crate) fn step_tempest(&mut self, mut storm: Spell, caster: &Fighter) -> Option<Spell> {
        let def = storm.def;
        storm.at = hand_of(caster, def.hover_m);
        storm.age += 1;
        let done = storm.age >= storm.life || caster.dead() || !caster.statuses.has(Status::Tempest);
        if done {
            self.let_go(storm.caster, Status::Tempest);
            return None;
        }
        let every = storm.fragment("pursuit").map_or(def.orb_every_s, |pursuit| pursuit.orb_every_s);
        let able = !caster.staggered() && !caster.statuses.has(Status::Charge);
        if able && (storm.age - 1).is_multiple_of(ticks(every).max(1)) {
            let aimed = self.players.get(&storm.caster).map_or_else(Aimed::default, |found| found.casting.aimed);
            let sought = self.orb_seeks(storm.at, caster, aimed, def.reach);
            let target = sought.map_or_else(|| aim_point(storm.at, caster, aimed, def.reach), |(_, at)| at);
            let life = ticks(ORB_REACHES * def.reach / def.speed.max(1.0));
            let velocity = toward(storm.at, target).map(|part| part * def.speed);
            let seeks = sought.map(|(id, _)| id);
            let orb = Spell { kind: ORB, age: 0, life, radius: 0.0, velocity, seeks, from: storm.at, ..storm.clone() };
            self.add_spell(orb);
        }
        Some(storm)
    }

    /// The foe an orb from `from` makes for, with its chest: the living one nearest the line its caster aims along,
    /// within `SEEK_NEAR_AIM` of it and ahead.
    fn orb_seeks(&self, from: [f64; 3], caster: &Fighter, aimed: Aimed, reach: f64) -> Option<(FighterId, [f64; 3])> {
        self.sought_along(from, aim_point(from, caster, aimed, reach), SEEK_NEAR_AIM, reach)
    }

    /// The living foe of a faction a seeking spell from `from` makes for, with its chest: the one nearest the line on
    /// to `to`, within `near` of it and ahead, within `reach` of `from`; never one the Arts pass by (`arts_pass_by`),
    /// nor one across a boss's ring.
    pub(crate) fn sought_along(
        &self,
        from: [f64; 3],
        to: [f64; 3],
        near: f64,
        reach: f64,
    ) -> Option<(FighterId, [f64; 3])> {
        let sought = |id: FighterId, foe: &Fighter| {
            enemy(foe)
                && !self.arts_pass_by(id)
                && !self.untouched(id)
                && self.reaches(from, &foe.body, reach, f64::INFINITY)
        };
        let close = self.foes.iter().filter(|(id, foe)| sought(**id, &foe.fighter)).filter_map(|(id, foe)| {
            let chest = foe.fighter.chest();
            let (apart, ahead) = off_line(chest, from, to);
            (ahead && apart <= near && distance(from, chest) <= reach).then_some((*id, chest, apart))
        });
        close.min_by(|first, second| first.2.total_cmp(&second.2)).map(|(id, chest, _)| (id, chest))
    }

    /// An orb: turning, as fast as it may, toward the foe nearest where its caster aims now or the point they aim at,
    /// and spent on the first foe it touches, on reaching a point with no foe, or at its time.
    pub(crate) fn step_orb(&mut self, mut orb: Spell, caster: &Fighter) -> Option<Spell> {
        let def = orb.def;
        let aimed = self.players.get(&orb.caster).map_or_else(Aimed::default, |found| found.casting.aimed);
        let seeks = self.orb_seeks(orb.at, caster, aimed, def.reach);
        let target = seeks.map_or_else(|| aim_point(orb.from, caster, aimed, def.reach), |(_, at)| at);
        orb.seeks = seeks.map(|(id, _)| id);
        if orb.seeks.is_none() && distance(orb.at, target) <= AIM_REACHED {
            return None;
        }
        let way = turned(toward([0.0; 3], orb.velocity), toward(orb.at, target), def.turn_per_s * TICK_SECONDS);
        orb.velocity = way.map(|part| part * def.speed);
        orb.at = moved(orb.at, orb.velocity);
        if self.break_at(orb.caster, orb.at, super::STRIKE_REACH) {
            return None;
        }
        let struck = self
            .foes
            .iter()
            .find(|(id, foe)| enemy(&foe.fighter) && !self.untouched(**id) && touches(orb.at, &foe.fighter));
        if let Some(foe) = struck.map(|(id, _)| *id) {
            self.spell_strikes(&orb, foe, orb.at, def.damage);
            return None;
        }
        orb.age += 1;
        (orb.age < orb.life).then_some(orb)
    }

    /// A tick of the Shadow Lashes: riding their caster's chest while they hold them and live; ended, the status goes.
    pub(crate) fn step_lashes(&mut self, mut lashes: Spell, caster: &Fighter) -> Option<Spell> {
        lashes.at = caster.chest();
        lashes.age += 1;
        if lashes.age >= lashes.life || caster.dead() || !caster.statuses.has(Status::Lashes) {
            self.let_go(lashes.caster, Status::Lashes);
            return None;
        }
        Some(lashes)
    }

    /// A lash's crack, its blow landing: every living foe before the caster within its reach and cone struck as the
    /// Shadow Lashes, Exposed, and healing the caster its share of what it took (all with Hunger); what breaks there
    /// breaks; and the crack shown from its hand to its reach, at the first foe it struck.
    pub(crate) fn crack(&mut self, caster: PlayerId, fighter: &Fighter, attack: &Attack) {
        let lashes = self.spells.list.iter().find(|spell| spell.caster == caster && spell.def.key == "shadowLashes");
        let Some(lash) = lashes.cloned() else { return };
        let (def, feet, chest) = (lash.def, feet_of(fighter), fighter.chest());
        let half = def.cone_degrees.to_radians() / 2.0;
        self.break_near(caster, feet, (def.reach, SPELL_HEIGHT), Some((fighter.aim, half)));
        let mut first = None;
        for foe in self.foes_near(feet, def.reach, SPELL_HEIGHT) {
            let Some(body) = self.foes.get(&foe).map(|found| found.fighter.body) else { continue };
            if off(fighter.aim, bearing([feet[0], feet[1]], [body.x, body.y])) > half {
                continue;
            }
            let Some(took) = self.spell_strikes(&lash, foe, feet, def.damage) else { continue };
            first = first.or(Some(foe));
            self.give(foe, Status::Expose, Some(lash.last(Status::Expose.ticks())), Some(caster));
            let share = lash.fragment("hunger").map_or(def.heal_share, |hunger| hunger.heal_share);
            self.heal(caster, took * share);
        }
        let [east, south] = [libm::sin(fighter.aim), -libm::cos(fighter.aim)];
        let side = if attack.left_hand { -CRACK_SIDE } else { CRACK_SIDE };
        let hand = [chest[0] - south * side, chest[1] + east * side, chest[2]];
        let heads = [feet[0] + east * def.reach, feet[1] + south * def.reach, chest[2]];
        let shown =
            Spell { kind: CRACK, at: hand, heads: Some(heads), seeks: first, age: 0, life: CRACK_TICKS, ..lash };
        self.add_spell(Spell { radius: def.reach, ..shown });
    }

    /// The Shadow Lashes kept longer for a kill (Dread), by its seconds at the Core and lasting they were cast with,
    /// their status with them.
    pub(crate) fn keep_lashes_longer(&mut self, player: PlayerId, kept: &mut [Spell]) {
        let lashes = kept.iter_mut().filter(|spell| spell.caster == player && spell.def.key == "shadowLashes");
        for lashes in lashes.filter(|spell| spell.kind != CRACK) {
            lashes.life += lashes.fragment("dread").map_or(0, |dread| lashes.last(ticks(dread.more_s)));
            let left = lashes.life.saturating_sub(lashes.age);
            self.give(player, Status::Lashes, Some(left), Some(player));
        }
    }
}
