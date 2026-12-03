//! Fishing off the player's own deck at sea: each step of their walk carries the rod's buttons, and the line is played
//! once a step as on land (`angling.rs`), in the deck's own frame. A cast is taken only with the rod held, the ship at
//! rest and in no fight, the look off the deck over the sea; refused, it is told (`CAST_REFUSED`). The catch is rolled
//! for the water the line lands in: off the deck, its night and storm by the sky over it, and a school's where one
//! stands (`fishing::schools`). The schools within `fishing::schools::TOLD_M` of each ship are told to its player;
//! none stands over land or in home waters.

use super::Sea;
use crate::PlayerId;
use crate::angling::{Angling, LINGER_TICKS, ROD_HELD, ROD_PUT_AWAY, STRAY_M, waters_at};
use fishing::fish::Place;
use fishing::schools::{School, TOLD_M, landed_in, near};
use fishing::{Catch, Ended, Phase, Pressed};
use gear::Refusal;
use world::waters::Holder;

/// What the sea tells a player whose cast it refused: the code, its tick, and the refusal's answer number.
pub const CAST_REFUSED: f64 = 26.0;
/// The stream the sea's catches are rolled on, apart from its flotsam's.
const CATCH_STREAM: u64 = 0x0F15_F15A;
/// How far the look's cast point stands off the deck's edge before it is over the sea, metres.
const OFF_DECK_M: f64 = 0.2;

impl Sea {
    /// World time now, seconds, to the minute the host set.
    fn world_s(&self) -> f64 {
        sky::clock::world_seconds(self.minute as f64 * 60_000.0)
    }

    /// A point of a ship's deck (x to its starboard, y to its stern) in the world, the ship at `at` heading `heading`.
    fn deck_to_world(ship: &super::Ship, [across, aft]: [f64; 2]) -> [f64; 2] {
        let (sine, cosine) = (libm::sin(ship.heading), libm::cos(ship.heading));
        [ship.x + cosine * across - sine * aft, ship.y + sine * across + cosine * aft]
    }

    /// The schools standing now within `TOLD_M` of (x, y): in open water held by no home port.
    #[must_use]
    pub fn schools_near(&self, at: [f64; 2]) -> Vec<School> {
        let open = |school: &School| {
            self.chart.water([school.x, school.y]).is_some_and(|(water, _)| water.holder != Holder::Home)
        };
        near(at[0], at[1], TOLD_M, self.world_s()).into_iter().filter(open).collect()
    }

    /// Why a player aboard may not cast now, or none: the rod held, their ship at sea at rest and in no fight, and the
    /// cast's point 3 m along the look off their deck, over the sea.
    fn deck_cast_refused(&self, player: PlayerId, yaw: f64) -> Option<Refusal> {
        // A player with no character holds no rod, and one with no ship has no deck to cast from.
        let Some(character) = self.harbour.characters.get(&player) else { return Some(Refusal::NoRod) };
        let Some(berth) = self.berths.get(&player) else { return Some(Refusal::ShipNotAtRest) };
        let at_rest = berth.sailing.as_ref().is_some_and(|sailing| sailing.course.is_empty());
        let Some(aboard) = self.aboard.get(&player) else { return Some(Refusal::NoWater) };
        let ahead = [
            aboard.body.x + libm::sin(yaw) * fishing::tuning::CAST_AHEAD_M,
            aboard.body.y - libm::cos(yaw) * fishing::tuning::CAST_AHEAD_M,
        ];
        let on_deck = self.over_own_deck(player, ahead);
        if !character.catches.rod {
            Some(Refusal::NoRod)
        } else if self.fights().any(|(fighting, _)| fighting == player) {
            Some(Refusal::FishingInFight)
        } else if !at_rest {
            Some(Refusal::ShipNotAtRest)
        } else if on_deck {
            Some(Refusal::NoWater)
        } else {
            None
        }
    }

