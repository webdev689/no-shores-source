//! Perks in the room: the trim a player's worn traits make of combat's numbers, which their fighter carries so their
//! browser predicts it too; the perks a blow takes on as it is struck, which the room alone knows the moment of (Honed,
//! Executioner, Undertow, Exploit, Attuned, Point Blank, Long Shot, Vein Strike); those a parry, a block, a perfect
//! dodge or a kill sets off; and the verbs, the perks that give a status as a blow lands or a foe falls, with what they
//! count from blow to blow.

use crate::power::Loosed;
use crate::{PlayerId, Room};
use combat::fighter::{Action, FighterId};
use combat::judge::Blow;
use combat::{BlowKind, Status, Trim, Verdict, ticks};
use gear::{Character, Slot};

/// A shot within this of its target is point blank; past this, a long shot (metres).
const POINT_BLANK_M: f64 = 5.0;
pub(crate) const LONG_SHOT_M: f64 = 20.0;
/// Attuned's blows deal this much; Keen Eye's Crit lasts this long (seconds).
const ATTUNED_TIMES: f64 = 1.1;
/// Exploit's swings on an Exposed foe strike this much harder: a quarter, as Riposte Master's ripostes do, beside the
/// Exposed's own share. Not a crit's half again: with Exposing Strikes keeping a foe Exposed, that would be worth any
/// three other perks.
pub(crate) const EXPLOIT_TIMES: f64 = 1.25;
const KEEN_EYE_S: f64 = 4.0;
/// Exposing Strikes Exposes a foe at this many swings in a row landed on it; Shocking Rounds Charges at this many
/// shots landed.
const ROW_EXPOSES: u32 = 3;
const SHOTS_CHARGE: u32 = 5;
/// Gathering Storm Charges a foe at this many blows or shots in a row landed on it.
const ROW_CHARGES: u32 = 4;
/// Thunderhead's blows on a Charged foe, and Shared Flame's while Linked, deal this much.
const THUNDERHEAD_TIMES: f64 = 1.15;
const SHARED_FLAME_TIMES: f64 = 1.1;
/// How long Kindling's Linked, Nightfall's veil and Squall Step's Haste last (seconds).
const KINDLING_S: f64 = 6.0;
const NIGHTFALL_S: f64 = 3.0;
const SQUALL_STEP_S: f64 = 3.0;
/// Kindling Links the nearest ally within this of its striker: the reach of the Sunwell, the Art that Links allies
/// (metres).
const KINDLING_M: f64 = 10.0;
/// A Breach perk's number at its plain grade and at its Forged one, which a piece won at Hard gives (`Item::forges`).
#[derive(Clone, Copy)]
struct Graded<T> {
    plain: T,
    forged: T,
}

impl<T: Copy> Graded<T> {
    const fn at(self, forged: bool) -> T {
        if forged { self.forged } else { self.plain }
    }
}

/// Vein Strike's blows on an Exposed foe deal this much; Bloom Exposes the foes within this of the slain (metres);
/// Regrowth gives back this share of the most health on a kill.
const VEIN_STRIKE_TIMES: Graded<f64> = Graded { plain: 1.15, forged: 1.2 };
const BLOOM_M: Graded<f64> = Graded { plain: 4.0, forged: 6.0 };
const REGROWTH_SHARE: Graded<f64> = Graded { plain: 0.05, forged: 0.08 };
/// Crystal Sight Exposes a foe a shot lands on this far off or more (metres).
const CRYSTAL_SIGHT_M: Graded<f64> = Graded { plain: LONG_SHOT_M, forged: 15.0 };
/// Shardburst Exposes the foes within this of its wearer, and Splinter those within this of the foe a riposte lands
/// on (metres).
const SHARDBURST_M: Graded<f64> = Graded { plain: 3.0, forged: 5.0 };
const SPLINTER_M: Graded<f64> = Graded { plain: 3.0, forged: 5.0 };
/// Crystal Skin's and Lattice Shell's blows taken, a trim.
const CRYSTAL_SKIN_TAKEN: Graded<f64> = Graded { plain: 0.9, forged: 0.85 };
const LATTICE_SHELL_TAKEN: Graded<f64> = Graded { plain: 0.8, forged: 0.7 };
/// A Forged perk's Expose and Charge last this much of their own time: Shatterpoint's, Resonance's, Lattice Wall's,
/// Fracture's and Shard Round's.
const FORGED_LASTS: f64 = 1.5;

