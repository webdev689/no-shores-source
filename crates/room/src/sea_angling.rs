//! Fishing off the player's own deck at sea, the ship stopped: each step of their walk carries the rod's buttons, and
//! the line is played once a step as on land (`gather::fishing`), in the deck's own frame (x to its starboard, y to
//! its stern). A cast is taken only with the ship at rest and in no fight, the look off the deck; refused, it is told
//! (`CAST_REFUSED`). The line lands in the sea beside the ship, in a school's waters where one stands
//! (`fishing::schools`). The ship moving off, a fight, or a step a metre away puts the line away. A landed catch is a
//! gather of Fishing from the table of the island whose water the ship lies in, its fish kept or its weapon carried.
//! Each ship is told the schools near it; none stands over land or in home waters.

use super::Sea;
use crate::PlayerId;
use crate::asks::{FIGHTING, answer_code};
use crate::coast::on_land;
use crate::gather::catches::{climate_of, keep_catch, waters_at};
use crate::gather::fishing::{AnglerSeen, Angling, LINGER_TICKS, NO_WATER, ROD_HELD, ROD_PUT_AWAY, STRAY_M};
use crate::gather::gathered_more;
use fishing::schools::{School, TOLD_M, landed_in, near};
use fishing::tuning::{CAST_AHEAD_M, landing, wait_mult, zone_deg};
use fishing::{Band, Bite, Ended, Phase, Place, Pressed};
use gear::dice::{Dice, Purpose};
use gear::skills::Skill;

/// What the sea tells a player whose cast it refused: the code, its tick, and the answer's number.
pub const CAST_REFUSED: f64 = 26.0;
/// The streams the sea's catches and their weapons are rolled on, apart from its flotsam's.
const CATCH_STREAM: u64 = 0x0F15_F15A;
const WEAPON_STREAM: u64 = 0x0F15;
/// How far the look's cast point stands off the deck's edge before it is over the sea, metres.
const OFF_DECK_M: f64 = 0.2;

/// Whether a point in a deck's frame is over the deck, or within `OFF_DECK_M` of its edge.
#[must_use]
pub fn over_deck(deck: &crate::deck::Deck, [across, aft]: [f64; 2]) -> bool {
    let [[west, north], [east, south]] = deck.bounds;
    across > west - OFF_DECK_M && across < east + OFF_DECK_M && aft > north - OFF_DECK_M && aft < south + OFF_DECK_M
}

/// Whether a look from a body at `at` on a deck along `yaw` (radians clockwise from its bow) meets the sea: its cast
/// point, `CAST_AHEAD_M` along the look, off the deck. The page's prompt asks it of the deck it walks.
#[must_use]
pub fn looks_off_deck(deck: &crate::deck::Deck, [x, y]: [f64; 2], yaw: f64) -> bool {
    !over_deck(deck, [x + libm::sin(yaw) * CAST_AHEAD_M, y - libm::cos(yaw) * CAST_AHEAD_M])
}

impl Sea {
    /// World time now, seconds, to the minute the host set.
    fn world_s(&self) -> f64 {
        sky::clock::world_seconds(self.minute as f64 * 60_000.0)
    }

    /// Whether a point lies over the sea: in a water, on no standing island.
    fn over_sea(&self, at: [f64; 2]) -> bool {
        self.chart.water(at).is_some() && super::whole(&at).is_some_and(|point| !on_land(self.islands.coasts(), point))
    }

    /// The schools standing now within `TOLD_M` of `at`: in open water held by no home port, none over land.
    #[must_use]
    pub fn schools_near(&self, at: [f64; 2]) -> Vec<School> {
        let open = |school: &School| {
            let middle = [school.x, school.y];
            self.over_sea(middle) && !self.chart.home(middle)
        };
        near(at[0], at[1], TOLD_M, self.world_s()).into_iter().filter(open).collect()
    }

    /// The schools `player`'s ship is told of, each's middle; none with no ship at sea.
    #[must_use]
    pub fn schools_told(&self, player: PlayerId) -> Vec<[f64; 2]> {
        let ship = self.ships().find(|(each, _)| *each == player).map(|(_, ship)| ship);
        ship.map(|ship| self.schools_near([ship.x, ship.y]).iter().map(|school| [school.x, school.y]).collect())
            .unwrap_or_default()
    }

    /// A point of a player's ship's deck in the world, or none with no ship at sea.
    fn deck_to_world(&self, player: PlayerId, [across, aft]: [f64; 2]) -> Option<[f64; 2]> {
        let (_, ship) = self.ships().find(|(each, _)| *each == player)?;
        let (sine, cosine) = (libm::sin(ship.heading), libm::cos(ship.heading));
        Some([ship.x + cosine * across - sine * aft, ship.y + sine * across + cosine * aft])
    }

