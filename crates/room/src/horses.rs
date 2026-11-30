//! A player's horse in the room (`riding.rs` says who rides): under them while they ride; standing beside where they
//! got down, seen by everyone in the room, until they ride it again from within `RIDE_M` or whistle for it. A whistle
//! is `WHISTLE_TICKS` standing still and free; then the horse gallops to them in a straight line, from where it stands
//! within `CALL_M`, else from up to `CALL_M` off behind where they look, on a way clear of blocks, walls and water.
//! Reaching their side it stands there, called, a while, and their page mounts them. It goes with its rider out of
//! the room, and away with the horse taken off.

use crate::players::Player;
use crate::{PlayerId, Room};
use combat::fighter::Action;
use movement::{Body, Mode, TICK_SECONDS, TUNING};
use std::f64::consts::PI;

/// How long a whistle lasts, ticks: two seconds.
pub const WHISTLE_TICKS: u32 = 120;
/// How far a whistle calls a standing horse from, and how far off one called from elsewhere starts, metres.
pub const CALL_M: f64 = 40.0;
/// How near its horse a rider stands to ride it, metres, flat and up or down: past where the page offers it.
pub const RIDE_M: f64 = 4.0;
const RIDE_RISE_M: f64 = 2.0;
/// How near its rider a coming horse stops, at their side, metres.
pub const BESIDE_M: f64 = 1.4;
/// How long a coming horse runs before it stands where it got to, and how long one called waits to be mounted, ticks.
const RUN_MOST_TICKS: u32 = 600;
pub const CALLED_TICKS: u32 = 180;
/// How tall a horse stands in a block's way, and how far to its rider's right it stands as they get down, metres.
const HEIGHT_M: f64 = 1.6;
const ASIDE_M: f64 = 0.9;
/// A gallop's stride, metres: the way a horse is called along is tried at each, as it runs it.
const STRIDE_M: f64 = TUNING.ride_gallop * TICK_SECONDS;
/// The nearer starts a called horse tries where none at `CALL_M` has a clear way, metres; and the bearings off the
/// look's back it tries at each, radians: behind first, then wider to either side, never ahead.
const NEARER_M: [f64; 3] = [30.0, 20.0, 12.0];
const OFF_BACK: [f64; 7] = [0.0, PI / 6.0, -PI / 6.0, PI / 3.0, -PI / 3.0, PI / 2.0, -PI / 2.0];

/// Where a player's horse is.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Horse {
    /// Not yet known: the player's first input says whether they came riding.
    #[default]
    Unknown,
    /// Not in the room: they came on foot, or wear none.
    Away,
    Ridden,
    /// Standing at its feet, facing a way (radians clockwise from north); `called` ticks left while it waits at its
    /// rider's side to be mounted.
    Standing {
        at: [f64; 3],
        facing: f64,
        called: u32,
    },
    /// Galloping to its rider, and how many ticks it has run.
    Coming {
        at: [f64; 3],
        facing: f64,
        ran: u32,
    },
}

/// A player's horse, their whistle for it (ticks into it, while they whistle), and the bearing they last looked along.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Steed {
    pub horse: Horse,
    pub whistle: Option<u32>,
    pub look: f64,
}

/// A horse as everyone in the room sees it: whose it is, its feet, the way it faces, whether it gallops, and whether
/// it waits at its rider's side to be mounted.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct HorseSeen {
    pub player: PlayerId,
    pub at: [f64; 3],
    pub facing: f64,
    pub galloping: bool,
    pub called: bool,
}

impl Steed {
    /// Whether a page's ride, the body at `body`, is let through: riding on, the first input of one who came riding,
    /// or a horse standing within reach.
    #[must_use]
    pub fn lets_ride(&self, body: &Body) -> bool {
        match self.horse {
            Horse::Unknown | Horse::Ridden => true,
            Horse::Standing { at, .. } => {
                libm::hypot(at[0] - body.x, at[1] - body.y) <= RIDE_M && (at[2] - body.z).abs() <= RIDE_RISE_M
            }
            Horse::Away | Horse::Coming { .. } => false,
        }
    }

    /// The horse after an input: ridden while it is, standing at `aside` facing `facing` as its rider gets down, and
    /// away for one who came on foot, once their character is `known` (given back). Riding ends a whistle.
    pub fn rode(&mut self, riding: bool, aside: [f64; 3], facing: f64, known: bool) {
        self.horse = match (self.horse, riding) {
            (_, true) => Horse::Ridden,
            (Horse::Ridden, false) => Horse::Standing { at: aside, facing, called: 0 },
            (Horse::Unknown, false) if known => Horse::Away,
            (horse, false) => horse,
        };
        if riding {
            self.whistle = None;
        }
    }
}