/// What a player's verbs count from blow to blow, kept by the room alone: each foe struck by swings in a row (Exposing
/// Strikes, and the Crafts that count it); the living foes their shots have marked (Marked Shot); their shots landed
/// since Shocking Rounds last Charged; and the foe their last shots landed on in a row, with how many (Gathering
/// Storm).
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct PerkCounts {
    pub(crate) rows: Rows,
    marked: Vec<FighterId>,
    shots: u32,
    shot_row: Option<(FighterId, u32)>,
}

/// Each foe a player's swings landed on in a row, with how many and the tick of the last, and the ticks of the player's
/// last two swings that landed.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Rows {
    swung: [u64; 2],
    rows: Vec<(FighterId, u32, u64)>,
}

impl Rows {
    /// Counts a swing's blow on a foe at a tick, answering its place in the foe's row (0 for none). Landed, it carries
    /// on the foe's row if the player's last swing before this one landed on the foe too, so a sweep that strikes it
    /// beside others keeps it; else it begins one. Parried or dodged, it ends the foe's row. A swing that lands on no
    /// one leaves the other foes' rows as they were.
    pub(crate) fn in_row(&mut self, foe: FighterId, landed: bool, tick: u64) -> u32 {
        let held = self.rows.iter().find(|row| row.0 == foe).copied();
        self.rows.retain(|row| row.0 != foe);
        if !landed {
            return 0;
        }
        if self.swung[1] != tick {
            self.swung = [self.swung[1], tick];
        }
        let before = self.swung[0];
        self.rows.retain(|row| row.2 >= before);
        let count = held.filter(|row| row.2 == before).map_or(1, |row| row.1 + 1);
        self.rows.push((foe, count, tick));
        count
    }

    /// The place in a foe's row a swing landing on it at a tick would take, as `in_row` would count it.
    pub(crate) fn row_after(&self, foe: FighterId, tick: u64) -> u32 {
        let before = if self.swung[1] == tick { self.swung[0] } else { self.swung[1] };
        self.rows.iter().find(|row| row.0 == foe && row.2 == before).map_or(1, |row| row.1 + 1)
    }
}

impl PerkCounts {
    /// The place in a foe's row a swing landing on it at a tick would take (`Rows::row_after`).
    pub(crate) fn row_after(&self, foe: FighterId, tick: u64) -> u32 {
        self.rows.row_after(foe, tick)
    }

    /// Marks a foe a shot landed on, answering whether it is the first to: a foe is marked once. A foe dead or gone
    /// from the room (`living` false) is forgotten.
    fn marks(&mut self, foe: FighterId, living: impl Fn(FighterId) -> bool) -> bool {
        self.marked.retain(|marked| living(*marked));
        let first = !self.marked.contains(&foe);
        if first {
            self.marked.push(foe);
        }
        first
    }

    /// Counts a shot on a foe, answering its place in the row of shots landed on that foe (0 for none): one landing on
    /// another foe begins a row of its own, and one that does not land ends the foe's.
    fn shot_in_row(&mut self, foe: FighterId, landed: bool) -> u32 {
        let held = self.shot_row.filter(|row| row.0 == foe).map_or(0, |row| row.1);
        if !landed {
            if held > 0 {
                self.shot_row = None;
            }
            return 0;
        }
        self.shot_row = Some((foe, held + 1));
        held + 1
    }

    /// Counts a shot landed, answering whether it is the fifth, after which the count begins again.
    fn shot_landed(&mut self) -> bool {
        self.shots += 1;
        let charges = self.shots >= SHOTS_CHARGE;
        if charges {
            self.shots = 0;
        }
        charges
    }
}

/// The trim the traits a player's worn gear gives make while a loadout is drawn: each trait's own, of the armour and
/// that loadout, every one counted once however many pieces give it. Forager and Scholar trim nothing in a fight: the
/// gear's own rules give their more.
#[must_use]
pub fn trim_of(character: &Character, drawn: Slot) -> Trim {
    trim_by(character.traits(drawn), |id| character.forged_drawn_trait(id, drawn))
}

