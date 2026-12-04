//! Blows judged in a room, as each defender saw them. A blow on a foe is judged at once against the foe as its striker
//! saw it. A blow on a player waits until that player's inputs show they had seen it land, or a little longer at most,
//! and is judged against the player as they stood then: their guard, their parry, their dodge, where their feet were.
//! What the verdict does is done to everyone as they are now.

use crate::Room;
use combat::fighter::{Action, Attack, FighterId};
use combat::judge::{answered, overreached, suffer};
use combat::shapes::{LATE, Telegraph};
use combat::shots::{Flight, fly, stopped_line};
use combat::status::crits;
use combat::strike::reaches;
use combat::{Blow, BlowKind, Fighter, Stroke, Verdict, judge, ticks};
use gear::Slot;

/// What a client is told of the fight: a blow and what it came to, a stagger, a death, a player standing again, a
/// foe's feint, a foe arriving, a player's drink healing them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EventKind {
    Hit = 1,
    Blocked = 2,
    Parried = 3,
    GuardBroken = 4,
    Dodged = 5,
    PerfectDodge = 6,
    Staggered = 7,
    Killed = 8,
    Respawned = 9,
    Feinted = 10,
    Spawned = 11,
    /// A foe's shield took a blow, the amount what it took; and broke under one.
    Shielded = 12,
    ShieldBroken = 13,
    /// A player's drink healed them, the amount what it gave back.
    Healed = 14,
    /// Every player in an Abyss run fell at once: the run starts over. Told to each player.
    Wiped = 15,
    /// A public event began, went on to its next stage, was won or failed (the amount its kind, or its stage); a
    /// player took or set a shard; its heroic task was met or missed; a store was plundered; a player opened a chest
    /// (the amount its tier).
    PublicBegun = 16,
    PublicStage = 17,
    ShardTaken = 18,
    ShardSet = 19,
    HeroicMet = 20,
    HeroicMissed = 21,
    PublicWon = 22,
    PublicFailed = 23,
    StorePlundered = 24,
    ChestOpened = 25,
    /// An Elite Dungeon's moments, each told to every player (`encounters.rs`): a seal broken (the amount how many are
    /// broken now), a wrong rune and a drained relic (the amount the seal's number), the Boss warded and its ward
    /// broken (the amount the ward's number), a Reckoning landing (the amount how many it struck), and the Boss woken.
    SealBroken = 26,
    RuneWrong = 27,
    WardRaised = 28,
    WardBroken = 29,
    ReckoningLanded = 30,
    BossWoke = 31,
    RelicDrained = 32,
    /// An Ascent's drowned floor harmed a player, told to them alone (the amount the share it took); the warded Boss's
    /// slam landed (the amount how many it struck), told to every player.
    Drowned = 33,
    BossSlammed = 34,
    /// A fallen player stood up by an ally's revive (the striker the ally); an activity's checkpoint reached, told to
    /// every player (the amount its number among the room's); and a company all down in a darkness zone falling back
    /// to its checkpoint, told to each player (`revive.rs`).
    Revived = 35,
    Checkpoint = 36,
    FellBack = 37,
    /// A Breach's moments (`breach/`), the amount as each says: an encounter begun, gone to its next stage, won and
    /// wiped (its number), the Breach cleared; a player marked Rewritten (their number), cleansed, carried through a
    /// rift; the company unwritten (how many); the Lodestone taken, set down, grounded (1 where it broke a ward) and
    /// held true; a bell woken, broken and rung (its place); a Husk fused (how many have); ground overtaken harming a
    /// player; a mooring claimed; a desk marked and blotted, and the Scrivener writing itself; a Watcher seeing a
    /// player (their number); a rift opened and closed, a Keeper fallen (the rift); a toll; the Steward taking, the way
    /// back opening, the taken returned (the shore), and laid bare.
    BreachBegun = 38,
    BreachStage = 39,
    BreachWon = 40,
    BreachWiped = 41,
    BreachCleared = 42,
    Rewritten = 43,
    Cleansed = 44,
    Carried = 45,
    Unwritten = 46,
    LodestoneTaken = 47,
    LodestoneDropped = 48,
    Grounded = 49,
    HeldTrue = 50,
    BellWoke = 51,
    BellBroken = 52,
    BellRang = 53,
    Fused = 54,
    Overtaken = 55,
    Claimed = 56,
    DeskMarked = 57,
    Blotted = 58,
    WroteItself = 59,
    Seen = 60,
    RiftOpened = 61,
    RiftClosed = 62,
    KeeperFell = 63,
    Tolled = 64,
    Taken = 65,
    WayBack = 66,
    Returned = 67,
    LaidBare = 68,
    /// A player the gate's company would not hold, told to them alone: the amount why (`breach::gate::SHUT_FULL`,
    /// `SHUT_LEVEL`, `SHUT_HARD`).
    ShutOut = 69,
    /// A player's hit broke something (`breakables.rs`), told to every player: the amount its number among the room's.
    Broke = 70,
    /// A player's act at a node half done, the tree creaking (`Asked::Creak`, once an act), and an act done and paid,
    /// each told to every player: the amount the act's skill's number.
    Creaked = 71,
    Worked = 72,
}

