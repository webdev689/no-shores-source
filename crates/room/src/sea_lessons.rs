//! The Harbourmaster's sailing lesson at sea: each tick, a captain whose task asks a sailing act is watched as the sea
//! sails their ship (`gear::quests::SailAct`): aboard at sea, under way, turned off a heading, the pace dial moved
//! under way, and the held map raised (the page's word, `charted`). The gunnery comes last: once it is the only act
//! left, a struck Tithe hulk is laid off the captain's beam within a broadside's reach, in a fight of their own, so the
//! first shot can strike it; a ball of theirs that strikes it is the act, and it goes down. It lays nothing and pays
//! nothing as it goes down, and no one boards it.

use super::Sea;
use crate::PlayerId;
use crate::battle::SeaFight;
use crate::coast::{leg_meets_land, on_land};
use crate::hostiles::Hostile;
use crate::sea::Coast;
use core::f64::consts::{PI, TAU};
use gear::quests::{Event, Goal, Sail, SailAct};
use naval::damage::State;
use naval::fight::{CAPTAIN, End, Event as FightEvent, Sailor};
use naval::ranks::{Commission, GREY_TITHE, Rank};
use naval::shots::ShotEvent;
use std::collections::BTreeMap;

/// The first number the hulks take among the sea's ships: each captain's is this and their own player's number.
pub const HULK_FROM: u32 = 0xF000_0000;
/// How far off the captain's ship the hulk is laid, metres: well within a Sloop's 149 m throw.
pub const HULK_OFF_M: f64 = 100.0;
/// How long the captain sails on with the gunnery the only act left before the hulk is laid, seconds: the held map's
/// step ticks, and the gunnery's is read, before the fight begins.
pub const HULK_AFTER_S: f64 = 3.0;
/// How far from the hulk a captain sails, their ball not yet in it, before it leaves their fight, metres; it is laid
/// off their beam again once the wait is over.
pub const HULK_LEFT_M: f64 = 600.0;
/// How clear of every coast the hulk lies, metres, so it rides on open water and not on a shore.
const HULK_CLEAR_M: i64 = 40;
/// Where the hulk is tried, degrees clockwise off the captain's heading, in turn: abeam to starboard, then to port,
/// then each side forward and aft of the beam, so their broadside bears on it, or nearly.
const HULK_BEARINGS_DEG: [f64; 6] = [90.0, -90.0, 60.0, -60.0, 120.0, -120.0];
/// How far the captain turns off a heading under way before the step is done, radians.
pub const STEERED_RAD: f64 = PI / 6.0;

/// The hulk's number among the sea's ships for a captain, and the captain a number belongs to, if it is a hulk's.
#[must_use]
pub fn hulk_of(player: PlayerId) -> u32 {
    HULK_FROM | player
}

#[must_use]
pub fn hulks_captain(id: u32) -> Option<PlayerId> {
    (id & HULK_FROM == HULK_FROM).then_some(id & !HULK_FROM)
}

/// What the sea keeps for the lesson: each captain's heading and pace as last seen and how far they have turned since
/// the lesson began, and the tick since which each captain's only act left is the gunnery, at sea and in no fight.
#[derive(Debug, Default)]
pub struct Lessons {
    helmed: BTreeMap<PlayerId, Helmed>,
    gunnery: BTreeMap<PlayerId, u64>,
}

#[derive(Debug, Clone, Copy)]
struct Helmed {
    heading: f64,
    pace: u16,
    under_way: bool,
    turned: f64,
}

/// The acts of sailing a captain's task asks that are not yet done.
fn asked(character: &gear::Character) -> Vec<SailAct> {
    let sails = character.goals_unmet().filter_map(|(_, goal)| match &goal.goal {
        Goal::Sail(Sail { act }) => Some(*act),
        _ => None,
    });
    sails.collect()
}

/// The turn from one heading to another, the short way round, radians.
fn turn_between(from: f64, to: f64) -> f64 {
    let turn = (to - from).rem_euclid(TAU);
    if turn > PI { TAU - turn } else { turn }
}

