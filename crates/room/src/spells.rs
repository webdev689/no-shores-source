//! The Arts' nine spells in the room, cast by players alone: each as `content/arts/arts.json` has it, changed by the
//! fragments in the caster's Core, striking foes in its Art's element with the power of the caster's best worn weapon,
//! its blows weighed and its kills paid as a weapon's are. A spell that lasts or moves is an entity the snapshot sends
//! every player: each Anima going with its caster (`animas.rs`), Tempest's orbs and the lashes' cracks, the Dawnflare
//! and Dusk Daggers' ring; one that acts at once (Quicken, Arc Lash, Mend, Vanish) shows as one for half a second, so
//! every screen can draw it.

use crate::arts::{Cast, spell_power};
use crate::judging::How;
use crate::power::Loosed;
use crate::{PlayerId, Room, standing_on};
use combat::fighter::{Action, FighterId};
use combat::judge::Blow;
use combat::sight::{bearing, off};
use combat::tuning::{BODY_HEIGHT, BODY_RADIUS, DODGE_LIFT};
use combat::{BlowKind, Fighter, Status, Trim, Verdict, ticks};
use gear::arts::{CORE_SLOTS, FragmentDef, SpellDef, arts, held_fragment};
use movement::{Body, Mode, TICK_SECONDS, TUNING};

/// A Tempest's orb and a lash's crack, beside the nine spells' own numbers (1 Tempest to 9 Vanish).
pub const ORB: u8 = 10;
pub const CRACK: u8 = 11;
/// How long a spell that acts at once shows: half a second.
const FLASH_TICKS: u32 = 30;
/// How far behind the caster the Dawnflare sets out, so it strafes past them (metres).
const FLARE_BEHIND: f64 = 3.0;
/// How far past a body's side, and above and below it, an orb strikes it (metres).
const STRIKE_REACH: f64 = 0.25;
/// How far above or below its foe's feet a spell along the ground (a cone, a ring, a flight) still reaches it.
pub(crate) const SPELL_HEIGHT: f64 = 2.0;
/// A body slower than this rolls back, as one standing still does (m/s).
const STILL: f64 = 0.1;

/// A spell in the room: its number, its kind (its spell's number, `ORB` or `CRACK`), its caster, its Art and spell,
/// where it is and its velocity (m/s, for what flies), where it heads and the foe it seeks, the ticks it has lasted of
/// its life, how far it reaches, where it set off, the foes it struck on this pass, and its caster's Art's shares as
/// it was cast (`Character::art_shares`): of its healing, and of how long it and what it gives last.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Spell {
    pub id: u32,
    pub kind: u8,
    pub caster: PlayerId,
    pub art: u8,
    pub def: &'static SpellDef,
    pub at: [f64; 3],
    pub velocity: [f64; 3],
    pub heads: Option<[f64; 3]>,
    pub seeks: Option<FighterId>,
    pub age: u32,
    pub life: u32,
    pub radius: f64,
    pub from: [f64; 3],
    pub struck: Vec<FighterId>,
    pub shares: (f64, f64),
    /// The casting Art's Core as it was cast: what it set after changes nothing already out.
    pub core: [Option<u8>; CORE_SLOTS],
}

impl Spell {
    fn new(kind: u8, caster: PlayerId, art: u8, def: &'static SpellDef, at: [f64; 3], life: u32, radius: f64) -> Self {
        let (velocity, heads, seeks, struck) = ([0.0; 3], None, None, Vec::new());
        Spell {
            id: 0,
            kind,
            caster,
            art,
            def,
            at,
            velocity,
            heads,
            seeks,
            age: 0,
            life,
            radius,
            from: at,
            struck,
            shares: (1.0, 1.0),
            core: [None; CORE_SLOTS],
        }
    }