/// How a blow was struck, for the words a client shows: an Atheric's leap from one foe to the next, its burst round
/// a foe, its guard's bite on a foe that struck it, and its shot striking a foe again are their own (`atheric.rs`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum How {
    Swing = 1,
    Riposte = 2,
    Counter = 3,
    Telegraph = 4,
    Iron = 5,
    Shot = 6,
    Spell = 7,
    Leap = 8,
    Burst = 9,
    Bite = 10,
    Again = 11,
    /// A collapse's fall on a foe under it (`breakables.rs`).
    Crush = 12,
}

/// One thing that happened in the fight, at a tick.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Event {
    pub tick: u64,
    pub kind: EventKind,
    pub how: Option<How>,
    pub striker: FighterId,
    pub defender: FighterId,
    pub amount: f64,
    /// The stroke a swing came by, so a screen throws its blood the way the blade went; none for anything else.
    pub stroke: Option<Stroke>,
    /// Whether the blow that did it was a crit, and the element it carried (the gear's number, 0 for none), so a
    /// screen can mark the one and burn the other.
    pub crit: bool,
    pub element: u8,
    /// The fighter a chain blow came from: the foe a leap leapt from or a burst burst from, the player a bite came
    /// from, the foe a shot struck again, on every event of that blow (its hit, kill, stagger or shield); none for any
    /// other blow.
    pub from: Option<FighterId>,
}

/// What a waiting blow must still ask of its defender when it is judged: a swing whether it reaches them, a
/// telegraphed blow whether their feet stand in its shape, a shot nothing more.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Check {
    Swing { striker: Box<Fighter>, attack: Attack },
    Shape { telegraph: Telegraph, group: u32 },
    Shot,
}

/// A blow on a player, waiting for the player's view to reach the tick it landed.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Pending {
    pub blow: Blow,
    pub how: How,
    pub defender: FighterId,
    pub tick: u64,
    pub check: Check,
    /// A boss's mechanic (its roar), weighed as no foe's hit is (`settle_as`).
    pub scripted: bool,
}

/// A telegraphed blow's landing, waiting for every player in its reach to be judged: whether any was struck or
/// guarded, and whether any dodged it perfectly. Found by no one, its foe is overreached.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Group {
    pub foe: FighterId,
    pub telegraph: Telegraph,
    pub waiting: u32,
    pub found: bool,
    pub perfect: bool,
}

/// How a swing was struck.
#[must_use]
pub fn how_of_swing(attack: &Attack, defender: FighterId) -> How {
    match attack.swing {
        combat::fighter::Swing::Riposte(foe) if foe == defender => How::Riposte,
        combat::fighter::Swing::Counter => How::Counter,
        _ => How::Swing,
    }
}

