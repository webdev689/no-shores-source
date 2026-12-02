//! The three Animas once cast, each going with its caster while it lasts. Tempest holds them aloft (combat's
//! `anima.rs`), an orb leaving their raised hand every so often to follow where they aim and seek the foe nearest
//! that aim. The Sunwell's ring of light rides at their feet (`spell_steps.rs`). The Shadow Lashes stay in their hands,
//! each swing a lash's crack across the foes before them, judged as the spell. Tempest and the Lashes end with their
//! time or their caster's fall, and take the status that holds the caster with them.

use super::{CRACK, ORB, SPELL_HEIGHT, Spell, distance, enemy, feet_of, moved, touches, toward, turned};
use crate::{PlayerId, Room};
use combat::fighter::{Action, Attack, FighterId};
use combat::sight::{bearing, off};
use combat::status::Given;
use combat::{Fighter, Status, ticks};
use core::f64::consts::FRAC_PI_4;
use movement::TICK_SECONDS;

/// An orb seeks the living foe nearest the line its caster aims along, within this of it (metres).
const SEEK_NEAR_AIM: f64 = 4.0;
/// An orb aimed at a point with no foe near it is spent on reaching it, within this (metres).
const AIM_REACHED: f64 = 1.0;
/// The raised hand of a Tempest's caster, right of its feet, ahead of them and up from them before the hover lifts it,
/// as the forge's `hover` move poses it (metres).
const RAISED_HAND: [f64; 3] = [0.28, 0.55, 1.35];
/// A crack's right fist as its blow lands, as the forge's `lashr` move and the page's third crack key hold it; the
/// left's is its mirror (metres: right, ahead, up from the feet).
const CRACK_HAND: [f64; 3] = [0.24, 0.62, 1.38];
/// The Animas that hold their caster's hands, by their spells' numbers: Tempest and the Shadow Lashes.
pub(crate) const HANDS: [u8; 2] = [1, 7];
/// A crack shows from its hand to its reach this long.
const CRACK_TICKS: u32 = 15;
/// The crosshair's mark is taken only this near the look, across the ground (radians): a changed page cannot steer
/// orbs far off the way its figure faces.
const MARK_ARC: f64 = FRAC_PI_4;

/// Where a player aims, as their last input said: the crosshair's point in the world, if it named one, and the look's
/// pitch (radians, up positive).
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Aimed {
    pub mark: Option<[f64; 3]>,
    pub pitch: f64,
}

impl Aimed {
    /// An input's aim, cleaned as the fighter's step cleans it (`combat::step::clean`): a mark that is not all numbers
    /// taken as none, and the pitch held within a quarter turn up or down.
    #[must_use]
    pub fn of(input: &combat::CombatInput) -> Aimed {
        let clean = combat::step::clean(&combat::Intent { combat: *input, ..combat::Intent::default() }, 0.0).combat;
        Aimed { mark: clean.mark, pitch: clean.pitch }
    }
}

/// The casters of the Animas among `spells`.
pub(crate) fn animas_of(spells: &[Spell]) -> impl Iterator<Item = PlayerId> + '_ {
    let anima = |kind: u8| (1..=9).contains(&kind) && (kind - 1).is_multiple_of(3);
    spells.iter().filter(move |spell| anima(spell.kind)).map(|spell| spell.caster)
}

/// A point in a fighter's body space laid in the world: `[right, ahead, up]` from its feet, facing its aim.
fn in_body(fighter: &Fighter, [right, ahead, up]: [f64; 3]) -> [f64; 3] {
    let feet = feet_of(fighter);
    let [east, south] = [libm::sin(fighter.aim), -libm::cos(fighter.aim)];
    [feet[0] + east * ahead - south * right, feet[1] + south * ahead + east * right, feet[2] + up]
}

/// The raised hand of a fighter hovering `lift` metres up: at its shoulder's height, right of it and ahead along
/// its aim.
pub(crate) fn hand_of(fighter: &Fighter, lift: f64) -> [f64; 3] {
    let [right, ahead, up] = RAISED_HAND;
    in_body(fighter, [right, ahead, up + lift])
}