    /// Whether `player`'s ship lies at sea at rest: its course run out, its way off.
    fn at_rest(&self, player: PlayerId) -> bool {
        let sailing = self.berths.get(&player).and_then(|berth| berth.sailing.as_ref());
        sailing.is_some_and(|sailing| sailing.course.is_empty())
    }

    /// Why a player aboard may not cast now along `yaw`, as the answer's number, or none: their ship at sea at rest
    /// and in no fight, and the cast's point `CAST_AHEAD_M` along the look off their deck.
    fn deck_cast_refused(&self, player: PlayerId, yaw: f64) -> Option<u8> {
        let aboard = self.aboard.get(&player)?;
        if self.fights().any(|(fighting, _)| fighting == player) {
            Some(FIGHTING)
        } else if !self.at_rest(player) {
            Some(answer_code(Err(gear::Refusal::ShipNotAtRest)))
        } else if !looks_off_deck(self.deck_of(player), [aboard.body.x, aboard.body.y], yaw) {
            Some(NO_WATER)
        } else {
            None
        }
    }

    /// Whether a point in a player's deck's frame is over their deck (`over_deck`).
    fn over_own_deck(&self, player: PlayerId, at: [f64; 2]) -> bool {
        over_deck(self.deck_of(player), at)
    }

    /// Each tick, after the steps aboard: every line off a deck played on each step taken, cast where the sea allows
    /// it; then each kept (`keep_deck_line`).
    pub(crate) fn keep_deck_lines(&mut self) {
        let players: Vec<PlayerId> = self.aboard.keys().copied().collect();
        for player in players {
            let steps = self.aboard.get_mut(&player).map(|aboard| std::mem::take(&mut aboard.rods)).unwrap_or_default();
            for (rod, yaw) in steps {
                self.deck_step(player, rod, yaw);
            }
            self.keep_deck_line(player);
        }
    }

    /// The dice of the sea's catches for `player` this tick, on `stream`.
    fn catch_dice(&self, player: PlayerId, stream: u64) -> Dice {
        Dice { seed: self.harbour.flotsam.seed() ^ stream, tick: self.clock, player }
    }

    /// One step's part in a player's line off their deck: Use newly held casts if the sea takes it (else the refusal
    /// is told); a line out runs its act on the step, landing as it flies and rolling its catch as the fish bites.
    fn deck_step(&mut self, player: PlayerId, rod: u8, yaw: f64) {
        let held = rod & ROD_HELD != 0;
        let out =
            self.aboard.get(&player).and_then(|aboard| aboard.angling.as_ref()).is_some_and(|line| !line.act.done());
        let pressed = self.aboard.get(&player).is_some_and(|aboard| held && !aboard.rod_held);
        let refused = if !out && pressed { self.deck_cast_refused(player, yaw) } else { None };
        let skin = self.harbour.characters.get(&player).map_or(0, |character| character.catches.rod_skin);
        let (clock, dice) = (self.clock, self.catch_dice(player, CATCH_STREAM));
        let Some(aboard) = self.aboard.get_mut(&player) else { return };
        aboard.rod_held = held;
        if !out && pressed {
            if let Some(answer) = refused {
                self.harbour.told.push((player, vec![CAST_REFUSED, clock as f64, f64::from(answer)]));
                return;
            }
            aboard.angling = Some(Angling::cast([aboard.body.x, aboard.body.y, aboard.body.z], None, skin));
        }
        let Some(angling) = aboard.angling.as_mut().filter(|angling| !angling.act.done()) else { return };
        if rod & ROD_PUT_AWAY != 0 {
            angling.act.put_away();
        } else {
            let before = angling.act.phase;
            angling.act.tick(movement::TICK_SECONDS, Pressed { held, attack: false, yaw_deg: yaw.to_degrees() });
            let after = angling.act.phase;
            if before == Phase::Wind && after == Phase::Fly {
                self.deck_line_lands(player);
            } else if before == Phase::Wait && after != Phase::Wait {
                angling.roll_catch(&dice);
            }
        }
        self.land_deck_line(player);
    }