/// The trim these traits make together, each listed trait's own, a trait listed twice counted twice, each at its
/// Forged grade where `forged` says: a player's worn gear's, each once (`trim_of`), or one item's as its page shows it.
#[must_use]
pub fn trim_by<'a>(traits: impl IntoIterator<Item = &'a str>, forged: impl Fn(&str) -> bool) -> Trim {
    let mut trim = Trim::PLAIN;
    for id in traits {
        match id {
            "light_grip" => trim.hit_grace += 3.0,
            "weighted" => trim.grace_given *= 1.2,
            "keen_edge" => trim.guard_through *= 1.5,
            "quick_hands" => trim.reload *= 0.85,
            "steady_draw" => trim.aimed *= 1.1,
            // Two thirds of the pace aiming, not half.
            "light_stock" => trim.aim_pace *= 4.0 / 3.0,
            "balanced" => trim.drawn_dodge_grace *= 1.25,
            "steady" => trim.drawn_grace_taken *= 0.9,
            "honed" => trim.damage *= 1.05,
            "bloodletter" => trim.kill_grace += 20.0,
            "executioner" => trim.on_staggered *= 1.15,
            "riposte_master" => trim.riposte *= 1.25,
            "opportunist" => trim.counter *= 1.25,
            "guardbreaker" => trim.guard_wear *= 1.3,
            "point_blank" => trim.point_blank *= 1.2,
            "long_shot" => trim.long_shot *= 1.15,
            "second_wind" => trim.mend *= 1.15,
            "sure_footing" => trim.dodge_grace *= 1.5,
            "bulwark" => trim.guard_grace *= 0.85,
            // Grace holding 15% more: each blow takes as much less of it.
            "unshaken" => trim.grace_taken /= 1.15,
            "hardy" => trim.telegraph_taken *= 0.9,
            // The perks that give and take: each trims two numbers, one each way.
            "heavy_head" => {
                trim.damage *= 1.12;
                trim.mend *= 0.8;
            }
            "feather_edge" => {
                trim.hit_grace += 5.0;
                trim.grace_given *= 0.85;
            }
            "overdrawn" => {
                trim.aimed *= 1.2;
                trim.reload *= 1.2;
            }
            "hair_trigger" => {
                trim.reload *= 0.75;
                trim.aimed *= 0.9;
            }
            "reckless" => {
                trim.damage *= 1.1;
                trim.drawn_grace_taken *= 1.2;
            }
            "guarded" => {
                trim.drawn_grace_taken *= 0.8;
                trim.damage *= 0.95;
            }
            "undertow" => trim.on_low *= 1.3,
            "last_light" => {
                trim.kill_reload = true;
                trim.kill_grace += 25.0;
            }
            "tolling" => trim.stagger_given *= 1.5,
            // Coral Guard's bite back and Riptide's Expose are the room's (`atheric.rs`); their numbers here are trims.
            "coral_guard" => trim.block_grace += 15.0,
            "riptide" => trim.riposte *= 1.5,
            "deep_breath" => trim.mend_low *= 1.5,
            "barnacle" => trim.behind_taken *= 2.0 / 3.0,
            "ebb" => trim.parry_grace += 30.0,
            "slipstream" => trim.counter *= 1.5,
            // The factions' armour perks that trim: Lightbearer's healing charges and Shade Step's veiled perfect
            // dodge.
            "lightbearer" => trim.drink_heal *= 1.15,
            "shade_step" => trim.veiled_dodge_grace *= 2.0,
            // The Breaches' armour perks that trim: Crystal Skin's blows taken while hale, Lattice Shell's while low.
            "crystal_skin" => trim.hale_taken *= CRYSTAL_SKIN_TAKEN.at(forged(id)),
            "lattice_shell" => trim.low_taken *= LATTICE_SHELL_TAKEN.at(forged(id)),
            // The Crafts a trim holds (`crafts.rs`): the Double Mace's Grace, the Flail's way through a guard, the
            // Greatsword's guard as wide as a shield's, and the Crossbow's bolts' Grace.
            "hammering" => trim.grace_given *= crate::crafts::HAMMERING_TIMES,
            "breakthrough" => trim.guard_through *= crate::crafts::BREAKTHROUGH_TIMES,
            "broad_guard" => trim.guard_arc = trim.guard_arc.max(crate::crafts::BROAD_GUARD_ARC),
            "heavy_bolt" => trim.grace_given *= crate::crafts::HEAVY_BOLT_TIMES,
            _ => {}
        }
    }
    trim
}