/// The point `from` aims at within `reach`: the crosshair's mark if it named one within `reach` of `from` and within
/// `MARK_ARC` of the look across the ground, else the point `reach` along the look.
fn aim_point(from: [f64; 3], fighter: &Fighter, aimed: Aimed, reach: f64) -> [f64; 3] {
    let [east, south] = [libm::sin(fighter.aim), -libm::cos(fighter.aim)];
    let near_look = |mark: &[f64; 3]| off(fighter.aim, bearing([from[0], from[1]], [mark[0], mark[1]])) <= MARK_ARC;
    if let Some(mark) = aimed.mark.filter(|mark| distance(from, *mark) <= reach && near_look(mark)) {
        return mark;
    }
    let flat = libm::cos(aimed.pitch);
    let along = [east * flat, south * flat, libm::sin(aimed.pitch)];
    [0, 1, 2].map(|axis| from[axis] + along[axis] * reach)
}

/// How far a point lies from the line from `from` to `to`, and whether it lies ahead of `from` along it.
fn off_line(point: [f64; 3], from: [f64; 3], to: [f64; 3]) -> (f64, bool) {
    let way = toward(from, to);
    let offset = [0, 1, 2].map(|axis| point[axis] - from[axis]);
    let along = (offset[0] * way[0] + offset[1] * way[1] + offset[2] * way[2]).clamp(0.0, distance(from, to));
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
    /// only an Art held unbounded (a horde's, `steps_horde.rs`) casts one over another.
    pub(crate) fn end_anima(&mut self, caster: PlayerId) {
        self.end_animas(caster, |_| true);
    }

    /// Tempest or the Shadow Lashes, if the caster has one out, let go as their hands are wanted (the Lodestone taken
    /// up): their spell and its status end, as a recast's replacing does; the Sunwell, which leaves the hands free,
    /// stays.
    pub(crate) fn free_hands(&mut self, caster: PlayerId) {
        self.end_animas(caster, |kind| HANDS.contains(&kind));
    }

    /// The caster's Animas of the kinds `which` takes ended, and the statuses Tempest and the Lashes held them in.
    fn end_animas(&mut self, caster: PlayerId, which: impl Fn(u8) -> bool) {
        let out = |spell: &Spell| {
            spell.caster == caster && which(spell.kind) && animas_of(std::slice::from_ref(spell)).next().is_some()
        };
        self.spells.list.retain(|spell| !out(spell));
        self.let_go(caster, Status::Tempest);
        self.let_go(caster, Status::Lashes);
    }

    /// Whether a player has an Anima out: its spell going with them, or with them as the spells began this tick's
    /// step (a kill made while they step).
    pub(crate) fn anima_out(&self, player: PlayerId) -> bool {
        self.spells.out.contains(&player) || animas_of(&self.spells.list).any(|caster| caster == player)
    }

    /// Whether a cast may be released: Tempest and the Shadow Lashes take the hands, so neither is for a rider nor for
    /// the Lodestone's bearer (whose hands are the stone's); every other spell is.
    pub(crate) fn hands_free_for(&self, player: PlayerId, spell: u8) -> bool {
        let riding = self.players.get(&player).is_some_and(|found| found.mounted);
        !HANDS.contains(&spell) || !(riding || self.bears_lodestone(player))
    }

    /// A tick of a Tempest: riding its caster's raised hand while they stay aloft and `living` (neither fallen in a
    /// fight nor killed by the section), and loosing an orb on each beat (Pursuit's shorter) that finds them able to
    /// act; ended, its status goes with it. The beat is the caster's, kept from the last Tempest's, so a recast looses
    /// no orb sooner than a beat after the last.
    pub(crate) fn step_tempest(&mut self, mut storm: Spell, caster: &Fighter, living: bool) -> Option<Spell> {
        let def = storm.def;
        storm.at = hand_of(caster, def.hover_m);
        storm.age += 1;
        if storm.age >= storm.life || !living {
            self.let_go(storm.caster, Status::Tempest);
            return None;
        }
        // Its time is the spell's: the status given again from what is left, however fast the caster's inputs run.
        self.give(storm.caster, Status::Tempest, Some(storm.life - storm.age), Some(storm.caster));
        let every = storm.fragment("pursuit").map_or(def.orb_every_s, |pursuit| pursuit.orb_every_s);
        let beat = u64::from(ticks(every).max(1));
        let clock = self.clock;
        if self.spells.beats.get(&storm.caster).is_some_and(|last| clock < last + beat) {
            return Some(storm);
        }
        // A beat that finds the caster staggered or Charged passes unused.
        self.spells.beats.insert(storm.caster, clock);
        if caster.staggered() || caster.statuses.has(Status::Charge) {
            return Some(storm);
        }
        let aimed = self.players.get(&storm.caster).map_or_else(Aimed::default, |found| found.casting.aimed);
        let sought = self.orb_seeks(storm.at, caster, aimed, def.reach);
        let target = sought.map_or_else(|| aim_point(storm.at, caster, aimed, def.reach), |(_, at)| at);
        // An orb flies its reach at most, however it curves.
        let life = ticks(def.reach / def.speed.max(1.0));
        let velocity = toward(storm.at, target).map(|part| part * def.speed);
        let seeks = sought.map(|(id, _)| id);
        let orb = Spell { kind: ORB, age: 0, life, radius: 0.0, velocity, seeks, from: storm.at, ..storm.clone() };
        self.add_spell(orb);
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
        let sought = |id: FighterId, foe: &Fighter| enemy(foe) && !self.arts_pass_by(id) && !self.untouched(id);
        let close = self.foes.iter().filter(|(id, foe)| sought(**id, &foe.fighter)).filter_map(|(id, foe)| {
            let chest = foe.fighter.chest();
            let (apart, ahead) = off_line(chest, from, to);
            // The cheap test first: only a foe near the line is looked for across a boss's ring.
            let near_line = ahead && apart <= near && distance(from, chest) <= reach;
            (near_line && self.reaches(from, &foe.fighter.body, reach, f64::INFINITY)).then_some((*id, chest, apart))
        });
        close.min_by(|first, second| first.2.total_cmp(&second.2)).map(|(id, chest, _)| (id, chest))
    }

    /// An orb: turning, as fast as it may, toward the foe nearest where its caster aims now (along the line from their
    /// hand, as an orb leaving it would seek) or the point they aim at, and spent on the first foe it touches, on
    /// reaching a point with no foe, or at its time.
    pub(crate) fn step_orb(&mut self, mut orb: Spell, caster: &Fighter) -> Option<Spell> {
        let def = orb.def;
        let aimed = self.players.get(&orb.caster).map_or_else(Aimed::default, |found| found.casting.aimed);
        let hand = hand_of(caster, if combat::anima::aloft(caster) { def.hover_m } else { 0.0 });
        let seeks = self.orb_seeks(hand, caster, aimed, def.reach);
        let target = seeks.map_or_else(|| aim_point(hand, caster, aimed, def.reach), |(_, at)| at);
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
        // It flies on through a foe it would strike nothing of.
        let passes = |id: FighterId| self.untouched(id) || self.spell_passes_by(orb.caster, id);
        let struck =
            self.foes.iter().find(|(id, foe)| enemy(&foe.fighter) && !passes(**id) && touches(orb.at, &foe.fighter));
        if let Some(foe) = struck.map(|(id, _)| *id) {
            self.spell_strikes(&orb, foe, orb.at, def.damage);
            return None;
        }
        orb.age += 1;
        (orb.age < orb.life).then_some(orb)
    }

    /// A tick of the Shadow Lashes: riding their caster's chest while they hold them and are `living` (neither fallen
    /// in a fight nor killed by the section), and past their time while a crack begun under them is still swung;
    /// ended, the status goes.
    pub(crate) fn step_lashes(&mut self, mut lashes: Spell, caster: &Fighter, living: bool) -> Option<Spell> {
        lashes.at = caster.chest();
        lashes.age += 1;
        let ended = lashes.age >= lashes.life;
        // A crack begun under the lashes is shown with them until its blow lands, so they go after it.
        let cracking = matches!(caster.action, Action::Attack(_)) && self.spells.cracking.contains_key(&lashes.caster);
        // A kill this tick that Dread keeps them for, its crack's blow on their last tick or after it: they stay for
        // `keep_lashes_longer`, once every spell has stepped.
        let below_ceiling = lashes.life < 2 * lashes.last(ticks(lashes.def.life_s));
        let dread =
            lashes.fragment("dread").is_some() && below_ceiling && self.spells.kept_longer.contains(&lashes.caster);
        if !living || (ended && !cracking && !dread) {
            self.let_go(lashes.caster, Status::Lashes);
            return None;
        }
        // Their time is the spell's: the status given again from what is left, however fast the caster's inputs run.
        if !ended {
            self.give(lashes.caster, Status::Lashes, Some(lashes.life - lashes.age), Some(lashes.caster));
        }
        Some(lashes)
    }

    /// A swing begun: one begun holding the Shadow Lashes is a crack, which lands as one with the lashes it began
    /// under whatever happens to them before its blow; any other is a weapon's.
    pub(crate) fn swung(&mut self, caster: PlayerId, fighter: &Fighter) {
        let lashes = combat::anima::lashing(fighter).then(|| self.lashes_of(caster).cloned()).flatten();
        match lashes {
            Some(lash) => self.spells.cracking.insert(caster, lash),
            None => self.spells.cracking.remove(&caster),
        };
    }

    /// A player leaving: their last Tempest beat and any crack under way let go, so a room kept open for days keeps
    /// none for those gone.
    pub(crate) fn forget_hands(&mut self, player: PlayerId) {
        self.spells.beats.remove(&player);
        self.spells.cracking.remove(&player);
    }

    /// Whether the swing a fighter has under way is a crack (`swung`).
    pub(crate) fn cracking(&self, caster: PlayerId) -> bool {
        self.spells.cracking.contains_key(&caster)
    }

    /// The caster's Shadow Lashes out: the spell itself, never a crack's copy of it.
    fn lashes_of(&self, caster: PlayerId) -> Option<&Spell> {
        let lashes = |spell: &&Spell| spell.caster == caster && spell.def.key == "shadowLashes" && spell.kind != CRACK;
        self.spells.list.iter().find(lashes)
    }

    /// A lash's crack, its blow landing: every living foe before the caster within its reach and cone struck as the
    /// Shadow Lashes it began under (`swung`), or those now held for a swing begun before they took hold, Exposed, and
    /// healing the caster its share of what it took (all with Hunger); what breaks there breaks; and the crack shown
    /// from its fist to its reach, at the struck foe nearest the aim.
    pub(crate) fn crack(&mut self, caster: PlayerId, fighter: &Fighter, attack: &Attack) {
        let begun_under = self.spells.cracking.remove(&caster);
        let Some(lash) = begun_under.or_else(|| self.lashes_of(caster).cloned()) else { return };
        let (def, feet, chest) = (lash.def, feet_of(fighter), fighter.chest());
        let half = def.cone_degrees.to_radians() / 2.0;
        self.break_near(caster, feet, (def.reach, SPELL_HEIGHT), Some((fighter.aim, half)));
        // The crack is shown landing on the struck foe nearest the aim, as the caster's own page predicts it.
        let mut shown_on: Option<(FighterId, f64)> = None;
        let mut healing = 0.0;
        for foe in self.foes_near(feet, def.reach, SPELL_HEIGHT) {
            let Some(body) = self.foes.get(&foe).map(|found| found.fighter.body) else { continue };
            let angle = off(fighter.aim, bearing([feet[0], feet[1]], [body.x, body.y]));
            if angle > half {
                continue;
            }
            let Some(took) = self.spell_strikes(&lash, foe, feet, def.damage) else { continue };
            if shown_on.is_none_or(|(_, nearest)| angle < nearest) {
                shown_on = Some((foe, angle));
            }
            self.give(foe, Status::Expose, Some(lash.last(Status::Expose.ticks())), Some(caster));
            let share = lash.fragment("hunger").map_or(def.heal_share, |hunger| hunger.heal_share);
            healing += took * share;
        }
        // One heal for the crack, summed over the foes it struck, told as a spell's so the page shows it.
        let given = self.heal(caster, healing);
        if given > 0.0 {
            self.tell(crate::EventKind::Healed, Some(crate::judging::How::Spell), caster, caster, given);
        }
        let [right, ahead, up] = CRACK_HAND;
        let hand = in_body(fighter, [if attack.left_hand { -right } else { right }, ahead, up]);
        let [east, south] = [libm::sin(fighter.aim), -libm::cos(fighter.aim)];
        let heads = [feet[0] + east * def.reach, feet[1] + south * def.reach, chest[2]];
        let shown = Spell {
            kind: CRACK,
            at: hand,
            heads: Some(heads),
            seeks: shown_on.map(|(foe, _)| foe),
            age: 0,
            life: CRACK_TICKS,
            ..lash
        };
        self.add_spell(Spell { radius: def.reach, ..shown });
    }

    /// The Shadow Lashes kept longer for a kill (Dread), by its seconds at the Core and lasting they were cast with, at
    /// most to twice their own time from the cast; their status with them.
    pub(crate) fn keep_lashes_longer(&mut self, player: PlayerId, kept: &mut [Spell]) {
        let lashes = kept.iter_mut().filter(|spell| spell.caster == player && spell.def.key == "shadowLashes");
        for lashes in lashes.filter(|spell| spell.kind != CRACK) {
            let more = lashes.fragment("dread").map_or(0, |dread| lashes.last(ticks(dread.more_s)));
            let most = 2 * lashes.last(ticks(lashes.def.life_s));
            lashes.life = (lashes.life + more).min(most).max(lashes.life);
            let left = lashes.life.saturating_sub(lashes.age);
            self.give(player, Status::Lashes, Some(left), Some(player));
        }
    }
}
