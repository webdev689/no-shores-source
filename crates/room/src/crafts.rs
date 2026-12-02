//! The weapons' Crafts the room plays (Gear, "Crafts"): each weapon type's effect, always on, on every weapon of it
//! whatever its rarity, an Atheric's own Craft in its place (`atheric.rs`), and a player's alone. What a trim can hold
//! is in the trim, which the browser predicts (`perks::trim_by`): Hammering, Breakthrough and Broad Guard. The rest is
//! the room's, as the verbs are: what a Craft adds to a player's blow as it is struck, what a block, a landing, a fell
//! or a shot sets off, and what each counts for its player while they are in the room.

use crate::judging::EventKind;
use crate::perks::Rows;
use crate::power::Loosed;
use crate::{PlayerId, Room};
use combat::fighter::{Attack, FighterId};
use combat::judge::{Blow, BlowKind, suffer};
use combat::{Fighter, Ranged, Shot, Status, Verdict, ticks};

/// Rebuke: a swing begun within this long of a blow blocked strikes this much harder (seconds).
const REBUKE_S: f64 = 1.5;
const REBUKE_TIMES: f64 = 1.15;
/// Bastion takes this much Grace from the foe whose blow is blocked.
const BASTION_GRACE: f64 = 15.0;
/// Flurry crits every this many blows in a row on one foe; Crossing Blades strikes every this many this much harder.
const FLURRY_ROW: u32 = 3;
const CROSSING_ROW: u32 = 2;
const CROSSING_TIMES: f64 = 1.15;
/// Hammering's blows take this much Grace; Breakthrough's guard lets this much through: trims.
pub(crate) const HAMMERING_TIMES: f64 = 1.3;
pub(crate) const BREAKTHROUGH_TIMES: f64 = 2.0;
/// Broad Guard's guard covers a shield's arc either side, a High Mitigation's (`tiers::GUARD`).
pub(crate) const BROAD_GUARD_ARC: f64 = combat::tiers::GUARD[2].0;
/// Agile: each swing in a row that lands reaches this much further (metres), for this many, until this long passes
/// without a swing (seconds).
const AGILE_STEP_M: f64 = 0.1;
const AGILE_MOST: u32 = 5;
const AGILE_IDLE_S: f64 = 1.0;
/// Long Arm strikes this much harder past this far (metres), feet to feet across the ground, as reach is measured.
const LONG_ARM_M: f64 = 2.0;
const LONG_ARM_TIMES: f64 = 1.2;
/// Cleave strikes each foe this much harder when a swing reaches two or more.
const CLEAVE_TIMES: f64 = 1.2;
/// Crescendo: each blow in a row on one foe adds this chance that the next on it crits, until a crit or this long
/// without a swing (seconds).
const CRESCENDO_STEP: f64 = 0.15;
const CRESCENDO_IDLE_S: f64 = 2.0;
/// Full Draw's chance that an arrow drawn whole crits.
const FULL_DRAW_CHANCE: f64 = 0.5;
/// Heavy Bolt's bolts take this many times the Grace; Quickdraw's first shot strikes this much harder.
const HEAVY_BOLT_TIMES: f64 = 3.0;
const QUICKDRAW_TIMES: f64 = 1.5;

/// What a player's Crafts count, kept by the room beside `PerkCounts`: Rebuke's last blow blocked and whether the swing
/// under way was begun in time; the tick the last swing ends at, from which Agile's and Crescendo's idle seconds count;
/// Agile's swings landed in a row, with the tick of the last counted; Crescendo's rows on each foe, which a crit begins
/// again; Quickdraw's shot waiting, with the Ranged weapon held last (none before the player's first tick); and the
/// foe a Volley's right shot landed on.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct CraftCounts {
    blocked_at: Option<u64>,
    rebuked: bool,
    swing_ends: u64,
    agile: u32,
    crescendo: Rows,
    quickdraw: bool,
    ranged: Option<Option<Ranged>>,
    pub(crate) volley: Option<FighterId>,
}