impl Room {
    /// Sets a player's trims from their worn gear, after an ask that may have changed it, their fighter taking the one
    /// of the loadout it has drawn (`Player::armed`), with its weapon in hand and without: a Craft is its weapon's, so
    /// none trims bare hands. The drink heals as every heal on a player does here (`heal_times`), so the page predicts
    /// it by the trim the room sends.
    pub(crate) fn retrim(&mut self, player: PlayerId) {
        let healing = self.heal_times();
        if let Some(found) = self.players.get_mut(&player) {
            let character = &found.character;
            found.trims = [Slot::Melee, Slot::Ranged].map(|drawn| {
                let traits = character.traits(drawn);
                let forged = |id: &str| character.forged_drawn_trait(id, drawn);
                let held = trim_by(traits.iter().copied(), forged);
                let bare = trim_by(traits.iter().copied().filter(|id| !crate::power::crafted(id)), forged);
                [held, bare].map(|trim| Trim { drink_heal: trim.drink_heal * healing, ..trim })
            });
            found.fighter = found.armed(found.fighter);
        }
    }

    /// The perks a player's blow on a foe takes on as it is struck: Honed on every blow, Executioner on a staggered
    /// foe (a riposte, the stagger's own answer, aside, as combat counts it), Undertow on one below half its health,
    /// Exploit on a swing at an Exposed foe, Attuned on a blow in the worn Art's element, Thunderhead on a Charged foe,
    /// Vein Strike on an Exposed one, Shared Flame while its striker was Linked and From the Dark's crit while they
    /// were Veiled, as the blow was struck or the shot loosed (`held`), what an Atheric's own adds (`struck_harder`)
    /// and what a Craft does (`crafted`) (`perk_on`: of the loadout the blow came from, never a spell's).
    pub(crate) fn sharpened(&self, blow: Blow, defender: FighterId, held: &Loosed) -> Blow {
        let Some(foe) = self.fighter(defender) else { return blow };
        let Some(player) = self.players.get(&blow.striker).filter(|_| self.foes.contains_key(&defender)) else {
            return blow;
        };
        let trim = &held.trim;
        let staggered = if foe.staggered() && !blow.riposte() { trim.on_staggered } else { 1.0 };
        let low = if foe.health < foe.health_max / 2.0 { trim.on_low } else { 1.0 };
        let swing = matches!(blow.kind, BlowKind::Swing(_));
        let exploits = swing && foe.statuses.has(Status::Expose) && self.perk_on(&blow, "exploit");
        let exploited = if exploits { EXPLOIT_TIMES } else { 1.0 };
        let in_element = self.arts
            && blow.element != 0
            && player.character.worn_art().is_some_and(|art| art.element == blow.element);
        let attuned = if in_element && self.perk_on(&blow, "attuned") { ATTUNED_TIMES } else { 1.0 };
        let charged = foe.statuses.has(Status::Charge) && self.perk_on(&blow, "thunderhead");
        let thunderhead = if charged { THUNDERHEAD_TIMES } else { 1.0 };
        let shared_flame = if held.linked && self.perk_on(&blow, "shared_flame") { SHARED_FLAME_TIMES } else { 1.0 };
        let from_the_dark = held.veiled && self.perk_on(&blow, "from_the_dark");
        let veined = foe.statuses.has(Status::Expose) && self.perk_on(&blow, "vein_strike");
        let vein_strike = if veined { VEIN_STRIKE_TIMES.at(self.forged_on(&blow, "vein_strike")) } else { 1.0 };
        let atheric = self.struck_harder(&blow, defender);
        let damage = blow.damage * trim.damage * staggered * low * attuned * exploited * thunderhead * shared_flame;
        let damage = damage * vein_strike * atheric;
        self.crafted(Blow { damage, crit: blow.crit || from_the_dark, ..blow }, defender, held)
    }