impl Room {
    /// Judges a blow against `then`, the defender as its striker saw it, and settles it now. `hand` is the striking
    /// player's loadout, if a player struck. Answers the verdict as it was settled, none for a blow set aside.
    pub(crate) fn judge_now(
        &mut self,
        blow: &Blow,
        how: How,
        defender: FighterId,
        then: &Fighter,
        hand: Option<Slot>,
    ) -> Option<Verdict> {
        self.settle(blow, how, defender, judge(blow, then), hand)
    }

    /// Whether a blow on `defender` is set aside, touching no one: a foe arriving is touched by nothing until it lands
    /// (`arrivals.rs`), nor a crewman who gave up (`deck_goals`); no one harms their own side, a player never striking
    /// a companion; and the fallen are past harm.
    pub(crate) fn sets_aside(&self, striker: FighterId, defender: FighterId) -> bool {
        let Some(before) = self.fighter(defender) else { return true };
        let ally = striker != defender && self.fighter(striker).is_some_and(|by| by.side == before.side);
        self.untouched(defender) || before.dead() || ally
    }

    /// Does what a verdict does to the defender and its striker as they are now, its damage weighed by their statuses,
    /// and tells it. A player's blow that lands on a foe shares its kill, which pays everyone who shares it. Answers
    /// the verdict as it was settled; none for a blow set aside (`sets_aside`), which nothing counts.
    pub(crate) fn settle(
        &mut self,
        blow: &Blow,
        how: How,
        defender: FighterId,
        verdict: Verdict,
        hand: Option<Slot>,
    ) -> Option<Verdict> {
        self.settle_as(blow, how, defender, verdict, hand, false)
    }