impl Room {
    /// What a player's Craft does to their blow on a foe as it is struck: Rebuke's swing begun in time, Duelist's
    /// riposte, Flurry's and Crossing Blades' place in the foe's row, Long Arm's reach, Crescendo's chance, Full Draw's
    /// arrow loosed a crit (`held`), and Heavy Bolt's Grace. Cleave is the sweep's (`cleaved`).
    pub(crate) fn crafted(&self, blow: Blow, defender: FighterId, held: &Loosed) -> Blow {
        let (Some(found), Some(foe)) = (self.players.get(&blow.striker), self.fighter(defender)) else { return blow };
        let on = |id: &str| self.perk_on(&blow, id);
        let mut times = 1.0;
        let mut crit = held.crit;
        let mut grace = blow.grace;
        if matches!(blow.kind, BlowKind::Swing(_)) {
            let row = found.counts.row_after(defender, self.clock);
            let striker = &found.fighter;
            let apart = libm::hypot(striker.body.x - foe.body.x, striker.body.y - foe.body.y);
            if on("rebuke") && found.crafts.rebuked {
                times *= REBUKE_TIMES;
            }
            crit |= on("duelist") && blow.riposte();
            crit |= on("flurry") && row.is_multiple_of(FLURRY_ROW);
            if on("crossing_blades") && row.is_multiple_of(CROSSING_ROW) {
                times *= CROSSING_TIMES;
            }
            if on("long_arm") && apart > LONG_ARM_M {
                times *= LONG_ARM_TIMES;
            }
            if on("crescendo") {
                let stacks = found.crafts.crescendo.row_after(defender, self.clock) - 1;
                // Rolled from what the player's browser holds too: their number, the foe's, and their swings so far.
                let rolled = combat::roll(&[u64::from(blow.striker), u64::from(defender), u64::from(striker.blows)]);
                crit |= rolled < CRESCENDO_STEP * f64::from(stacks);
            }
        }
        if matches!(blow.kind, BlowKind::Shot(Ranged::Crossbow)) && on("heavy_bolt") {
            grace *= HEAVY_BOLT_TIMES;
        }
        Blow { damage: blow.damage * times, grace, crit: blow.crit || crit, ..blow }
    }

    /// Cleave: a player's swing that reaches two or more foes strikes each harder.
    pub(crate) fn cleaved(&self, blow: Blow, reached: usize) -> Blow {
        let cleaves = reached >= 2 && self.drawn_craft(blow.striker, "cleave");
        Blow { damage: blow.damage * if cleaves { CLEAVE_TIMES } else { 1.0 }, ..blow }
    }

    /// How much further a player's swing reaches by Agile's swings landed in a row.
    pub(crate) fn agile_reach(&self, player: PlayerId) -> f64 {
        let Some(found) = self.players.get(&player).filter(|_| self.drawn_craft(player, "agile")) else { return 0.0 };
        AGILE_STEP_M * f64::from(found.crafts.agile.min(AGILE_MOST))
    }

    /// Counts a player's swing toward Agile: one that landed on any foe carries the row on, one that landed on none
    /// begins it again.
    pub(crate) fn agile_counted(&mut self, player: PlayerId, landed: bool) {
        if let Some(found) = self.players.get_mut(&player) {
            found.crafts.agile = if landed { found.crafts.agile.saturating_add(1) } else { 0 };
        }
    }

    /// A player's swing begun: Rebuke's blow blocked is spent on it, struck harder if it came in time; and a second
    /// without a swing begins Agile's count again, two Crescendo's.
    pub(crate) fn crafts_swung(&mut self, player: PlayerId, attack: &Attack) {
        let clock = self.clock;
        let Some(found) = self.players.get_mut(&player) else { return };
        let crafts = &mut found.crafts;
        let within = u64::from(ticks(REBUKE_S));
        crafts.rebuked = crafts.blocked_at.take().is_some_and(|at| clock.saturating_sub(at) <= within);
        let idle = clock.saturating_sub(crafts.swing_ends);
        if idle >= u64::from(ticks(AGILE_IDLE_S)) {
            crafts.agile = 0;
        }
        if idle >= u64::from(ticks(CRESCENDO_IDLE_S)) {
            crafts.crescendo = Rows::default();
        }
        crafts.swing_ends = clock + u64::from(attack.end);
    }

    /// A player's tick, as it set off what it did: taking up a Ranged weapon other than the one held readies
    /// Quickdraw's shot (none as the player arrives holding it).
    pub(crate) fn crafts_held(&mut self, player: PlayerId, fighter: &Fighter) {
        let Some(found) = self.players.get_mut(&player) else { return };
        let ranged = fighter.arms.ranged;
        if found.crafts.ranged.is_some_and(|before| before != ranged) && ranged.is_some() {
            found.crafts.quickdraw = true;
        }
        found.crafts.ranged = Some(ranged);
    }

    /// A player's shot leaving, as its Craft makes it: Quickdraw's first since switching to the pistolet strikes
    /// harder, and spends it whatever weapon looses it.
    pub(crate) fn quickdrawn(&mut self, player: PlayerId, shot: Shot) -> Shot {
        let quick = shot.ranged == Ranged::Pistolet && self.drawn_craft(player, "quickdraw");
        let Some(found) = self.players.get_mut(&player) else { return shot };
        let ready = std::mem::take(&mut found.crafts.quickdraw);
        Shot { damage: shot.damage * if ready && quick { QUICKDRAW_TIMES } else { 1.0 }, ..shot }
    }