/// Whether a body is free to whistle on: on its feet, standing still, doing nothing of the fight's and casting
/// nothing, alive.
fn whistles_on(player: &Player) -> bool {
    let body = &player.fighter.body;
    let alive = !matches!(player.standing, reach::Standing::Dead { .. });
    let idle = matches!(player.fighter.action, Action::Idle) && player.casting.releasing.is_none();
    alive && !player.mounted && body.mode == Mode::Ground && !body.moving && idle
}

/// A point `metres` from (x, y) along `bearing` (radians clockwise from north; y runs south).
fn along(x: f64, y: f64, bearing: f64, metres: f64) -> [f64; 2] {
    [x + libm::sin(bearing) * metres, y - libm::cos(bearing) * metres]
}

impl Room {
    /// A whistle begun, as asked: by one on foot, free, with a horse to ride here, not whistling already, and whose
    /// horse is not already on its way.
    pub(crate) fn whistle(&mut self, player: PlayerId) {
        let deck = matches!(self.floor, crate::Floor::Deck(_));
        let Some(found) = self.players.get_mut(&player) else { return };
        let coming = matches!(found.steed.horse, Horse::Coming { .. });
        if !deck && found.character.may_ride() && whistles_on(found) && !coming && found.steed.whistle.is_none() {
            found.steed.whistle = Some(0);
        }
    }

    /// Each tick: a whistle stopped by moving, the fight or a fall, or run out, which calls the horse; each coming
    /// horse a stride on; a called horse's wait counted down; a horse taken off gone.
    pub(crate) fn keep_horses(&mut self) {
        let ids: Vec<PlayerId> = self.players.keys().copied().collect();
        for id in ids {
            let Some(found) = self.players.get_mut(&id) else { continue };
            if !found.character.may_ride() {
                // Until their character is given back, whether they came riding is not known.
                let horse = if found.claimed { Horse::Away } else { found.steed.horse };
                found.steed = Steed { horse, whistle: None, look: found.steed.look };
                continue;
            }
            let free = whistles_on(found);
            match found.steed.whistle {
                Some(_) if !free => found.steed.whistle = None,
                Some(ticks) if ticks + 1 < WHISTLE_TICKS => found.steed.whistle = Some(ticks + 1),
                Some(_) => {
                    found.steed.whistle = None;
                    let (body, steed) = (found.fighter.body, found.steed);
                    let horse = self.called(&body, steed);
                    if let Some(found) = self.players.get_mut(&id) {
                        found.steed.horse = horse;
                    }
                }
                None => {}
            }
            self.stride(id);
        }
    }

    /// Each horse standing or coming, as everyone in the room sees it.
    #[must_use]
    pub fn horses_seen(&self) -> Vec<HorseSeen> {
        let seen = |(&player, found): (&PlayerId, &Player)| match found.steed.horse {
            Horse::Standing { at, facing, called } => {
                Some(HorseSeen { player, at, facing, galloping: false, called: called > 0 })
            }
            Horse::Coming { at, facing, .. } => Some(HorseSeen { player, at, facing, galloping: true, called: false }),
            _ => None,
        };
        self.players.iter().filter_map(seen).collect()
    }