    /// `settle`, a `scripted` harm (a boss's mechanic or harmful ground, `harm_share`) weighed as no foe's hit is.
    pub(crate) fn settle_as(
        &mut self,
        blow: &Blow,
        how: How,
        defender: FighterId,
        verdict: Verdict,
        hand: Option<Slot>,
        scripted: bool,
    ) -> Option<Verdict> {
        let before = self.fighter(defender).copied()?;
        // A shot on a fighter set aside strikes no one, which breaks Strikethrough's row as a miss does.
        if self.sets_aside(blow.striker, defender) {
            if matches!(blow.kind, BlowKind::Shot(_)) {
                self.shot_missed(blow.striker);
            }
            return None;
        }
        // Judged against the defender as its striker saw it: a block it cannot pay for now fells its guard.
        let verdict = combat::judge::judged_now(blow, verdict, &before);
        let harms = matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. });
        if let Some(found) = self.players.get_mut(&defender).filter(|_| harms) {
            found.struck_at = Some(self.clock);
        }
        // A collapse's crush takes what it takes whatever either side carries: no status weighs it, none crits it.
        let weighed = how != How::Crush;
        let crit = harms && weighed && crits(blow, self.fighter(blow.striker), &before);
        let verdict = if weighed { self.weighed(blow, &before, verdict, scripted) } else { verdict };
        let (verdict, shielded) = self.shielded(defender, blow, verdict);
        let held = self.held_up(defender, suffer(&before, blow, &verdict));
        let held = self.getting_away(defender, held);
        let court = self.warded(defender, held);
        let after = self.floored(defender, self.scrivener_warded(defender, court));
        self.set_fighter(defender, after);
        // The fight's heat follows what the players' side took and what it dealt and killed, their companions and
        // hands with them, each as the numbers combat is tuned for: what they dealt, a shield's share with it,
        // whatever the foe's level, and both before the balance's ease (`PLAYER_HARM`, `FOE_HARM`), so the heat paces
        // a fight as it always has. A companion's health is a player's, unraised by level, so what they take counts
        // as a player's.
        let (lost, took) = (before.health - after.health, shielded.map_or(0.0, |(took, _)| took));
        // The hollow wall's blows count for neither the heat nor a charge: it is rock, not a foe (`saltfang.rs`).
        let wall = self.hollow_wall_foe(defender);
        if self.on_players_side(defender) {
            self.director.taken(lost / crate::power::FOE_HARM);
        } else if self.on_players_side(blow.striker) && !wall {
            let level = self.foes.get(&defender).map_or(0, |foe| foe.level);
            self.director.dealt((lost + took) / gear::power::foe_health_times(level) / crate::power::PLAYER_HARM);
            if after.dead() {
                self.director.killed();
            }
        }
        if !wall {
            self.recharge(blow.striker, defender, lost + took);
        }
        // A blow too far below its foe's level to harm it shares nothing of its kill; a companion's is their leader's.
        if let Some((sharer, hand)) = self.credited(blow.striker, hand)
            && blow.damage > 0.0
            && matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. })
        {
            self.mark_struck(sharer, defender, hand);
        }
        // No weapon's perk touches a spell, its kill included.
        if !matches!(blow.kind, BlowKind::Spell(_)) {
            self.perks_after(blow.striker, defender, &verdict, after.dead());
        }
        self.verbs_after(blow, defender, &verdict, after.dead());
        self.crafts_after(blow, defender, &verdict, crit, (&before, &after));
        self.hollow_struck(blow, defender, &verdict);
        self.arts_after(blow, &before, &verdict, after.dead() && self.foes.contains_key(&defender));
        if after.dead() && self.foes.contains_key(&defender) {
            self.recharge_kill(defender);
            // An Art's spell felling it counts for its caster's quest, by its Art; the Atheric chain is no Art's.
            let art = matches!(blow.kind, BlowKind::Spell(kind) if kind != crate::atheric::CHAIN);
            self.pay_kill_by(defender, art.then_some(blow.striker).zip(crate::arts::art_of(blow.kind)));
        }
        // A spell leaves its caster's soft lock alone: it is not their blade's.
        let spell = matches!(blow.kind, BlowKind::Spell(_));
        if let Some(striker) = self.fighter(blow.striker).copied().filter(|striker| !spell && !striker.dead()) {
            self.set_fighter(blow.striker, answered(&striker, defender, &verdict));
        }
        let (kind, amount) = match verdict {
            Verdict::Parried => (EventKind::Parried, 0.0),
            Verdict::Blocked { damage, .. } => (EventKind::Blocked, damage),
            Verdict::GuardBroken { damage } => (EventKind::GuardBroken, damage),
            Verdict::Dodged { perfect: true } => (EventKind::PerfectDodge, 0.0),
            Verdict::Dodged { perfect: false } => (EventKind::Dodged, 0.0),
            Verdict::Hit { damage, .. } => (EventKind::Hit, damage),
        };
        let stroke = match blow.kind {
            BlowKind::Swing(stroke) => Some(stroke),
            _ => None,
        };
        let mut tell = |kind, amount| {
            self.events.push(Event {
                tick: self.clock,
                kind,
                how: Some(how),
                striker: blow.striker,
                defender,
                amount,
                stroke,
                crit,
                element: blow.element,
                from: self.chain_from,
            });
        };
        if let Some((took, broke)) = shielded {
            tell(EventKind::Shielded, took);
            if broke {
                tell(EventKind::ShieldBroken, 0.0);
            }
        }
        tell(kind, amount);
        if after.dead() {
            tell(EventKind::Killed, 0.0);
        } else if matches!(after.action, Action::Staggered { .. }) && !before.staggered() {
            tell(EventKind::Staggered, 0.0);
        }
        self.verdicts.push((blow.striker, defender, verdict));
        self.atheric_after(blow, defender, &before, &verdict, &after);
        self.quests_after(blow, how, defender, &verdict, after.dead() && !before.dead());
        Some(verdict)
    }

    /// The verdict as a foe's shield leaves it: the shield takes the blow's damage first, weighed by the blow's element
    /// against its own, and only what it could not hold reaches health. With it, what the shield took and whether it
    /// broke. A blow that lands, on the shield or past it, keeps a broken one down a while longer (`regrow_shields`).
    /// A shot with Every Hand strikes any shield as the shield's own element.
    fn shielded(&mut self, defender: FighterId, blow: &Blow, verdict: Verdict) -> (Verdict, Option<(f64, bool)>) {
        let clock = self.clock;
        let every_hand = matches!(blow.kind, BlowKind::Shot(_)) && self.perk_on(blow, "every_hand");
        let Some(shield) = self.foes.get_mut(&defender).and_then(|foe| foe.shield.as_mut()) else {
            return (verdict, None);
        };
        if matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. }) {
            shield.struck_at = clock;
        }
        if shield.left <= 0.0 {
            return (verdict, None);
        }
        let element = if every_hand { Some(shield.element) } else { gear::Element::from_number(blow.element) };
        let held = shield.left;
        let verdict = match verdict {
            // A blow the shield holds whole does not reach the foe at all, so it takes no Grace either.
            Verdict::Hit { damage, grace } => {
                let reached = shield.struck(damage, element);
                Verdict::Hit { damage: reached, grace: if reached > 0.0 { grace } else { 0.0 } }
            }
            Verdict::Blocked { damage, grace } => Verdict::Blocked { damage: shield.struck(damage, element), grace },
            Verdict::GuardBroken { damage } => Verdict::GuardBroken { damage: shield.struck(damage, element) },
            other => return (other, None),
        };
        let took = held - shield.left;
        (verdict, (took > 0.0).then_some((took, shield.left <= 0.0)))
    }

    /// Each tick, every living foe's broken shield that has gone a while unstruck grows back whole (`Shield::regrow`).
    pub(crate) fn regrow_shields(&mut self) {
        let clock = self.clock;
        let living = self.foes.values_mut().filter(|foe| !foe.fighter.dead());
        for shield in living.filter_map(|foe| foe.shield.as_mut()) {
            shield.regrow(clock);
        }
    }

    pub(crate) fn tell(
        &mut self,
        kind: EventKind,
        how: Option<How>,
        striker: FighterId,
        defender: FighterId,
        amount: f64,
    ) {
        let event = Event {
            tick: self.clock,
            kind,
            how,
            striker,
            defender,
            amount,
            stroke: None,
            crit: false,
            element: 0,
            from: None,
        };
        self.events.push(event);
    }

    /// Judges every waiting blow whose defender's view has reached it, or that has waited as long as a blow may.
    pub(crate) fn judge_waiting(&mut self) {
        let waiting = std::mem::take(&mut self.pending);
        for pending in waiting {
            let Some(player) = self.players.get(&pending.defender) else {
                self.group_judged(&pending, None);
                continue;
            };
            let late = self.clock.saturating_sub(pending.tick) >= crate::players::VIEW_LAG;
            let then = match player.as_it_saw(pending.tick) {
                Some(then) => *then,
                None if late => player.fighter,
                None => {
                    self.pending.push(pending);
                    continue;
                }
            };
            let before = player.as_it_saw(pending.tick.saturating_sub(u64::from(ticks(LATE)))).copied();
            self.judge_waited(&pending, &then, before.as_ref());
        }
    }

    /// One waiting blow, judged against the player as they stood when they saw it land (`before`: a little earlier).
    fn judge_waited(&mut self, pending: &Pending, then: &Fighter, before: Option<&Fighter>) {
        let feet = |fighter: &Fighter| [fighter.body.x, fighter.body.y, fighter.body.z];
        let verdict = match &pending.check {
            Check::Swing { striker, attack } if !reaches(striker, attack, feet(then), &self.blocks, &self.floor) => {
                None
            }
            Check::Shape { telegraph, .. } if !telegraph.strikes(feet(then), &self.blocks, &self.floor) => {
                // Inside its shape a moment before it landed and out of it as it did: dodged perfectly.
                let left_late = before.is_some_and(|before| telegraph.strikes(feet(before), &self.blocks, &self.floor));
                left_late.then_some(Verdict::Dodged { perfect: true })
            }
            _ => Some(judge(&pending.blow, then)),
        };
        if let Some(verdict) = verdict {
            self.settle_as(&pending.blow, pending.how, pending.defender, verdict, None, pending.scripted);
        }
        self.group_judged(pending, verdict);
    }

    /// Counts a telegraphed blow's judged defender; the last judged, a blow that found no one overreaches its foe.
    pub(crate) fn group_judged(&mut self, pending: &Pending, verdict: Option<Verdict>) {
        let Check::Shape { group, .. } = &pending.check else { return };
        let group = *group;
        let Some(entry) = self.groups.get_mut(&group) else { return };
        entry.waiting = entry.waiting.saturating_sub(1);
        match verdict {
            Some(Verdict::Dodged { perfect }) => entry.perfect |= perfect,
            Some(_) => entry.found = true,
            None => {}
        }
        if entry.waiting > 0 {
            return;
        }
        let ended = *entry;
        self.groups.remove(&group);
        self.telegraph_ended(&ended);
    }

    /// A telegraphed blow every defender has been judged against: found by no one, its foe overreaches.
    pub(crate) fn telegraph_ended(&mut self, ended: &Group) {
        if !ended.found
            && let Some(foe) = self.fighter(ended.foe).copied().filter(|foe| !foe.dead() && !foe.staggered())
        {
            self.set_fighter(ended.foe, overreached(&foe, &ended.telegraph, ended.perfect));
        }
        self.ended_telegraphs.push((ended.foe, !ended.found, ended.perfect));
    }

    /// Every shot flies a tick: one that strikes a foe is judged at once, one that strikes a player waits for their
    /// view; a shot strikes only the other side.
    pub(crate) fn fly_shots(&mut self) {
        let shots = std::mem::take(&mut self.shots);
        let everyone = self.fighters();
        // A dungeon's platforms stand where the clock puts them for every shot this tick, so their course is made once.
        let platformed = (!shots.is_empty() && !self.floor.platforms().is_empty())
            .then(|| self.shot_course(self.clock).into_owned());
        for (shot, loosed) in shots {
            let Some(side) = self.fighter(shot.owner).map(|owner| owner.side) else { continue };
            // A player the foes leave be is passed by: the shot was loosed at another.
            let bodies: Vec<(FighterId, [f64; 3])> = everyone
                .iter()
                .filter(|(id, fighter)| fighter.side != side && !fighter.dead() && !self.spares(shot.owner, *id))
                .map(|(id, fighter)| (*id, [fighter.body.x, fighter.body.y, fighter.body.z]))
                .collect();
            let course = platformed.as_deref().unwrap_or(&self.blocks);
            let flight = self.ring_stops(&shot, fly(&shot, course, &self.floor, &bodies));
            if let Flight::Stopped { at, .. } = flight
                && combat::shots::shot_numbers(shot.ranged).0 <= 0.0
            {
                self.lines.push(stopped_line(&shot, at));
            }
            match flight {
                Flight::Flying(next) => self.shots.push((next, loosed)),
                Flight::Stopped { struck: Some(defender), at } => {
                    self.shot_loosed = loosed;
                    let blow = combat::judge::shot_blow(&shot, [shot.at[0], shot.at[1]]);
                    let blow = self.empower_as(blow, defender, loosed);
                    // An arrow or a bolt covered its speed for each whole tick it flew, and in its last only as far as
                    // it went before it struck.
                    let [east, south, up] = [at[0] - shot.at[0], at[1] - shot.at[1], at[2] - shot.at[2]];
                    let last = libm::sqrt(east * east + south * south + up * up);
                    let covered =
                        combat::shots::shot_numbers(shot.ranged).0 * f64::from(shot.age) * movement::TICK_SECONDS
                            + last;
                    let blow = loosed.map_or(blow, |loosed| Self::at_range(blow, covered, &loosed.trim));
                    let blow = self.vigil(blow, covered);
                    // An arrow on a foe slain earlier this tick strikes no one alive: no lightning leaps from it.
                    let alive = self.fighter(defender).is_some_and(|foe| !foe.dead());
                    let verdict = self.blow_lands(&blow, How::Shot, defender, Check::Shot);
                    if let Some(verdict) = verdict.filter(|_| alive && loosed.is_some_and(|loosed| loosed.aimed)) {
                        self.storm_gull(&blow, defender, &verdict);
                    }
                    self.shot_loosed = None;
                }
                Flight::Stopped { struck: None, at } => {
                    self.shot_missed(shot.owner);
                    self.break_at(shot.owner, at, crate::dungeon_ground::breakables::SHOT_REACH_M);
                }
            }
        }
    }

    /// A player's ball, flown at once among the foes as the player's screen showed them (`view`), and judged against
    /// the foe it struck as `as_seen` has it. Answers where it stopped.
    pub(crate) fn shoot_seen(&mut self, shot: &combat::Shot, view: &[(FighterId, Fighter)]) -> [f64; 3] {
        let bodies: Vec<(FighterId, [f64; 3])> = view
            .iter()
            .filter(|(id, fighter)| self.foes.contains_key(id) && !fighter.dead() && !fighter.side.is_players())
            .map(|(id, fighter)| (*id, [fighter.body.x, fighter.body.y, fighter.body.z]))
            .collect();
        // A ball flies among the platforms where they stood as the shooter's screen stepped it.
        let tick = self.players.get(&shot.owner).map_or(self.clock, |found| found.riding.input().1);
        let flight = fly(shot, &self.shot_course(tick), &self.floor, &bodies);
        let (stop, struck, stopped) = match self.ring_stops(shot, flight) {
            Flight::Stopped { at, struck } => (at, struck, true),
            Flight::Flying(next) => (next.at, None, false),
        };
        if let Some(defender) = struck
            && let Some(then) = self.as_seen(defender, view)
        {
            let held = self.held(shot.owner, Slot::Ranged);
            let blow = self.empower_as(combat::judge::shot_blow(shot, [shot.at[0], shot.at[1]]), defender, held);
            // A ball's range is measured as an arrow's: the line it flew to where it struck.
            let [east, south, up] = [stop[0] - shot.at[0], stop[1] - shot.at[1], stop[2] - shot.at[2]];
            let covered = libm::sqrt(east * east + south * south + up * up);
            let blow = held.map_or(blow, |held| Self::at_range(blow, covered, &held.trim));
            let blow = self.vigil(blow, covered);
            if let Some(verdict) = self.judge_now(&blow, How::Shot, defender, &then, Some(Slot::Ranged)) {
                self.ball_after(shot, defender, &verdict);
            }
        } else {
            self.shot_missed(shot.owner);
            if stopped && struck.is_none() {
                self.break_at(shot.owner, stop, crate::dungeon_ground::breakables::SHOT_REACH_M);
            }
        }
        stop
    }

    /// A blow reaching a defender: a foe is judged at once as it stands, answering its verdict; a player waits for
    /// their view.
    pub(crate) fn blow_lands(&mut self, blow: &Blow, how: How, defender: FighterId, check: Check) -> Option<Verdict> {
        if self.players.contains_key(&defender) {
            self.pending.push(Pending { blow: *blow, how, defender, tick: self.clock, check, scripted: false });
            None
        } else {
            let then = self.fighter(defender).copied()?;
            self.judge_now(blow, how, defender, &then, Some(Slot::Ranged))
        }
    }
}