    /// Full Draw: whether a player's arrow loosed at its full draw is a crit, rolled as it leaves from what their
    /// browser holds too: their number and the arrow's own numbers.
    pub(crate) fn full_draw(&self, player: PlayerId, fighter: &Fighter, shot: &Shot) -> bool {
        let drawn = combat::shots::fully_drawn(shot, &fighter.trim, fighter.might);
        if shot.ranged != Ranged::Bow || !drawn || !self.drawn_craft(player, "full_draw") {
            return false;
        }
        let numbers = [shot.at, shot.velocity].concat().into_iter().map(f64::to_bits);
        let rolled: Vec<u64> = std::iter::once(u64::from(player)).chain(numbers).collect();
        combat::roll(&rolled) < FULL_DRAW_CHANCE
    }

    /// What a player's ball sets off of its Craft as it is judged: a Volley's pair landing on one foe Exposes it, and
    /// Stopping Power's aimed shot landing stuns it with a Charge.
    pub(crate) fn ball_after(&mut self, shot: &Shot, foe: FighterId, verdict: &Verdict) {
        let player = shot.owner;
        let landed = landed(verdict);
        if shot.ranged == Ranged::DoublePistolet && self.drawn_craft(player, "volley") {
            let Some(found) = self.players.get_mut(&player) else { return };
            // The pair's right shot has gone once it is loosed, and the left's after it.
            let right = found.fighter.fired_right;
            let paired = !right && landed && found.crafts.volley.take() == Some(foe);
            found.crafts.volley = (right && landed).then_some(foe);
            if paired {
                self.give(foe, Status::Expose, None, Some(player));
            }
        }
        let aimed = crate::power::aimed(shot);
        if shot.ranged == Ranged::Thunderlock && aimed && landed && self.drawn_craft(player, "stopping_power") {
            self.give(foe, Status::Charge, None, Some(player));
        }
    }

    /// What a judged blow sets off of a Craft, after it is told: a foe's blow a player blocks readies Rebuke's swing
    /// and pays Bastion's Grace; a player's swing on a foe counts toward Crescendo, a crit beginning its row again, and
    /// one that fells it stuns it with Concuss's Charge.
    pub(crate) fn crafts_after(
        &mut self,
        blow: &Blow,
        defender: FighterId,
        verdict: &Verdict,
        crit: bool,
        (before, after): (&Fighter, &Fighter),
    ) {
        let clock = self.clock;
        if matches!(verdict, Verdict::Blocked { .. }) && self.foes.contains_key(&blow.striker) {
            let [rebuke, bastion] = ["rebuke", "bastion"].map(|id| self.drawn_craft(defender, id));
            if let Some(found) = self.players.get_mut(&defender).filter(|_| rebuke) {
                found.crafts.blocked_at = Some(clock);
            }
            if bastion && !after.dead() {
                self.bastion(defender, blow.striker);
            }
            return;
        }
        if !matches!(blow.kind, BlowKind::Swing(_)) || !self.foes.contains_key(&defender) {
            return;
        }
        let [crescendo, concuss] = ["crescendo", "concuss"].map(|id| self.perk_on(blow, id));
        if let Some(found) = self.players.get_mut(&blow.striker).filter(|_| crescendo) {
            found.crafts.crescendo.in_row(defender, landed(verdict) && !crit, clock);
        }
        let felled = matches!(verdict, Verdict::Hit { .. } | Verdict::GuardBroken { .. }) && after.felled();
        if concuss && felled && !before.staggered() && !after.dead() {
            self.give(defender, Status::Charge, None, Some(blow.striker));
        }
    }

    /// Bastion: a foe whose blow a player blocked loses Grace as a blow that lands on it would wear it, felled when it
    /// has none left.
    fn bastion(&mut self, player: PlayerId, foe: FighterId) {
        let Some(before) = self.foes.get(&foe).map(|found| found.fighter).filter(|fighter| !fighter.dead()) else {
            return;
        };
        let worn = Blow {
            striker: player,
            kind: BlowKind::Spell(crate::atheric::CHAIN),
            from: [before.body.x, before.body.y],
            damage: 0.0,
            grace: BASTION_GRACE,
            guard: 0.0,
            parryable: false,
            blockable: false,
            knocks_down: false,
            through: 1.0,
            stagger: 1.0,
            element: 0,
            crit: false,
        };
        let after = suffer(&before, &worn, &Verdict::Hit { damage: 0.0, grace: BASTION_GRACE });
        self.set_fighter(foe, after);
        if after.felled() && !before.staggered() {
            self.tell(EventKind::Staggered, None, player, foe, 0.0);
        }
    }

    /// Whether a player's drawn loadout, or their armour, gives a Craft.
    fn drawn_craft(&self, player: PlayerId, id: &str) -> bool {
        let hand = self.striking(player);
        self.players.get(&player).is_some_and(|found| found.character.has_drawn_trait(id, hand))
    }
}

/// Whether a verdict met its defender's body or guard.
fn landed(verdict: &Verdict) -> bool {
    matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. })
}

#[cfg(test)]
#[path = "crafts_tests.rs"]
mod crafts_tests;