    /// A player's shot by the ground it covered to its mark and the trim it was loosed with: its weapon's drop-off by
    /// its Range tier (`combat::tiers::drop_off`), Point Blank within 5 m, Long Shot past 20.
    pub(crate) fn at_range(blow: Blow, covered: f64, trim: &Trim) -> Blow {
        let BlowKind::Shot(ranged) = blow.kind else { return blow };
        let range = if covered <= POINT_BLANK_M {
            trim.point_blank
        } else if covered >= LONG_SHOT_M {
            trim.long_shot
        } else {
            1.0
        };
        Blow { damage: blow.damage * range * combat::tiers::drop_off(ranged, covered), ..blow }
    }

    /// What a verdict sets off of a player's perks: a parry or a block gives the defender back Grace, a block with
    /// Lattice Wall drawn, a perfect dodge in Resonance and a parry in Fracture Expose the foe who struck, a guard
    /// felled in Shardburst Exposes every foe near the wearer, a blow that lands gives its striker Grace, and a kill
    /// gives its striker Grace and may reload their weapon at once.
    pub(crate) fn perks_after(&mut self, striker: FighterId, defender: FighterId, verdict: &Verdict, killed: bool) {
        let back = |fighter: &mut combat::Fighter, grace: f64| fighter.mend(grace);
        // Each Breach perk that goes off, by whether it is Forged.
        let (mut squall_step, mut exposes_striker, mut shardburst) = (false, None, None);
        let guarding = self.striking(defender);
        if let Some(found) = self.players.get_mut(&defender) {
            let trim = found.fighter.trim;
            let character = &found.character;
            let worn = |id: &str| character.has_trait(id).then(|| character.forged_trait(id));
            match verdict {
                Verdict::Parried => {
                    back(&mut found.fighter, trim.parry_grace);
                    exposes_striker = worn("fracture");
                }
                Verdict::Blocked { .. } => {
                    back(&mut found.fighter, trim.block_grace);
                    exposes_striker = character
                        .has_drawn_trait("lattice_wall", guarding)
                        .then(|| character.forged_drawn_trait("lattice_wall", guarding));
                }
                Verdict::GuardBroken { .. } => shardburst = worn("shardburst"),
                Verdict::Dodged { perfect: true } => {
                    squall_step = character.has_trait("squall_step");
                    exposes_striker = worn("resonance");
                }
                _ => {}
            }
        }
        // Squall Step: the armour's Haste on a perfect dodge, whatever loadout is drawn.
        if squall_step {
            self.give(defender, Status::Haste, Some(ticks(SQUALL_STEP_S)), Some(defender));
        }
        // Resonance on a perfect dodge and Fracture on a parry, the armour's, and Lattice Wall on a block, the
        // shield's: the foe is Exposed.
        if let Some(forged) = exposes_striker
            && self.foes.contains_key(&striker)
        {
            let lasts = self.forged_lasts(striker, Status::Expose, forged);
            self.give(striker, Status::Expose, lasts, Some(defender));
        }
        // Shardburst, the armour's: a foe breaking the wearer's guard Exposes every foe near the wearer.
        if let Some(forged) = shardburst
            && self.foes.contains_key(&striker)
        {
            let around = self.fighter(defender).map(crate::spells::feet_of);
            let near = around.map(|at| self.foes_near(at, SHARDBURST_M.at(forged), crate::spells::SPELL_HEIGHT));
            for foe in near.unwrap_or_default() {
                self.give(foe, Status::Expose, None, Some(defender));
            }
        }
        // A shot gives what the loadout it was loosed from gives, whatever is drawn as it lands.
        let loosed = self.shot_loosed.map(|loosed| loosed.trim);
        // A blow that harmed: one a shield held whole, or too far below its foe to touch it, mends nothing.
        let landed = matches!(*verdict, Verdict::Hit { damage, .. } | Verdict::GuardBroken { damage } if damage > 0.0);
        if landed && let Some(found) = self.players.get_mut(&striker) {
            let trim = loosed.unwrap_or(found.fighter.trim);
            back(&mut found.fighter, trim.hit_grace);
        }
        if !killed {
            return;
        }
        if let Some(found) = self.players.get_mut(&striker) {
            let trim = loosed.unwrap_or(found.fighter.trim);
            back(&mut found.fighter, trim.kill_grace);
            if trim.kill_reload && matches!(found.fighter.action, Action::Reload { .. }) {
                found.fighter.action = Action::Idle;
            }
        }
    }

