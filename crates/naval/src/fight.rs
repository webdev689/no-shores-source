//! A fight at sea: players' ships in their own hulls and captains of each faction in their ranks', the balls between
//! them, and the harm they do, stepped together a tick at a time. Each player orders their own helm, a lay (the look's
//! bearing off their bow and its range), the fire, the brace and the load; each captain decides for itself whom it
//! fights, a player or a captain of another faction. A ball strikes only a ship under another flag. One seeded stream
//! decides every chance, in a fixed order, so a fight is the same on every machine.

use crate::arms::{Arms, arms_of, posed};
use crate::ballistics::Ball;
use crate::boost::Boost;
use crate::captain::odds::Power;
use crate::captain::{Captain, ENGAGE_RANGE, Mode, Own, Sighting};
use crate::damage::{Damage, SINK_CLEAR_M, SINK_LIST_DEG, SINK_PITCH_DEG, State};
use crate::gunnery::Guns;
use crate::guns::Shot;
use crate::night::{night_sight, runs_dark};
use crate::random::Mulberry32;
use crate::rigging::Rigging;
use crate::shots::{Flag, ShipId};
use sailing::pose::{Pose, shallower};
use sailing::ship::{Helm, Ship};
use sailing::waters::Waters;
use sailing::{Hull, HullKind};
use std::collections::BTreeMap;

/// The numbers a one-captain fight gives its two ships (`Fight::begin`).
pub const PLAYER: ShipId = 0;
pub const CAPTAIN: ShipId = 1;
/// A captain is put to sea this far from the ship it is called to (metres), then brought in close (`call_captain`),
/// and leaves the fight once every player's ship is past this, unless fighting.
pub const SPAWN_RING: [f64; 2] = [650.0, 1000.0];
pub const SPAWN_TRIES: u32 = 10;
pub const DESPAWN_BEYOND: f64 = 1900.0;
/// No mending with a hostile ship nearer than this (metres).
pub const HOSTILE_NEAR_M: f64 = 700.0;
/// The rest of the volley that made a ship strike, this long after (seconds), cannot sink it.
pub const STRUCK_GRACE_S: f64 = 2.0;
/// A captain who struck lies hove to this long (seconds) for a player to board; with no one aboard by then, scuttled.
pub const STRUCK_HOLD_S: f64 = 90.0;
/// How much faster every ship rows in a sea fight than at sea (half again, and a fifth on that; it sails twice that,
/// `FIGHT_SAIL`), and how much faster it swings and answers its helm.
pub const FIGHT_PACE: f64 = 1.8;
pub const FIGHT_TURN: f64 = 2.0;

/// A ship in the fight: its hull, its helm's numbers, how it lies, its hurts, its guns, its burst, and who sails it.
#[derive(Debug, Clone, PartialEq)]
pub struct Vessel {
    pub hull: HullKind,
    pub ship: Ship,
    pub pose: Pose,
    pub damage: Damage,
    pub guns: Guns,
    pub rigging: Rigging,
    pub boost: Boost,
    pub sailor: Sailor,
}

/// Who sails a ship: a player, by their orders; or a captain, by its own lights.
#[derive(Debug, Clone, PartialEq)]
pub enum Sailor {
    Player,
    Captain(Box<Command>),
}

/// A captain in command: its mind, how deep it settles going down, when it struck, and how it left the fight.
#[derive(Debug, Clone, PartialEq)]
pub struct Command {
    pub mind: Captain,
    pub under: f64,
    pub struck_at: Option<f64>,
    pub gone: Option<End>,
    /// Whether players went aboard it after it struck: it is no longer scuttled at `STRUCK_HOLD_S`.
    pub boarded: bool,
    /// Since when (the fight's clock) it has been out of every foe's guns' reach, not engaging, engaged by no captain,
    /// and neither struck nor going down.
    pub out_of_reach_since: Option<f64>,
}

impl Vessel {
    #[must_use]
    pub fn flag(&self) -> Flag {
        match &self.sailor {
            Sailor::Player => Flag::Player,
            Sailor::Captain(command) => Flag::numbered(command.mind.commission.faction),
        }
    }

    /// Its command, if a captain sails it.
    #[must_use]
    pub fn command(&self) -> Option<&Command> {
        match &self.sailor {
            Sailor::Player => None,
            Sailor::Captain(command) => Some(command),
        }
    }