    /// Where a horse stands as its rider at `body` gets down: `ASIDE_M` to their right, on the ground there, where it
    /// stands clear; else where they are.
    pub(crate) fn aside(&self, body: &Body) -> [f64; 3] {
        // The ground under them, which is not their feet when they get down in the air.
        let under = [body.x, body.y, movement::blocks::ground_at(&self.blocks, &self.floor, body.x, body.y, body.z)];
        let [x, y] = along(body.x, body.y, body.facing + PI / 2.0, ASIDE_M);
        let z = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, under[2] + TUNING.step);
        let clear = (z - under[2]).abs() <= TUNING.step && self.clear_between(under, [x, y, z]);
        if clear { [x, y, z] } else { under }
    }

    /// The horse a whistle calls for the body at `body`: galloping from where it stands within `CALL_M` on a clear
    /// way; else from the farthest start behind the look with one; else standing at the body's side, called.
    fn called(&self, body: &Body, steed: Steed) -> Horse {
        let feet = [body.x, body.y, body.z];
        if let Horse::Standing { at, facing, .. } = steed.horse {
            let near = libm::hypot(at[0] - body.x, at[1] - body.y) <= CALL_M;
            if near && self.way_clear(at, feet) {
                return Horse::Coming { at, facing, ran: 0 };
            }
        }
        for metres in std::iter::once(CALL_M).chain(NEARER_M) {
            for off in OFF_BACK {
                let bearing = steed.look + PI + off;
                let [x, y] = along(body.x, body.y, bearing, metres);
                // On the rider's own level first, under any floor overhead; then on higher ground there.
                for rise in [TUNING.step, metres] {
                    let from = [x, y, movement::blocks::ground_at(&self.blocks, &self.floor, x, y, body.z + rise)];
                    if self.way_clear(from, feet) {
                        return Horse::Coming { at: from, facing: bearing + PI, ran: 0 };
                    }
                }
            }
        }
        Horse::Standing { at: self.aside(body), facing: body.facing, called: CALLED_TICKS }
    }

    /// One tick of a player's horse: a coming one a gallop's stride on toward them, standing called at their side once
    /// within `BESIDE_M` on their level (else standing there, as on another floor), or where it got to if its way is
    /// blocked or it has run too long; a called one's wait run down.
    fn stride(&mut self, id: PlayerId) {
        let Some(found) = self.players.get(&id) else { return };
        let body = found.fighter.body;
        let next = match found.steed.horse {
            Horse::Coming { at, facing, ran } => {
                let (east, south) = (body.x - at[0], body.y - at[1]);
                let far = libm::hypot(east, south);
                let step = (TUNING.ride_gallop * TICK_SECONDS).min((far - BESIDE_M).max(0.0));
                let toward = libm::atan2(east, -south);
                let [x, y] = along(at[0], at[1], toward, step);
                let z = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, at[2] + TUNING.step);
                let to = [x, y, z];
                if far - step <= BESIDE_M + 1e-9 {
                    let level = (z - body.z).abs() <= RIDE_RISE_M;
                    Horse::Standing { at: to, facing: toward, called: if level { CALLED_TICKS } else { 0 } }
                } else if ran >= RUN_MOST_TICKS || !self.stride_clear(at, to) {
                    Horse::Standing { at, facing, called: 0 }
                } else {
                    Horse::Coming { at: to, facing: toward, ran: ran + 1 }
                }
            }
            Horse::Standing { at, facing, called } => Horse::Standing { at, facing, called: called.saturating_sub(1) },
            horse => horse,
        };
        if let Some(found) = self.players.get_mut(&id) {
            found.steed.horse = next;
        }
    }

    /// Whether a horse gallops the straight way from `from` to `to`, tried every `STRIDE_M`: a stride clear at each,
    /// ending on the level of `to`, so a horse under a bridge or on another floor is not called the way below.
    fn way_clear(&self, from: [f64; 3], to: [f64; 3]) -> bool {
        let far = libm::hypot(to[0] - from[0], to[1] - from[1]);
        let steps = (far / STRIDE_M).ceil().max(1.0);
        let (mut at, mut step) = (from, 1.0);
        while step <= steps {
            let share = step / steps;
            let (x, y) = (from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share);
            let z = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, at[2] + TUNING.step);
            if !self.stride_clear(at, [x, y, z]) {
                return false;
            }
            (at, step) = ([x, y, z], step + 1.0);
        }
        (at[2] - to[2]).abs() <= RIDE_RISE_M
    }

    /// Whether a horse goes from `from` to `to`, a stride or a sample apart: no wall across it, no block in its way
    /// there, a rise or drop no steeper than a body walks, ground over the sea on land, and inside the room's section
    /// where it has one.
    fn stride_clear(&self, from: [f64; 3], to: [f64; 3]) -> bool {
        let flat = libm::hypot(to[0] - from[0], to[1] - from[1]).max(1e-6);
        let steep = (to[2] - from[2]).abs() > TUNING.slope * flat + TUNING.step;
        let dry = !matches!(self.floor, crate::Floor::Land(..) | crate::Floor::Island(_)) || to[2] > 0.0;
        let inside = self.section.as_ref().is_none_or(|section| reach::inside(&section.ring, to[0], to[1]));
        !steep && dry && inside && self.clear_between(from, to)
    }

    /// No wall across the move from `from` to `to`, and room for a horse's height at `to`.
    fn clear_between(&self, from: [f64; 3], to: [f64; 3]) -> bool {
        use movement::Terrain;
        let walled = self.floor.walled_at((from[0], from[1]), (to[0], to[1]), from[2]);
        !walled && movement::blocks::room_at(&self.blocks, to[0], to[1], to[2], HEIGHT_M)
    }
}