    /// What a player's blow on a foe sets off of their verbs, through the room's one door for statuses, so no browser
    /// predicts them: Exposing Strikes on the third swing in a row landed on one foe, Gathering Storm's Charge on the
    /// fourth blow or shot, Thunderclap on a guard a swing breaks, Nightfall's veil on a riposte, Marked Shot on the
    /// player's first shot to land on a foe, Shocking Rounds on every fifth shot landed, and Keen Eye's Crit and
    /// Kindling's Link on a kill; the Breaches' Shatterpoint on a guard a swing breaks, Crystal Sight on a shot landing
    /// 20 m or more off, Bloom on a kill, Splinter on a riposte that lands and Shard Round's Charge on a shot landing
    /// on an Exposed foe; each the loadout's the blow came from (`perk_on`), none a spell's. And
    /// Regrowth's health on a kill, the armour's, so a spell's kill gives it too.
    pub(crate) fn verbs_after(&mut self, blow: &Blow, defender: FighterId, verdict: &Verdict, killed: bool) {
        if !self.foes.contains_key(&defender) {
            return;
        }
        let clock = self.clock;
        let [
            rows,
            clap,
            marked,
            shocking,
            keen,
            cuts,
            storm,
            nightfall,
            kindling,
            shatter,
            bloom,
            sight,
            splinter,
            shard,
        ] = [
            "exposing_strikes",
            "thunderclap",
            "marked_shot",
            "shocking_rounds",
            "keen_eye",
            "thousand_cuts",
            "gathering_storm",
            "nightfall",
            "kindling",
            "shatterpoint",
            "bloom",
            "crystal_sight",
            "splinter",
            "shard_round",
        ]
        .map(|id| self.perk_on(blow, id));
        let forged = |id: &str| self.forged_on(blow, id);
        let crafts = self.perk_on(blow, "flurry") || self.perk_on(blow, "crossing_blades");
        let apart = self.fighter(blow.striker).zip(self.fighter(defender)).map(|(striker, foe)| {
            crate::spells::distance(crate::spells::feet_of(striker), crate::spells::feet_of(foe))
        });
        // Bloom spreads from where the slain fell, to every other living foe in reach.
        let bloomed: Vec<FighterId> = match self.fighter(defender).filter(|_| killed && bloom) {
            Some(slain) => {
                let reach = BLOOM_M.at(forged("bloom"));
                let near = self.foes_near(crate::spells::feet_of(slain), reach, crate::spells::SPELL_HEIGHT);
                near.into_iter().filter(|foe| *foe != defender).collect()
            }
            None => Vec::new(),
        };
        let landed = matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. });
        // Splinter spreads from the foe a riposte lands on, to every other foe near it; Shard Round asks whether the
        // foe was Exposed as the shot landed, before this shot gives it anything.
        let splintered: Vec<FighterId> = match self.fighter(defender).filter(|_| landed && splinter && blow.riposte()) {
            Some(struck) => {
                let reach = SPLINTER_M.at(forged("splinter"));
                let near = self.foes_near(crate::spells::feet_of(struck), reach, crate::spells::SPELL_HEIGHT);
                near.into_iter().filter(|foe| *foe != defender).collect()
            }
            None => Vec::new(),
        };
        let shard_charges =
            shard && landed && self.fighter(defender).is_some_and(|foe| foe.statuses.has(Status::Expose));
        // Regrowth is the armour's, so a kill by any blow of the player's gives it, a spell's too.
        let regrowth = self.players.get(&blow.striker).filter(|_| killed).and_then(|found| {
            found.character.has_trait("regrowth").then(|| REGROWTH_SHARE.at(found.character.forged_trait("regrowth")))
        });
        // The Forged grades of the verbs that give the foe struck a status, and of Crystal Sight's reach.
        let lasts_forged = [shatter && forged("shatterpoint"), shard && forged("shard_round")];
        let sight_m = CRYSTAL_SIGHT_M.at(forged("crystal_sight"));
        let foes = &self.foes;
        let living = |foe: FighterId| foes.get(&foe).is_some_and(|found| !found.fighter.dead());
        let Some(found) = self.players.get_mut(&blow.striker) else { return };
        let mut given = Vec::new();
        let mut to_players = Vec::new();
        match blow.kind {
            BlowKind::Swing(_) => {
                // Thousand Cuts, Gathering Storm, Flurry and Crossing Blades count the same rows, by whose place
                // Thousand Cuts, Flurry and Crossing Blades strike.
                let row =
                    if rows || cuts || storm || crafts { found.counts.rows.in_row(defender, landed, clock) } else { 0 };
                if rows && row > 0 && row % ROW_EXPOSES == 0 {
                    given.push((Status::Expose, false));
                }
                if storm && row > 0 && row % ROW_CHARGES == 0 {
                    given.push((Status::Charge, false));
                }
                if clap && matches!(verdict, Verdict::GuardBroken { .. }) {
                    given.push((Status::Charge, false));
                }
                if shatter && matches!(verdict, Verdict::GuardBroken { .. }) {
                    given.push((Status::Expose, lasts_forged[0]));
                }
                if splinter && landed && blow.riposte() {
                    given.push((Status::Expose, false));
                }
                if nightfall && landed && blow.riposte() {
                    to_players.push((blow.striker, Status::Veiled, NIGHTFALL_S));
                }
            }
            BlowKind::Shot(_) => {
                let row = if storm { found.counts.shot_in_row(defender, landed) } else { 0 };
                if row > 0 && row % ROW_CHARGES == 0 {
                    given.push((Status::Charge, false));
                }
                if landed && marked && found.counts.marks(defender, living) {
                    given.push((Status::Expose, false));
                }
                if landed && shocking && found.counts.shot_landed() {
                    given.push((Status::Charge, false));
                }
                // Crystal Sight measures from the shooter to the foe as the shot lands.
                if landed && sight && apart.is_some_and(|apart| apart >= sight_m) {
                    given.push((Status::Expose, false));
                }
                if shard_charges {
                    given.push((Status::Charge, lasts_forged[1]));
                }
            }
            _ => {}
        }
        let regrown = regrowth.map(|share| found.fighter.health_max * share);
        if killed && keen {
            to_players.push((blow.striker, Status::Crit, KEEN_EYE_S));
        }
        if killed && kindling {
            to_players.push((blow.striker, Status::Linked, KINDLING_S));
            if let Some(ally) = self.nearest_ally(blow.striker) {
                to_players.push((ally, Status::Linked, KINDLING_S));
            }
        }
        for (fighter, status, seconds) in to_players {
            self.give(fighter, status, Some(ticks(seconds)), Some(blow.striker));
        }
        for (status, forged) in given {
            let lasts = self.forged_lasts(defender, status, forged);
            self.give(defender, status, lasts, Some(blow.striker));
        }
        // The room's heal, so the dead take none and the run's healing factor counts.
        if let Some(regrown) = regrown {
            self.heal(blow.striker, regrown);
        }
        for foe in bloomed.into_iter().chain(splintered) {
            self.give(foe, Status::Expose, None, Some(blow.striker));
        }
    }

    /// How long a Breach perk gives a fighter a status: its own time (none said), or half again Forged.
    fn forged_lasts(&self, fighter: FighterId, status: Status, forged: bool) -> Option<u32> {
        forged.then(|| ticks(f64::from(self.lasts(fighter, status)) / 60.0 * FORGED_LASTS))
    }

    /// The living player nearest a player, within Kindling's reach of them, but for themselves.
    fn nearest_ally(&self, player: PlayerId) -> Option<PlayerId> {
        let at = crate::spells::feet_of(self.fighter(player)?);
        let apart = |other: &PlayerId| {
            self.fighter(*other).map_or(f64::INFINITY, |found| libm::hypot(found.body.x - at[0], found.body.y - at[1]))
        };
        let near = self.players_near(at, KINDLING_M).into_iter().filter(|other| *other != player);
        near.min_by(|first, second| apart(first).total_cmp(&apart(second)))
    }
}

#[cfg(test)]
#[path = "verbs_tests.rs"]
mod verbs_tests;

#[cfg(test)]
#[path = "faction_perks_tests.rs"]
mod faction_perks_tests;

#[cfg(test)]
#[path = "breach_perks_tests.rs"]
mod breach_perks_tests;
#[cfg(test)]
#[path = "forged_perks_tests.rs"]
mod forged_perks_tests;
#[cfg(test)]
#[path = "test_room_tests.rs"]
mod test_room_tests;