    /// Its arms: its hull's.
    #[must_use]
    pub fn arms(&self) -> &'static Arms {
        arms_of(self.hull)
    }

    /// Whether it is still in the fight: a captain who has sunk or sailed off is not.
    #[must_use]
    pub fn in_fight(&self) -> bool {
        self.command().is_none_or(|command| command.gone.is_none())
    }
}

/// The player's lay: the look's bearing off their bow (degrees, to starboard), how far out it meets the water, and
/// its ray (the aim eye, then the way it looks; any length), if given.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Aim {
    pub bearing_deg: f64,
    pub range_m: f64,
    pub ray: Option<[[f64; 3]; 2]>,
}

/// What a player orders for a tick: their helm, the lay they hold, whether they fire it (a release: one tick),
/// their brace held, a load to take (a press), and whether they tap for a burst (a press: `Boost`).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Orders {
    pub helm: Helm,
    pub aim: Option<Aim>,
    pub fire: bool,
    pub brace: bool,
    pub load: Option<Shot>,
    pub boost: bool,
}

/// The fight: its clock (seconds), its stream of chances, its ships by number, the balls aloft, each player's
/// stem as the ram's law keeps it, and whether it is an ambush (`Fight::ambush`), which keeps rules of its own.
#[derive(Debug, Clone, PartialEq)]
pub struct Fight {
    pub clock: f64,
    draws: Mulberry32,
    pub ships: BTreeMap<ShipId, Vessel>,
    pub balls: Vec<Ball>,
    stems: BTreeMap<ShipId, ram::Stem>,
    /// Each player's ship as its own gear fits it (`fitting.rs`).
    fittings: BTreeMap<ShipId, fitting::Fitting>,
    /// Each ship a Web's balls struck in the rigging: until when, and the share of its turn it costs.
    webbed: BTreeMap<ShipId, (f64, f64)>,
    /// The fire barrels afloat (`fight_barrels.rs`), and the number the next one rolled takes.
    pub barrels: Vec<barrels::FireBarrel>,
    next_barrel: u32,
    ambush: bool,
    /// The daylight over the fight (0 night to 1 day), as its room reads the sky there: by night its captains' lookouts
    /// see a ship as her lanterns show her (`night::night_sight`). Day until the room says.
    pub daylight: f64,
}

/// Whether water at a point is deep enough to float `hull`.
fn floats(waters: &impl Waters, hull: &Hull, x: f64, y: f64, time: f64) -> bool {
    !shallower(&waters.at(x, y, time), hull.draught_m)
}

/// How deep a ship of `arms` settles for its highest point to end `SINK_CLEAR_M` under at its last list and trim.
fn sink_depth(seed: u32, arms: &Arms) -> f64 {
    let ship = Ship { x: 0.0, y: 0.0, heading: 0.0, ahead: 0.0, abeam: 0.0, turn: 0.0, sail_way: 0.0, rung: 0 };
    let side = if seed & 1 == 1 { 1.0 } else { -1.0 };
    let end = if seed & 2 == 2 { -1.0 } else { 1.0 };
    let last = Pose {
        heave: 0.0,
        pitch: (end * SINK_PITCH_DEG).to_radians(),
        roll: (side * SINK_LIST_DEG).to_radians(),
        aground: false,
    };
    let boxes = std::iter::once(&arms.hull).chain(arms.sails.iter());
    let corners = boxes.flat_map(|[low, high]| {
        (0..8).map(move |at| {
            [
                if at & 1 == 0 { low[0] } else { high[0] },
                if at & 2 == 0 { low[1] } else { high[1] },
                if at & 4 == 0 { low[2] } else { high[2] },
            ]
        })
    });
    corners.map(|corner| posed(&ship, &last, corner)[2]).fold(0.0, f64::max) + SINK_CLEAR_M
}

pub(crate) fn carry_of(ship: &Ship) -> [f64; 3] {
    let way = crate::captain::course::velocity_of(ship);
    [way[0], way[1], 0.0]
}

/// A ship as a captain's lookout sees it under `daylight`: a player's always shows her lanterns, a captain's as
/// `night::runs_dark` says.
fn sighting_of(id: ShipId, vessel: &Vessel, daylight: f64) -> Sighting {
    let damage = &vessel.damage;
    let (power, lit) = match vessel.command() {
        None => (Power::player_in(vessel.hull, damage.hull_share()), true),
        Some(Command { mind, .. }) => {
            (mind.power(damage), !runs_dark(mind.commission.faction, mind.mode == Mode::Flee))
        }
    };
    Sighting {
        id,
        hull: vessel.hull,
        ship: vessel.ship,
        level: vessel.pose.heave,
        hull_share: damage.hull_share(),
        power,
        seen_to: night_sight(ENGAGE_RANGE, daylight, lit),
    }
}