    /// Whether a point in a player's deck's frame is over their deck, or within `OFF_DECK_M` of its edge.
    fn over_own_deck(&self, player: PlayerId, [across, aft]: [f64; 2]) -> bool {
        let hull = super::ports::hull_sailed(&self.harbour.characters, player);
        let deck = self.decks.hulls.get(usize::from(hull.number())).unwrap_or(&self.deck);
        let [[west, north], [east, south]] = deck.bounds;
        across > west - OFF_DECK_M && across < east + OFF_DECK_M && aft > north - OFF_DECK_M && aft < south + OFF_DECK_M
    }

    /// Each tick, after the steps aboard: every line off a deck played on each step taken, cast where the sea allows
    /// it; a line put away once its ship gets under way or fights; an ended line paid, then let go once it lingered.
    pub(crate) fn keep_deck_lines(&mut self) {
        let players: Vec<PlayerId> = self.aboard.keys().copied().collect();
        for player in players {
            let Some(rods) = self.aboard.get_mut(&player).map(|aboard| std::mem::take(&mut aboard.rods)) else {
                continue;
            };
            for (rod, yaw) in rods {
                self.deck_step(player, rod, yaw);
            }
            self.keep_deck_line(player);
        }
    }

    /// One step's part in a player's line off their deck.
    fn deck_step(&mut self, player: PlayerId, rod: u8, yaw: f64) {
        let clock = self.clock;
        let held = rod & ROD_HELD != 0;
        let fresh = self.aboard.get(&player).is_some_and(|aboard| {
            held && !aboard.rod_held && aboard.angling.as_ref().is_none_or(|angling| angling.act.done())
        });
        // Asked only of a fresh press with no line out: the one step it decides.
        let refused = if fresh { self.deck_cast_refused(player, yaw) } else { None };
        let skin = self.harbour.characters.get(&player).map_or(0, |character| character.catches.rod_skin);
        let catch_dice = gear::dice::Dice { seed: self.chart_seed(), tick: self.clock, player };
        let Some(aboard) = self.aboard.get_mut(&player) else { return };
        let pressed = held && !aboard.rod_held;
        aboard.rod_held = held;
        let out = aboard.angling.as_ref().is_some_and(|angling| !angling.act.done());
        if !out && pressed {
            if let Some(refusal) = refused {
                let answer = f64::from(crate::asks::answer_code(Err(refusal)));
                self.harbour.told.push((player, vec![CAST_REFUSED, clock as f64, answer]));
                return;
            }
            let from = [aboard.body.x, aboard.body.y, aboard.body.z];
            aboard.angling = Some(Angling::cast(from, skin));
        }
        let Some(angling) = aboard.angling.as_mut().filter(|angling| !angling.act.done()) else { return };
        if rod & ROD_PUT_AWAY != 0 {
            angling.act.put_away();
        } else {
            let before = angling.act.phase;
            angling.act.tick(movement::TICK_SECONDS, Pressed { held, attack: false, yaw_deg: yaw.to_degrees() });
            if before == Phase::Wait && angling.act.phase == Phase::Tug {
                angling.roll_catch(&catch_dice);
            } else if before == Phase::Wind && angling.act.phase == Phase::Fly {
                // A line turned back over the deck as it was drawn back lands on its boards: put away, refused.
                let turn = angling.act.cast_yaw.to_radians();
                let landing = [
                    angling.from[0] + libm::sin(turn) * angling.act.throw_m,
                    angling.from[1] - libm::cos(turn) * angling.act.throw_m,
                ];
                if self.over_own_deck(player, landing) {
                    self.refuse_deck_landing(player, clock);
                } else {
                    self.deck_bite(player);
                }
            }
        }
        self.land_deck_line(player);
    }