    /// A line just cast off a deck lands: on its own deck, the look turned back over it as it was drawn back, or on
    /// land, it is put away and the cast refused; else in the sea beside the ship, whose waters and wait are kept.
    fn deck_line_lands(&mut self, player: PlayerId) {
        let level = self.harbour.characters.get(&player).map_or(0, |character| character.skill_level(Skill::Fishing));
        let dice = self.catch_dice(player, CATCH_STREAM);
        let Some(angling) = self.aboard.get(&player).and_then(|aboard| aboard.angling.as_ref()) else { return };
        let on_deck = landing([angling.from[0], angling.from[1]], angling.act.cast_yaw, angling.act.throw_m);
        let at =
            self.deck_to_world(player, on_deck).filter(|&at| !self.over_own_deck(player, on_deck) && self.over_sea(at));
        let Some(at) = at else {
            if let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) {
                angling.act.put_away();
            }
            self.harbour.told.push((player, vec![CAST_REFUSED, self.clock as f64, f64::from(NO_WATER)]));
            return;
        };
        let school = landed_in(&self.schools_near(at), at[0], at[1]).is_some();
        let band = Band::of_climate(self.chart.water_id(at).map_or("", climate_of));
        let (waters, dawn_or_dusk) = waters_at(Place::Deck, band, &sky::air::Air::of_sea(at[1]), at, self.world_s());
        let waters = fishing::Waters { school, ..waters };
        let schooled = if school { fishing::schools::WAIT } else { 1.0 };
        let wait = wait_mult(dawn_or_dusk, waters.storm) * schooled;
        let seed = (dice.roll(Purpose::Fishing, 0) * (1_u64 << 53) as f64) as u64;
        let Some(angling) = self.aboard.get_mut(&player).and_then(|aboard| aboard.angling.as_mut()) else { return };
        angling.waters = Some(waters);
        angling.act.bitten_by(Bite { wait_mult: wait, zone: zone_deg(level), seed, ..Bite::default() });
    }

    /// Pays a line off a deck just ended, once: a landed catch is a clean gather of Fishing from the table of the
    /// island whose water the ship lies in, one more with Forager worn and counted toward bounties and the guild's as
    /// a gather ashore is (`gathered_more`), its Vestiges carried or posted, and what came up kept, a weapon's sealed
    /// Vestige carried or posted too.
    fn land_deck_line(&mut self, player: PlayerId) {
        let clock = self.clock;
        let ship = self.ships().find(|(each, _)| *each == player).map(|(_, ship)| [ship.x, ship.y]);
        let water = ship.and_then(|at| self.chart.water(at));
        let level = water.and_then(|(_, band)| band).map_or(1, |(low, high)| low + high.saturating_sub(low) / 2);
        let table = ship.and_then(|at| self.chart.water_id(at)).and_then(gear::skills::table);
        let (dice, weapon_dice) = (self.catch_dice(player, CATCH_STREAM), self.catch_dice(player, WEAPON_STREAM));
        let (day, week) = (gear::clock::day_of(self.minute), gear::clock::week_of(self.minute));
        let present: Vec<PlayerId> = self.harbour.characters.keys().copied().collect();
        let (Some(aboard), Some(character)) = (self.aboard.get_mut(&player), self.harbour.characters.get_mut(&player))
        else {
            return;
        };
        let Some(angling) = aboard.angling.as_mut() else { return };
        if !angling.act.done() || angling.ended_at.is_some() {
            return;
        }
        angling.ended_at = Some(clock);
        if angling.act.ended != Ended::Landed {
            return;
        }
        // shortcut: at sea a full stock is paid what it holds as any find is, with no ask's material kept aside as the
        // land's full bag does (`gather::full`); upgrade if the sea gains quests that ask for materials.
        let paid = table.and_then(|table| {
            character.gather_by_skill(Skill::Fishing, table, true, (level, gear::Source::World), &dice)
        });
        let mut vestiges = paid.map_or_else(Vec::new, |paid| {
            let feat = gathered_more(character, paid.material, false);
            character.saw(&feat, day);
            self.harbour.guilds.saw(player, character, week, &feat, &present);
            paid.vestiges
        });
        vestiges.extend(keep_catch(angling, character, level, &weapon_dice));
        for vestige in vestiges {
            character.carry_or_post(vestige, gear::mail::Source::Found);
        }
        self.harbour.changed.insert(player);
    }

    /// A line put away once its ship gets under way or fights, or its angler walks `STRAY_M` from where they cast; an
    /// ended one let go once it has lingered.
    fn keep_deck_line(&mut self, player: PlayerId) {
        let clock = self.clock;
        let moving = !self.at_rest(player);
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
        if moving || fighting || strayed {
            angling.act.put_away();
            self.land_deck_line(player);
        }
    }

    /// Every line off a deck, out or just ended, each in its deck's own frame and told by its angler's number, whose
    /// ship it is cast from.
    #[must_use]
    pub fn deck_anglers(&self) -> Vec<AnglerSeen> {
        let lines = self.aboard.iter().filter_map(|(&player, aboard)| Some((player, aboard.angling.as_ref()?)));
        lines.map(|(player, angling)| angling.seen(player)).collect()
    }
}

#[cfg(test)]
#[path = "sea_angling_tests.rs"]
mod tests;