/// A captain's ship of `hull` as it works it, in the wind, from its parts: its command is borrowed apart from them.
fn own_of<'vessel>(
    hull: HullKind,
    (ship, pose): (&'vessel Ship, &'vessel Pose),
    (damage, guns): (&'vessel Damage, &'vessel Guns),
    wind: [f64; 2],
) -> Own<'vessel> {
    Own { ship, pose, damage, guns, arms: arms_of(hull), hull: hull.hull(), wind }
}

impl Fight {
    /// An empty fight whose every chance is drawn from `seed`.
    #[must_use]
    pub fn new(seed: u32) -> Self {
        let ships = BTreeMap::new();
        let (balls, stems, fittings) = (Vec::new(), BTreeMap::new(), BTreeMap::new());
        let webbed = BTreeMap::new();
        Self {
            clock: 0.0,
            draws: Mulberry32::new(seed),
            ships,
            balls,
            stems,
            fittings,
            webbed,
            barrels: Vec::new(),
            next_barrel: 0,
            ambush: false,
            daylight: 1.0,
        }
    }

    /// The captain numbered `id`, just enlisted, raised to `strength` (`Captain::raised`): its hull and men, sound, and
    /// its guns' harm, that many times its rank's.
    pub fn raise(&mut self, id: ShipId, strength: f64) {
        let Some(vessel) = self.ships.get_mut(&id) else { return };
        let Sailor::Captain(command) = &mut vessel.sailor else { return };
        command.mind = command.mind.clone().raised(strength);
        vessel.damage = command.mind.commission.damage_in(vessel.hull, strength);
    }

    /// A ship leaves the fight: the captains forget it; balls it fired fly on, and barrels it rolled float on.
    pub fn leave(&mut self, id: ShipId) {
        self.ships.remove(&id);
        self.stems.remove(&id);
        self.fittings.remove(&id);
        self.webbed.remove(&id);
        for vessel in self.ships.values_mut() {
            if let Sailor::Captain(command) = &mut vessel.sailor {
                command.mind.forget(id);
            }
        }
    }

    /// Players go aboard a captain who struck: it is no longer scuttled at `STRUCK_HOLD_S`. Answers whether it lies
    /// struck for them.
    pub fn board(&mut self, id: ShipId) -> Option<Event> {
        let vessel = self.ships.get_mut(&id).filter(|vessel| vessel.damage.state == State::Struck)?;
        let Sailor::Captain(command) = &mut vessel.sailor else { return None };
        let first = !command.boarded;
        command.boarded = true;
        first.then_some(Event::Boarding { ship: id })
    }

    /// A captain's ship scuttled: it goes down where it lies. Answers what that brought.
    pub fn scuttle(&mut self, id: ShipId) -> Vec<Event> {
        let Some(vessel) = self.ships.get_mut(&id) else { return Vec::new() };
        if vessel.command().is_none() || !matches!(vessel.damage.state, State::Afloat | State::Struck) {
            return Vec::new();
        }
        vessel.damage.scuttle();
        vec![Event::State { ship: id, state: State::Sinking }, Event::Sinking { ship: id }]
    }

    #[must_use]
    pub fn vessel(&self, id: ShipId) -> Option<&Vessel> {
        self.ships.get(&id)
    }

    /// How the fight ended, once it has had captains and every one has left it: the last one's way out.
    #[must_use]
    pub fn over(&self) -> Option<End> {
        let mut last = None;
        for command in self.ships.values().filter_map(Vessel::command) {
            last = Some(command.gone?);
        }
        last
    }

    /// Whether an ambush is won: it had captains and every one is beaten, sunk, going down or struck (its crew have
    /// given up the fight). Any other fight is never beaten: it is over only once its captains have left it.
    #[must_use]
    pub fn beaten(&self) -> bool {
        let beaten = |vessel: &Vessel| matches!(vessel.damage.state, State::Struck | State::Sinking | State::Sunk);
        let mut captains = self.ships.values().filter(|vessel| vessel.command().is_some()).peekable();
        self.ambush && captains.peek().is_some() && captains.all(beaten)
    }