    /// A line off the deck put away where it landed on the deck, and the cast told refused as a look over the deck is.
    fn refuse_deck_landing(&mut self, player: PlayerId, clock: u64) {
        if let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) {
            angling.act.put_away();
        }
        let answer = f64::from(crate::asks::answer_code(Err(Refusal::NoWater)));
        self.harbour.told.push((player, vec![CAST_REFUSED, clock as f64, answer]));
    }

    /// The sea a line just cast off a deck lands in, kept for the catch, and the wait it gives it.
    fn deck_bite(&mut self, player: PlayerId) {
        let Some(ship) = self.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship) else {
            // No ship of theirs at sea to land the line beside: it is put away, never left flying.
            if let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) {
                angling.act.put_away();
            }
            return;
        };
        let Some(angling) = self.aboard.get(&player).and_then(|aboard| aboard.angling.as_ref()) else { return };
        let turn = angling.act.cast_yaw.to_radians();
        let on_deck = [
            angling.from[0] + libm::sin(turn) * angling.act.throw_m,
            angling.from[1] - libm::cos(turn) * angling.act.throw_m,
        ];
        let landing = Self::deck_to_world(&ship, on_deck);
        let school = landed_in(&self.schools_near([ship.x, ship.y]), landing[0], landing[1]).is_some();
        let (waters, dawn_or_dusk) = waters_at(Place::Deck, "sea", landing, self.world_s(), school);
        let dice = gear::dice::Dice { seed: self.chart_seed(), tick: self.clock, player };
        let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) else { return };
        angling.wait_in(waters, dawn_or_dusk, &dice);
    }

    /// The seed the sea's catches are rolled from: its flotsam's, on a stream of its own.
    fn chart_seed(&self) -> u64 {
        self.harbour.flotsam.seed() ^ CATCH_STREAM
    }

    /// Pays a line off a deck just ended: a fish counted and measured, a weapon kept as found loot is, carried or
    /// posted for want of room.
    fn land_deck_line(&mut self, player: PlayerId) {
        let clock = self.clock;
        let level = self.ships().find(|(each, _)| *each == player).map_or(1, |(_, ship)| {
            let band = self.chart.water([ship.x, ship.y]).and_then(|(_, levels)| levels);
            band.map_or(1, |(low, high)| low + high.saturating_sub(low) / 2)
        });
        let dice = gear::dice::Dice { seed: self.chart_seed() ^ 0xF15, tick: clock, player };
        let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) else { return };
        if !angling.act.done() || angling.ended_at.is_some() {
            return;
        }
        angling.ended_at = Some(clock);
        if angling.act.ended != Ended::Landed {
            return;
        }
        let catch = angling.catch;
        let Some(character) = self.harbour.characters.get_mut(&player) else { return };
        let record = match catch {
            Some(Catch::Fish { kind, size_cm, .. }) => {
                character.land_fish(usize::from(kind), size_cm).is_some_and(|landed| landed.record)
            }
            Some(Catch::Weapon) => {
                if let Some(vestige) = character.land_weapon(level, &dice) {
                    character.carry_or_post(vestige, gear::mail::Source::Found);
                }
                false
            }
            None => false,
        };
        self.harbour.changed.insert(player);
        if let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) {
            angling.record = record;
        }
    }

    /// A line put away once its ship is under way or fights, or its angler walks a metre from where they cast; an
    /// ended one let go once it has lingered.
    fn keep_deck_line(&mut self, player: PlayerId) {
        let clock = self.clock;
        let under_way = self
            .berths
            .get(&player)
            .is_none_or(|berth| berth.sailing.as_ref().is_none_or(|sailing| !sailing.course.is_empty()));
        let fighting = self.fights().any(|(each, _)| each == player);
        let Some(aboard) = self.aboard.get_mut(&player) else { return };
        let body = [aboard.body.x, aboard.body.y];
        let Some(angling) = aboard.angling.as_mut() else { return };
        if let Some(ended) = angling.ended_at {
            if clock >= ended + LINGER_TICKS {
                aboard.angling = None;
            }
            return;
        }
        let strayed = libm::hypot(body[0] - angling.from[0], body[1] - angling.from[1]) > STRAY_M;
        if under_way || fighting || strayed {
            angling.act.put_away();
            self.land_deck_line(player);
        }
    }

    /// Every line off a deck, as its player and everyone near see it, in its deck's own frame.
    #[must_use]
    pub fn deck_anglers(&self) -> Vec<crate::angling::AnglerSeen> {
        let lines = self.aboard.iter().filter_map(|(&player, aboard)| Some((player, aboard.angling.as_ref()?)));
        lines.map(|(player, angling)| crate::angling::seen_of(player, angling)).collect()
    }
}

#[cfg(test)]
#[path = "sea_angling_tests.rs"]
mod tests;