impl Sea {
    /// The page's word that the player raised the held map at the helm: told to their task if it asks it.
    pub fn charted(&mut self, player: PlayerId) {
        let asks =
            self.harbour.characters.get(&player).is_some_and(|character| asked(character).contains(&SailAct::Map));
        if asks {
            self.tell_sea(player, &Event::Sail(SailAct::Map));
        }
    }

    /// Each tick: each captain whose task asks a sailing act is watched and told each act done; a captain whose only
    /// act left is the gunnery, at sea and in no fight for `HULK_AFTER_S`, is laid their hulk; a ball that strikes a
    /// hulk is told and sinks it, and a hulk leaves a fight whose captain sails off; a captain whose task asks no
    /// sailing is forgotten.
    pub(super) fn keep_lessons(&mut self) {
        let mut told: Vec<(PlayerId, SailAct)> = Vec::new();
        let mut due = Vec::new();
        for (player, berth) in &self.berths {
            let Some(character) = self.harbour.characters.get(player) else { continue };
            let acts = asked(character);
            if acts.is_empty() {
                self.lessons.helmed.remove(player);
                self.lessons.gunnery.remove(player);
                continue;
            }
            let fighting = self.fights.fighting(*player);
            let ship = berth.sailing.as_ref().map(|sailing| sailing.ship);
            let under_way = ship.is_some_and(|ship| ship.rate > 0) && !fighting;
            let helmed = ship.map(|ship| {
                let was = self.lessons.helmed.get(player).copied();
                let was = was.unwrap_or(Helmed { heading: ship.heading, pace: ship.pace, under_way, turned: 0.0 });
                // Only a turn made under way is steering: a ship putting to sea turns onto its course's first leg.
                let steered = was.under_way && under_way;
                let turned = was.turned + if steered { turn_between(was.heading, ship.heading) } else { 0.0 };
                (was, Helmed { heading: ship.heading, pace: ship.pace, under_way, turned })
            });
            for act in &acts {
                let done = match act {
                    SailAct::Board => true,
                    SailAct::Sail => under_way,
                    SailAct::Steer => helmed.is_some_and(|(_, now)| now.turned >= STEERED_RAD),
                    // The page eases the pace to the world's own while the view is close on the ship: only the ladder's
                    // paces are trimmed, as sailing on at a click's ×60 and a voyage planned at ×200 set them.
                    SailAct::Trim => helmed.is_some_and(|(was, now)| {
                        let dialed = |pace: u16| super::PACES.contains(&pace);
                        was.under_way && under_way && dialed(was.pace) && dialed(now.pace) && now.pace != was.pace
                    }),
                    SailAct::Map | SailAct::Fire => false,
                };
                if done {
                    told.push((*player, *act));
                }
            }
            if let Some((_, now)) = helmed {
                self.lessons.helmed.insert(*player, now);
            }
            if acts == [SailAct::Fire] && ship.is_some() && !fighting {
                let since = *self.lessons.gunnery.entry(*player).or_insert(self.clock);
                if (self.clock - since) as f64 * movement::TICK_SECONDS >= HULK_AFTER_S - 1e-9 {
                    due.push(*player);
                }
            } else {
                self.lessons.gunnery.remove(player);
            }
        }
        self.lessons.helmed.retain(|player, _| self.berths.contains_key(player));
        told.extend(self.keep_hulks());
        for player in due {
            self.lay_hulk(player);
        }
        for (player, act) in told {
            self.tell_sea(player, &Event::Sail(act));
        }
    }

    /// The hulks' fights: each ball of its captain's own that struck a hulk this tick is their act, and sinks it; and
    /// a hulk still afloat whose captain lies past `HULK_LEFT_M` of it leaves their fight, which ends.
    fn keep_hulks(&mut self) -> Vec<(PlayerId, SailAct)> {
        let mut struck = Vec::new();
        for fought in &mut self.fights.list {
            let Some(player) = hulk_in(fought) else { continue };
            // A strike names only the ship struck: the ball's own word names whose it was.
            let own_ship = fought.crews.get(&player).map(|crew| crew.ship);
            let theirs = |event: &FightEvent| match event {
                FightEvent::Shot(ShotEvent::Hit { shooter, target, .. }) => {
                    *target == CAPTAIN && Some(*shooter) == own_ship
                }
                _ => false,
            };
            if fought.events.iter().any(theirs) {
                struck.push((player, SailAct::Fire));
            }
            let own = own_ship.and_then(|ship| fought.fight.vessel(ship)).map(|it| it.ship);
            let Some(vessel) = fought.fight.ships.get_mut(&CAPTAIN) else { continue };
            let afloat = vessel.damage.state == State::Struck;
            let off = own.is_some_and(|own| libm::hypot(own.x - vessel.ship.x, own.y - vessel.ship.y) > HULK_LEFT_M);
            if let Sailor::Captain(command) = &mut vessel.sailor
                && afloat
                && off
                && command.gone.is_none()
            {
                command.gone = Some(End::Gone);
            }
        }
        for (player, _) in &struck {
            self.fights.scuttle_by(hulk_of(*player));
        }
        struck
    }