    /// Every number the fight holds, in a fixed order: what its fingerprint is taken over.
    #[must_use]
    pub fn numbers(&self) -> Vec<f64> {
        let flag = |on: bool| f64::from(u8::from(on));
        let mut numbers = vec![self.clock, f64::from(self.draws.state())];
        for (id, vessel) in &self.ships {
            numbers.push(f64::from(*id));
            numbers.extend(vessel.ship.to_floats());
            numbers.extend(vessel.pose.to_floats());
            numbers.extend(vessel.damage.numbers());
            numbers.extend(vessel.guns.numbers());
            numbers.extend(vessel.rigging.numbers());
            numbers.extend(vessel.boost.numbers());
            let Some(command) = vessel.command() else {
                numbers.push(-1.0);
                continue;
            };
            let gone = match command.gone {
                None => 0.0,
                Some(End::Sunk) => 1.0,
                Some(End::Gone) => 2.0,
            };
            numbers.extend([command.struck_at.unwrap_or(-1.0), vessel.damage.struck_at, command.under, gone]);
            numbers.push(flag(command.boarded));
            numbers.extend(command.mind.numbers());
        }
        for ball in &self.balls {
            numbers.extend(ball.start.into_iter().chain(ball.launch));
            numbers.extend([ball.born, f64::from(ball.shooter), ball.flown, flag(ball.fired)]);
            numbers.push(flag(ball.flag != Flag::Player));
            numbers.push(ball.rigged.len() as f64);
            numbers.extend(ball.rigged.iter().map(|ship| f64::from(*ship)));
        }
        for (id, stem) in &self.stems {
            numbers.push(f64::from(*id));
            numbers.extend(stem.numbers());
        }
        for barrel in &self.barrels {
            numbers.extend(barrel.numbers());
        }
        numbers
    }

    /// The ships of one kind still in the fight, by number: the captains', or the players'.
    fn ids(&self, captains: bool) -> Vec<ShipId> {
        let wanted = |vessel: &Vessel| vessel.in_fight() && vessel.command().is_some() == captains;
        self.ships.iter().filter(|(_, vessel)| wanted(vessel)).map(|(id, _)| *id).collect()
    }

    /// Every ship the captain `of` may fight, by number, as it sees them: each player's and each captain's of another
    /// faction still in the fight and afloat. A captain who has struck, or a ship going down, is no one's enemy.
    fn sightings(&self, of: ShipId) -> Vec<Sighting> {
        let Some(own) = self.ships.get(&of).map(Vessel::flag) else { return Vec::new() };
        let foe = |vessel: &Vessel| vessel.flag() != own && vessel.in_fight() && vessel.damage.fighting();
        let foes = self.ships.iter().filter(|(_, vessel)| foe(vessel));
        foes.map(|(id, vessel)| sighting_of(*id, vessel, self.daylight)).collect()
    }
}

#[path = "fight_barrels.rs"]
pub mod barrels;
#[path = "fight_events.rs"]
mod events;
#[path = "fight_exotics.rs"]
pub mod exotics;
pub use events::{End, Event, Part, Piece, Refusal};
#[path = "fitting.rs"]
pub mod fitting;
#[path = "fight_helm.rs"]
mod helm;
pub use helm::{FIGHT_SAIL, Hurts, sail_hurt};
#[path = "fight_begin.rs"]
mod begin;
#[path = "fight_close.rs"]
mod close;
pub use close::CLOSE_IN_M;
#[path = "fight_ram.rs"]
mod ram;
#[path = "fight_step.rs"]
mod step;

#[cfg(test)]
#[path = "fight_fleet_tests.rs"]
mod fleet_tests;
#[cfg(test)]
#[path = "fight_ram_tests.rs"]
mod ram_tests;
#[cfg(test)]
#[path = "fight_tests.rs"]
mod tests;

#[cfg(test)]
#[path = "fight_ambush_tests.rs"]
mod ambush_tests;
#[cfg(test)]
#[path = "fight_class_tests.rs"]
mod class_tests;
#[cfg(test)]
#[path = "fight_ending_tests.rs"]
mod ending_tests;
#[cfg(test)]
#[path = "fight_factions_tests.rs"]
mod faction_tests;
#[cfg(test)]
#[path = "fight_night_tests.rs"]
mod night_tests;