    /// A fragment of its Art, by its key, if the Core it was cast with holds it.
    pub(crate) fn fragment(&self, key: &str) -> Option<&'static FragmentDef> {
        held_fragment(self.art, self.core, key)
    }

    /// `ticks` weighed by the lasting share its Art held as it was cast.
    pub(crate) fn last(&self, ticks: u32) -> u32 {
        combat::ticks(f64::from(ticks) / 60.0 * self.shares.1)
    }
}

/// The room's spells, the number the next takes, the players whose Shadow Lashes a kill keeps longer this tick (Dread),
/// the casters with an Anima out as the spells began this tick's step, each Linked fighter's healing share from the
/// Sunwell that Linked it, each account's Arts as it left, with the Art it wore and the tick it left
/// (`arts::keep_casting`), the tick of each caster's last Tempest beat, the Shadow Lashes each crack under way was
/// begun under (`animas.rs`), the players the story's Storm owes a full Anima once theirs ends (`story.rs`), and those
/// a horde held their Art unbounded for last tick (`arts.rs`).
#[derive(Clone, Debug, Default, PartialEq)]
pub(crate) struct Spells {
    pub list: Vec<Spell>,
    next: u32,
    kept_longer: Vec<PlayerId>,
    out: Vec<PlayerId>,
    pub linked: std::collections::BTreeMap<FighterId, f64>,
    pub kept: std::collections::BTreeMap<String, (crate::Casting, u8, u64)>,
    pub beats: std::collections::BTreeMap<PlayerId, u64>,
    cracking: std::collections::BTreeMap<PlayerId, Spell>,
    pub owed: std::collections::BTreeSet<PlayerId>,
    pub lent: std::collections::BTreeSet<PlayerId>,
}

/// A spell as every player sees it: its number, its kind (1 Tempest to 9 Vanish's veil, 10 a Tempest's orb, 11 a lash's
/// crack), its caster, its Art, where it is, where it heads (a Dawnflare's end, Arc Lash's or a crack's reach ahead, an
/// orb's place a second on at its velocity, so the page can steer its player's own on),
/// the foe it seeks or the struck foe nearest a crack's aim, the ticks it has lasted of its life, and how far it
/// reaches (a ring's or a well's radius, a cone's or a crack's length).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SpellSeen {
    pub id: u32,
    pub kind: u8,
    pub caster: PlayerId,
    pub art: u8,
    pub at: [f64; 3],
    pub heads: Option<[f64; 3]>,
    pub seeks: Option<FighterId>,
    pub age: u32,
    pub life: u32,
    pub radius: f64,
}

pub(crate) fn distance(from: [f64; 3], to: [f64; 3]) -> f64 {
    let [east, south, up] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    (east * east + south * south + up * up).sqrt()
}

/// The way from one point to another, as a unit; none for one on the other.
fn toward(from: [f64; 3], to: [f64; 3]) -> [f64; 3] {
    let length = distance(from, to);
    if length < 1e-9 { [0.0; 3] } else { [0, 1, 2].map(|axis| (to[axis] - from[axis]) / length) }
}

/// `way` turned toward `wanted` (both units) by `most` radians at most.
fn turned(way: [f64; 3], wanted: [f64; 3], most: f64) -> [f64; 3] {
    let dot = (way[0] * wanted[0] + way[1] * wanted[1] + way[2] * wanted[2]).clamp(-1.0, 1.0);
    if libm::acos(dot) <= most {
        return wanted;
    }
    let across = toward([0.0; 3], [0, 1, 2].map(|axis| wanted[axis] - way[axis] * dot));
    [0, 1, 2].map(|axis| way[axis] * libm::cos(most) + across[axis] * libm::sin(most))
}

/// A point moved a tick at `velocity`.
fn moved(at: [f64; 3], velocity: [f64; 3]) -> [f64; 3] {
    moved_by(at, velocity, TICK_SECONDS)
}

/// A point moved `seconds` at `velocity`.
pub(crate) fn moved_by(at: [f64; 3], velocity: [f64; 3], seconds: f64) -> [f64; 3] {
    [0, 1, 2].map(|axis| at[axis] + velocity[axis] * seconds)
}