    /// Lays a captain's hulk off their ship, where `hulk_spot` finds it water, in a fight of their own: a Grey Tithe
    /// Sloop of the lowest rank on their heading, its colours struck and its hull at the share it struck at, hove to,
    /// never scuttled until their ball is in; their own ship hove to.
    fn lay_hulk(&mut self, player: PlayerId) {
        let Some(own) = self.berths.get(&player).and_then(|berth| berth.sailing.as_ref()).map(|it| it.ship) else {
            return;
        };
        let Some(at) = self.hulk_spot([own.x, own.y], own.heading) else { return };
        let hostile = hulk_at(player, at, own.heading);
        let time = self.clock as f64 * movement::TICK_SECONDS;
        let Some(own) = super::heave_to((&mut self.berths, &mut self.aboard, &mut self.harbour), player) else {
            return;
        };
        self.lessons.gunnery.remove(&player);
        let weather = self.weather.at(at, time);
        self.fights.begin_met(own, &hostile, (weather, &self.coasts), time);
        let Some(fought) = self.fights.list.last_mut() else { return };
        let clock = fought.fight.clock;
        let Some(vessel) = fought.fight.ships.get_mut(&CAPTAIN) else { return };
        (vessel.ship.rung, vessel.ship.ahead, vessel.ship.abeam, vessel.ship.sail_way) = (0, 0.0, 0.0, 0.0);
        vessel.damage.state = State::Struck;
        vessel.damage.hull = vessel.damage.max_hull * vessel.damage.struck_at;
        if let Sailor::Captain(command) = &mut vessel.sailor {
            (command.struck_at, command.boarded) = (Some(clock), true);
        }
    }

    /// Where a captain's hulk is laid: `HULK_OFF_M` off their ship on the first of `HULK_BEARINGS_DEG` off their
    /// heading whose water lies `HULK_CLEAR_M` clear of every coast, a rolled island's too, over no land from them;
    /// none where no such water is.
    fn hulk_spot(&self, from: [f64; 2], heading: f64) -> Option<[f64; 2]> {
        let start = super::whole(&from)?;
        let coasts: Vec<&Coast> = self.coasts.iter().chain(self.islands.coasts()).collect();
        HULK_BEARINGS_DEG.iter().find_map(|off| {
            let bearing = heading + off.to_radians();
            let at = [from[0] + libm::sin(bearing) * HULK_OFF_M, from[1] - libm::cos(bearing) * HULK_OFF_M];
            let point = super::whole(&at)?;
            let shore = coasts.iter().any(|coast| coast.within(point, HULK_CLEAR_M));
            let land =
                || on_land(coasts.iter().copied(), point) || leg_meets_land(coasts.iter().copied(), start, point);
            (!shore && !land()).then_some(at)
        })
    }
}

/// A captain's hulk as it is laid: a Grey Tithe Sloop of the lowest rank, hove to on `heading`.
fn hulk_at(player: PlayerId, at: [f64; 2], heading: f64) -> Hostile {
    let commission = Commission { faction: GREY_TITHE, rank: Rank::Minor };
    Hostile::standing(hulk_of(player), player, commission, at, heading, false)
}

/// The captain a fight's hulk is laid for, if it holds one.
#[must_use]
pub fn hulk_in(fought: &SeaFight) -> Option<PlayerId> {
    fought.hostiles.get(&CAPTAIN).and_then(|hostile| hulks_captain(hostile.id))
}

#[cfg(test)]
#[path = "sea_lessons_tests.rs"]
mod tests;