/// Whether a point flying through the room strikes a fighter's body.
fn touches(at: [f64; 3], fighter: &Fighter) -> bool {
    orb_touches(at, feet_of(fighter))
}

/// Whether a point flying through the room strikes a body whose feet stand at `feet`: the room's own test, which the
/// page asks of the player's own orbs too.
#[must_use]
pub fn orb_touches(at: [f64; 3], feet: [f64; 3]) -> bool {
    libm::hypot(at[0] - feet[0], at[1] - feet[1]) <= BODY_RADIUS + STRIKE_REACH
        && (feet[2] - STRIKE_REACH..=feet[2] + BODY_HEIGHT + STRIKE_REACH).contains(&at[2])
}

/// Where a fighter's feet stand: its body's x, y and z.
pub(crate) fn feet_of(fighter: &Fighter) -> [f64; 3] {
    [fighter.body.x, fighter.body.y, fighter.body.z]
}

/// Where a fighter's aim points across the ground, as a unit.
fn ahead_of(fighter: &Fighter) -> [f64; 2] {
    [libm::sin(fighter.aim), -libm::cos(fighter.aim)]
}

impl Room {
    /// Every spell.
    pub fn spells_seen(&self) -> impl Iterator<Item = SpellSeen> + '_ {
        self.spells.list.iter().map(|spell| SpellSeen {
            id: spell.id,
            kind: spell.kind,
            caster: spell.caster,
            art: spell.art,
            at: spell.at,
            heads: if spell.kind == ORB { Some(moved_by(spell.at, spell.velocity, 1.0)) } else { spell.heads },
            seeks: spell.seeks,
            age: spell.age,
            life: spell.life,
            radius: spell.radius,
        })
    }

    pub(crate) fn add_spell(&mut self, spell: Spell) {
        self.spells.next = self.spells.next.wrapping_add(1).max(1);
        self.spells.list.push(Spell { id: self.spells.next, ..spell });
    }

    /// A fragment in a player's worn Core, by its key; none in a room without Arts. Every fragment the room plays is
    /// read through this.
    pub(crate) fn core(&self, player: PlayerId, key: &str) -> Option<&'static FragmentDef> {
        self.players.get(&player).filter(|_| self.arts).and_then(|found| found.character.fragment(key))
    }

    /// The living foes within `radius` of `at` across the ground and `height` above or below it, on its side of a
    /// boss's ring (`reaches`): a player's spell never touches an ally on their side.
    pub(crate) fn foes_near(&self, at: [f64; 3], radius: f64, height: f64) -> Vec<FighterId> {
        let near = |body: &Body| self.reaches(at, body, radius, height);
        let living = self.foes.iter().filter(|(id, foe)| enemy(&foe.fighter) && !self.untouched(**id));
        living.filter(|(_, foe)| near(&foe.fighter.body)).map(|(id, _)| *id).collect()
    }

    /// The living players within `radius` of `at`, across and up, on its side of a boss's ring; one dead past the
    /// section's edge is not living.
    pub(crate) fn players_near(&self, at: [f64; 3], radius: f64) -> Vec<PlayerId> {
        let near = |body: &Body| self.reaches(at, body, radius, radius);
        let fallen = |found: &crate::players::Player| matches!(found.standing, crate::Standing::Dead { .. });
        let living = self.players.iter().filter(|(_, found)| !found.fighter.dead() && !fallen(found));
        living.filter(|(_, found)| near(&found.fighter.body)).map(|(id, _)| *id).collect()
    }

    /// Heals a living player by `amount` as heals are slowed now: answers the health it gave.
    pub(crate) fn heal(&mut self, player: PlayerId, amount: f64) -> f64 {
        let amount = amount * self.heal_times();
        let Some(found) = self.players.get_mut(&player).filter(|found| !found.fighter.dead()) else { return 0.0 };
        let fighter = &mut found.fighter;
        let before = fighter.health;
        fighter.health = (fighter.health + amount).min(fighter.health_max);
        fighter.health - before
    }

    /// A spell's blow on a living foe from `from`, `damage` before power: its share by its Art's level at the cast, in
    /// its Art's element, by the caster's best weapon's Attack, judged against the foe as it stands and settled as a
    /// weapon's blow is; none on a foe across a boss's ring from its caster. Answers the health it took.
    pub(crate) fn spell_strikes(&mut self, spell: &Spell, foe: FighterId, from: [f64; 3], damage: f64) -> Option<f64> {
        if self.spell_passes_by(spell.caster, foe) {
            return None;
        }
        let found = self.players.get(&spell.caster)?;
        let (attack, hand) = spell_power(&found.character);
        // The level of the Art that cast it, as it was cast, whatever is worn or risen since.
        let damage = damage * spell.shares.0;
        let then = self.foes.get(&foe).map(|foe| foe.fighter).filter(|then| !then.dead())?;
        let element = arts().art(spell.art).and_then(|art| gear::Element::from_number(art.element));
        let blow = Blow {
            striker: spell.caster,
            kind: BlowKind::Spell(spell.kind),
            from: [from[0], from[1]],
            damage: damage * self.spell_times(spell.art),
            grace: 0.0,
            guard: 0.0,
            parryable: false,
            blockable: false,
            knocks_down: false,
            through: 1.0,
            stagger: 1.0,
            element: 0,
            crit: false,
        };
        let blow = self.empower_as(
            blow,
            foe,
            Some(Loosed {
                attack,
                element,
                trim: Trim::PLAIN,
                aimed: false,
                item: None,
                veiled: false,
                linked: false,
                crit: false,
            }),
        );
        // A dodge passes a spell whole: none of its harm, nor the status it would give.
        if matches!(self.judge_now(&blow, How::Spell, foe, &then, Some(hand)), Some(Verdict::Dodged { .. })) {
            return None;
        }
        Some((then.health - self.foes.get(&foe).map_or(then.health, |foe| foe.fighter.health)).max(0.0))
    }

    /// Whether a player's spell strikes nothing of a foe: one the Arts pass by (`arts_pass_by`), or one across a boss's
    /// ring from its caster.
    pub(crate) fn spell_passes_by(&self, caster: PlayerId, foe: FighterId) -> bool {
        self.arts_pass_by(foe) || self.ring_parts_fighters(caster, foe)
    }

    /// Lets a cast go: what its spell does at once, and the entity it leaves.
    pub(crate) fn cast_spell(&mut self, caster: PlayerId, cast: Cast) {
        let Some(fighter) = self.players.get(&caster).map(|found| found.fighter) else { return };
        let Some(art) = arts().art(cast.art()) else { return };
        let Some(def) = art.spell(cast.ability()) else { return };
        // Casting is attacking, which ends the veil (Vanish's veil is what it casts) and the grace of one stood again.
        if let Some(found) = self.players.get_mut(&caster) {
            found.graced = 0;
            self.landing_struck.insert(caster);
            if def.key != "vanish" {
                found.fighter.statuses.unveil();
            }
        }
        let (feet, chest, ahead) = (feet_of(&fighter), fighter.chest(), ahead_of(&fighter));
        // The Art's level: its share of the healing given, and of how long the spell and the buffs it gives last.
        let shares = self.players.get(&caster).map_or((1.0, 1.0), |found| found.character.art_shares(art.id));
        let core = self.players.get(&caster).map_or([None; CORE_SLOTS], |found| found.character.core_of(art.id));
        let held = |key: &str| held_fragment(art.id, core, key);
        let (power, lasting) = shares;
        let made =
            |at, life, radius| Spell { shares, core, ..Spell::new(cast.spell, caster, art.id, def, at, life, radius) };
        if cast.ability() == 0 {
            self.end_anima(caster);
        }
        let last = |ticks: u32| combat::ticks(f64::from(ticks) / 60.0 * lasting);
        match def.key.as_str() {
            "tempest" => self.tempest(made(animas::hand_of(&fighter, def.hover_m), last(ticks(def.life_s)), def.reach)),
            "quicken" => {
                let gale = held("gale");
                let radius = gale.map_or(def.radius, |gale| gale.radius);
                let lasts = last(Status::Haste.ticks() + gale.map_or(0, |gale| ticks(gale.more_s)));
                for player in self.players_near(feet, radius) {
                    self.give(player, Status::Haste, Some(lasts), Some(caster));
                }
                if held("momentum").is_some() {
                    self.give(caster, Status::Crit, Some(lasts), Some(caster));
                }
                self.add_spell(made(feet, FLASH_TICKS, radius));
            }
            "arcLash" => {
                let lash = made(chest, FLASH_TICKS, def.reach);
                self.arc_lash(&lash, &fighter);
                let heads = [feet[0] + ahead[0] * def.reach, feet[1] + ahead[1] * def.reach, chest[2]];
                self.add_spell(Spell { heads: Some(heads), ..lash });
            }
            "sunwell" => {
                let radiance = held("radiance");
                let radius = def.radius + radiance.map_or(0.0, |more| more.more_radius);
                let life = last(ticks(def.life_s + radiance.map_or(0.0, |more| more.more_s)));
                self.add_spell(made(feet, life, radius));
            }
            "mend" => {
                self.heal(caster, def.heal * power);
                let mercy = held("mercy");
                for player in mercy.map_or_else(Vec::new, |mercy| self.players_near(feet, mercy.radius)) {
                    if player != caster {
                        self.heal(player, def.heal * power * mercy.map_or(0.0, |mercy| mercy.heal_share));
                    }
                }
                if held("resolve").is_some() {
                    self.give(caster, Status::Crit, Some(last(Status::Crit.ticks())), Some(caster));
                }
                self.add_spell(made(feet, FLASH_TICKS, mercy.map_or(0.0, |mercy| mercy.radius)));
            }
            "dawnflare" => {
                let speed = if def.flight_s > 0.0 { def.length / def.flight_s } else { 0.0 };
                let start = [chest[0] - ahead[0] * FLARE_BEHIND, chest[1] - ahead[1] * FLARE_BEHIND, chest[2]];
                let heads = [start[0] + ahead[0] * def.length, start[1] + ahead[1] * def.length, chest[2]];
                let passes = 1 + u32::from(held("wings").is_some());
                let flare = made(start, ticks(def.flight_s) * passes, def.width);
                let velocity = [ahead[0] * speed, ahead[1] * speed, 0.0];
                self.add_spell(Spell { velocity, heads: Some(heads), ..flare });
            }
            "shadowLashes" => self.raise_lashes(made(chest, last(ticks(def.life_s)), def.reach)),
            "duskDaggers" => {
                let blades = held("blades");
                let at = self.daggers_at(feet, cast.aim, def.reach);
                let radius = def.radius + blades.map_or(0.0, |blades| blades.more_radius);
                let life = last(ticks(def.life_s + blades.map_or(0.0, |blades| blades.more_s)));
                self.add_spell(made(at, life, radius));
            }
            "vanish" => {
                self.vanish(caster, def.roll);
                let night = held("night").map_or(0, |night| ticks(night.more_s));
                let veil = Some(last(Status::Veiled.ticks() + night));
                self.give(caster, Status::Veiled, veil, Some(caster));
                self.add_spell(made(feet, FLASH_TICKS, def.roll));
            }
            _ => {}
        }
    }

    /// Arc Lash: each foe in the cone ahead struck, then Charged (half as long again with Conduction), for its rank's
    /// time weighed by the lasting.
    fn arc_lash(&mut self, lash: &Spell, caster: &Fighter) {
        let (def, feet) = (lash.def, feet_of(caster));
        let half = def.cone_degrees.to_radians() / 2.0;
        let longer = lash.fragment("conduction").map_or(1.0, |conduction| conduction.charge_times);
        self.break_near(lash.caster, feet, (def.reach, SPELL_HEIGHT), Some((caster.aim, half)));
        for foe in self.foes_near(feet, def.reach, SPELL_HEIGHT) {
            let Some(body) = self.foes.get(&foe).map(|found| found.fighter.body) else { continue };
            if off(caster.aim, bearing([feet[0], feet[1]], [body.x, body.y])) > half {
                continue;
            }
            if self.spell_strikes(lash, foe, feet, def.damage).is_none() {
                continue;
            }
            let lasts = ticks(f64::from(self.lasts(foe, Status::Charge)) * longer * lash.shares.1 * TICK_SECONDS);
            self.give(foe, Status::Charge, Some(lasts), Some(lash.caster));
        }
    }

    /// Where Dusk Daggers whirl: where they were aimed, drawn in to their reach, on the ground there once drawn in;
    /// at the caster's feet with no aim.
    pub(crate) fn daggers_at(&self, feet: [f64; 3], aim: Option<[f64; 3]>, reach: f64) -> [f64; 3] {
        let Some(wanted) = aim else { return feet };
        let far = libm::hypot(wanted[0] - feet[0], wanted[1] - feet[1]);
        // Within reach the ring lies where it was aimed, but always on the ground: the page's height is not taken.
        let share = if far <= reach { 1.0 } else { reach / far };
        let [x, y] = [0, 1].map(|axis| feet[axis] + (wanted[axis] - feet[axis]) * share);
        // Under the caster's own height, never another storey's ground; up a flight, none is under it: its slope.
        let under = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, feet[2]);
        let up = under > feet[2] + movement::TUNING.step;
        [x, y, if up { standing_on(&self.floor, &self.blocks, x, y).z } else { under }]
    }

    /// Vanish's roll: a dodge's hop `roll` metres the way the caster moves, back with no way, on the ground only;
    /// whatever its end, a crit out of the veil may give back its cooldown (Hunt).
    fn vanish(&mut self, caster: PlayerId, roll: f64) {
        let Some(found) = self.players.get_mut(&caster) else { return };
        found.casting.hunting = true;
        let fighter = &mut found.fighter;
        // Only where a dodge could start: elsewhere (a dodge, an early flinch, a reload, aloft in a Tempest) the veil
        // falls without the roll and what the caster was doing runs on.
        let held = fighter.body.mode != Mode::Ground || combat::anima::aloft(fighter);
        if held || !combat::step::dodge_leaves(&fighter.action) {
            return;
        }
        let moving = libm::hypot(fighter.body.vx, fighter.body.vy);
        let [east, south] = ahead_of(fighter);
        let way = if moving > STILL { [fighter.body.vx / moving, fighter.body.vy / moving] } else { [-east, -south] };
        // A hop rising at the dodge's lift lands after 2 lift / gravity seconds, so this speed covers `roll`.
        let speed = roll * TUNING.gravity / (2.0 * DODGE_LIFT);
        let (vx, vy) = (way[0] * speed, way[1] * speed);
        fighter.body = Body {
            mode: Mode::Air,
            vx,
            vy,
            vz: DODGE_LIFT,
            grounded: 0.0,
            crouched: false,
            moving: true,
            ..fighter.body
        };
        fighter.action = Action::Dodge { elapsed: 0, toward: way };
    }
}

/// Whether a foe of the room is one a player's spell may strike: alive, and of a faction, not on the players' side.
fn enemy(fighter: &Fighter) -> bool {
    !fighter.dead() && !fighter.side.is_players()
}

#[path = "spell_steps.rs"]
mod spell_steps;

#[path = "animas.rs"]
mod animas;
pub use animas::{Aimed, OrbFlight, loose_orb, raised_hand, steer_orb};
