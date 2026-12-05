//! Fishing, the fourth life skill, worked with the rod (`fishing::Act`) from the player's own inputs: Use newly held
//! where a cast is taken casts, and the act runs once an input from then on, its attack a strike and never a swing. A
//! cast is taken at a node of water within reach, standing for the player as any node does, or where the look meets
//! the sea from its shore. The room rolls the bite as the line lands and what bites as it bites (`catches.rs`); it pays
//! a catch landed as a gather of Fishing, clean as DFO's act lands a tired or a small fish clean, the full bag's rule
//! as any gather's (`full.rs`), and keeps its kind or the weapon that came up. A missed bite, a slipped hook or a fight
//! run too long pays nothing. A line is put away when its angler strays, falls, mounts, is struck, opens the menu, or
//! its water stands for them no more.

use super::MaterialNode;
use super::catches::{climate_of, keep_catch, waters_at};
use crate::asks::{FALLEN, FIGHTING, MOUNTED, NODE_REACH, OUT_OF_REACH, STOCK_FULL, TO_SHIP_AFTER_TICKS};
use crate::{Floor, Input, PlayerId, Room, Standing};
use fishing::tuning::{LINE_NEAR_M, cast_point, landing, over_water, wait_mult, wrap_degrees, zone_deg};
use fishing::{Bite, Catch, Ended, Phase, Place, Pressed, Waters};
use gear::dice::Purpose;
use gear::skills::Skill;

/// The rod's buttons in an input: Use held for it, and the rod put away.
pub const ROD_HELD: u8 = 1;
pub const ROD_PUT_AWAY: u8 = 2;
/// How far from where they cast a player may stir before the line is put away, metres.
pub const STRAY_M: f64 = 1.0;
/// How long an ended line stays told, ticks, so every page hears how it ended.
pub const LINGER_TICKS: u64 = 90;
/// The look meets no water a cast is taken on: no sea within the rod's reach, nor a pool or a pile of Bog Pearl.
pub const NO_WATER: u8 = 120;
/// How hard the sky's storm must stand over the water for the wait to run as in a storm (`sky::weather::storm_at`):
/// over half its strength.
pub const STORM_HIGH: f64 = 0.5;
/// The question the bite's dice are rolled for, apart from a gather's own.
const BITE_ROLL: u32 = 8;

/// A player's line: the act, where their feet stood as they cast, the node of water it was cast into (none for the
/// sea), once ended its tick; the waters it landed in and the catch rolled as the fish bit (`catches.rs`), whether a
/// landed fish was the biggest of its kind yet, and the rod's skin its angler wore as they cast.
#[derive(Clone, Debug, PartialEq)]
pub struct Angling {
    pub act: fishing::Act,
    pub from: [f64; 3],
    pub node: Option<u8>,
    pub ended_at: Option<u64>,
    pub waters: Option<Waters>,
    pub catch: Option<Catch>,
    pub record: bool,
    pub skin: u16,
}

/// A player's rod: their line, out or just ended, and whether their last input held Use for it.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Rod {
    pub line: Option<Angling>,
    pub held: bool,
}

/// A line as everyone near sees it: whose, the act's numbers, where its angler stood, the node of water it was cast
/// into (none for the sea); once landed what came up (`caught`: the fish's number, `catches::WEAPON_CAUGHT`, or -1),
/// its size in centimetres, whether a trophy and the biggest of its kind yet; and the rod's skin it is cast with.
#[derive(Clone, Debug, PartialEq)]
pub struct AnglerSeen {
    pub player: PlayerId,
    pub act: Vec<f64>,
    pub from: [f64; 3],
    pub node: Option<u8>,
    pub caught: i16,
    pub size_cm: u16,
    pub trophy: bool,
    pub record: bool,
    pub skin: u16,
}

/// The surface of the sea under a point of a room's ground, or none where it is dry, a lake or a river, or the floor
/// holds no sea: a node's land and a sea island's ground stand on the sea at 0 m.
#[must_use]
pub fn sea_under(floor: &Floor, x: f64, y: f64) -> Option<f64> {
    match floor {
        Floor::Land(ground, _) => matches!(ground.water_at(x, y), land::ground::WaterAt::Sea).then_some(0.0),
        Floor::Island(heights) => island_sea_under(heights, x, y),
        Floor::Flat | Floor::Dark | Floor::Sea(_) | Floor::Deck(_) | Floor::Dungeon(_) => None,
    }
}

/// The sea's surface under a point of a sea island's ground, 0 m where the ground lies under it.
#[must_use]
pub fn island_sea_under(heights: &movement::Heights, x: f64, y: f64) -> Option<f64> {
    (movement::Terrain::height_at(heights, x, y) < 0.0).then_some(0.0)
}

/// Whether a look from feet at `feet` (yaw, radians clockwise from north, and pitch, up positive) meets the sea
/// `CAST_AHEAD_M` ahead, within the rod's reach of it, in a room that is no social space nor a home.
#[must_use]
pub fn sea_ahead(floor: &Floor, social: bool, feet: [f64; 3], look: [f64; 2]) -> bool {
    !social && looks_at_sea(|x, y| sea_under(floor, x, y), feet, look)
}

/// Whether a look from `feet` meets the sea `under` gives, as `sea_ahead` asks it; the page's prompt asks it of the
/// ground it predicts on.
#[must_use]
pub fn looks_at_sea(under: impl Fn(f64, f64) -> Option<f64>, feet: [f64; 3], [yaw, pitch]: [f64; 2]) -> bool {
    let eye = [feet[0], feet[1], feet[2] + movement::TUNING.eye];
    let point = cast_point(eye, libm::sin(yaw), libm::cos(yaw), libm::sin(pitch));
    under(point[0], point[1]).is_some_and(|surface| over_water(point[2], surface))
}

impl Room {
    /// Whether the room is a social space or a home, where nobody fishes.
    fn social(&self) -> bool {
        self.counters.as_ref().is_some_and(|counters| !counters.is_empty()) || self.dwelling
    }

    /// Where a cast by `player` would go now, or why none is taken, as its answer's code: down, mounted, struck within
    /// ten seconds, or working a node (one thing worked at a time); else the node of water within reach, refused as any
    /// node is (`Room::node_refused`: spent for them, say), else the sea ahead of the look, which the room's place must
    /// give a table for and their full bag leave something to draw from.
    pub(crate) fn cast_at(&self, player: PlayerId, input: &Input) -> Result<Option<u8>, u8> {
        let (Some(found), Some(fighter)) = (self.players.get(&player), self.fighter(player)) else {
            return Err(OUT_OF_REACH);
        };
        if fighter.dead() || matches!(found.standing, Standing::Dead { .. }) {
            return Err(FALLEN);
        }
        if input.intent.controls.mounted || found.mounted {
            return Err(MOUNTED);
        }
        if found.struck_at.is_some_and(|struck| self.clock <= struck + TO_SHIP_AFTER_TICKS) {
            return Err(FIGHTING);
        }
        if found.gathering.is_some() {
            return Err(OUT_OF_REACH);
        }
        let reached =
            |node: &MaterialNode| node.skill == Skill::Fishing && self.node_reached(&fighter.body, node, NODE_REACH);
        // The water the page casts into: one the player may still fish and their bag is not full for.
        let left_out = self.left_out(player);
        let water = self.nodes_for(player).find(|(_, node)| reached(node) && !self.drawn_full(node, &left_out));
        if let Some((number, _)) = water {
            return self.node_refused(player, number).map_or(Ok(Some(number)), Err);
        }
        let body = &fighter.body;
        let look = [input.intent.controls.yaw, input.intent.combat.pitch];
        if !sea_ahead(&self.floor, self.social(), [body.x, body.y, body.z], look) {
            // With no sea ahead, a water spent or full for them says why it is not fished.
            let mut waters = (0..=u8::MAX).zip(&self.gather.list);
            let why = waters.find(|(_, node)| reached(node)).and_then(|(number, _)| self.node_refused(player, number));
            return Err(why.unwrap_or(NO_WATER));
        }
        let Some(table) = self.place_table().filter(|_| self.landed_here(player)) else { return Err(OUT_OF_REACH) };
        let full =
            !left_out.is_empty() && table.of(Skill::Fishing).iter().all(|drawn| left_out.contains(&drawn.material));
        if full { Err(STOCK_FULL) } else { Ok(None) }
    }

    /// One input's part in fishing: Use newly held casts if the room takes it (else the refusal is the player's
    /// answer); a line out runs its act on the input, its attack a strike, and nothing else of the fight goes on.
    /// Called before the input steps the fighter.
    pub(crate) fn angle(&mut self, player: PlayerId, input: &mut Input) {
        let held = input.rod & ROD_HELD != 0;
        let rod = self.gather.rods.entry(player).or_default();
        let pressed = held && !rod.held;
        rod.held = held;
        if !self.angling(player) && pressed && !input.menu {
            let cast = self.cast_at(player, input);
            let Some(found) = self.players.get_mut(&player) else { return };
            match cast {
                Ok(node) => {
                    let from = [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z];
                    let line = Angling::cast(from, node, found.character.catches.rod_skin);
                    self.gather.rods.entry(player).or_default().line = Some(line);
                }
                Err(refused) => {
                    (found.answer, found.answered, found.gear_changed) =
                        (refused, found.answered.wrapping_add(1), true);
                    return;
                }
            }
        }
        let Some(angling) = self.line_out(player) else { return };
        let attack = input.intent.combat.attack.is_some();
        // While the line is out the attack is the rod's strike: no swing, guard, shot, aim or spell.
        input.intent.combat =
            combat::CombatInput { pitch: input.intent.combat.pitch, ..combat::CombatInput::default() };
        input.cast = None;
        if input.rod & ROD_PUT_AWAY != 0 {
            angling.act.put_away();
        } else {
            let before = angling.act.phase;
            let yaw_deg = input.intent.controls.yaw.to_degrees();
            angling.act.tick(movement::TICK_SECONDS, Pressed { held, attack, yaw_deg });
            let after = angling.act.phase;
            if before == Phase::Wind && after == Phase::Fly {
                self.line_lands(player);
            } else if before == Phase::Wait && after != Phase::Wait {
                let dice = self.dice(player);
                if let Some(angling) = self.line_out_or_ended(player) {
                    angling.roll_catch(&dice);
                }
            }
        }
        self.land_line(player);
    }

    /// `player`'s line, while it is out.
    fn line_out(&mut self, player: PlayerId) -> Option<&mut Angling> {
        self.line_out_or_ended(player).filter(|angling| !angling.act.done())
    }

    /// `player`'s line, out or just ended.
    fn line_out_or_ended(&mut self, player: PlayerId) -> Option<&mut Angling> {
        self.gather.rods.get_mut(&player)?.line.as_mut()
    }

    /// A line just cast lands: on the sea, the point it lands at must be the sea's, else it is put away and the cast
    /// refused as a dry look's is (the look turned off the water while it was drawn back); into a node of water, it
    /// lands in it. Then the room rolls the bite: its wait by the sky over the water (none under a dungeon's roof), the
    /// catch zone by the angler's Fishing, and the act's own dice; and keeps the waters for the catch, a shore's of the
    /// place's climate band, at night or in a storm by the same sky. A forest block is laid in its tract's own frame,
    /// under the sky of the region round its hub town, as the page draws it: its water is judged there, in its climate.
    fn line_lands(&mut self, player: PlayerId) {
        let dice = self.dice(player);
        let world_s = sky::clock::world_seconds(self.minute as f64 * 60_000.0);
        let roofed = matches!(self.floor, Floor::Dungeon(_));
        let forest = self.forest_block().and_then(|block| wilds::forest(&block.hub).map(|forest| (block, forest)));
        let region = forest.and_then(|(block, forest)| {
            let centre = world::regions::of_node(&block.hub)?.centre;
            Some((centre, sky::air::Air::of_climate(&forest.climate, centre[1])))
        });
        let climate = forest.map_or_else(
            || climate_of(self.gather.place.or(self.island).unwrap_or("")),
            |(_, forest)| forest.climate.as_str(),
        );
        let band = fishing::Band::of_climate(climate);
        let Some(found) = self.players.get_mut(&player) else { return };
        let level = found.character.skill_level(Skill::Fishing);
        let Some(angling) = self.gather.rods.get_mut(&player).and_then(|rod| rod.line.as_mut()) else { return };
        let at = match angling.node.and_then(|node| self.gather.list.get(usize::from(node))) {
            Some(node) => {
                // Into a node of water the line goes where the water is, whatever the look: the fight is fought there.
                let way = [node.x - angling.from[0], node.y - angling.from[1]];
                angling.act.cast_yaw = wrap_degrees(libm::atan2(way[0], -way[1]).to_degrees());
                angling.act.throw_m = libm::hypot(way[0], way[1]).max(LINE_NEAR_M);
                [node.x, node.y]
            }
            None => landing([angling.from[0], angling.from[1]], angling.act.cast_yaw, angling.act.throw_m),
        };
        if angling.node.is_none() && sea_under(&self.floor, at[0], at[1]).is_none() {
            angling.act.put_away();
            (found.answer, found.answered, found.gear_changed) = (NO_WATER, found.answered.wrapping_add(1), true);
            return;
        }
        let (waters, dawn_or_dusk) = if roofed {
            // Under a dungeon's roof there is no sky: no night, no storm, no first or last hour of daylight.
            (Waters { place: Place::Shore, band, night: false, storm: false, school: false }, false)
        } else {
            let (under, air) = region.unwrap_or_else(|| (at, sky::air::Air::of_sea(at[1])));
            waters_at(Place::Shore, band, &air, under, world_s)
        };
        let mult = wait_mult(dawn_or_dusk, waters.storm);
        angling.waters = Some(waters);
        let seed = (dice.roll(Purpose::Gather, BITE_ROLL) * (1_u64 << 53) as f64) as u64;
        angling.act.bitten_by(Bite { wait_mult: mult, zone: zone_deg(level), seed, ..Bite::default() });
    }

    /// Pays a line just ended, once: a fish landed is a clean gather of Fishing, from its node (which is then spent
    /// for the player as any node gathered is) or from the room's place's table for the sea; and what came up is kept
    /// (`catches::keep_catch`), a weapon's sealed Vestige laid at the angler's feet as a kill's. Then the line lingers,
    /// told, and is gone.
    fn land_line(&mut self, player: PlayerId) {
        let clock = self.clock;
        let Some(angling) = self.gather.rods.get_mut(&player).and_then(|rod| rod.line.as_mut()) else { return };
        if !angling.act.done() || angling.ended_at.is_some() {
            return;
        }
        angling.ended_at = Some(clock);
        if angling.act.ended != Ended::Landed {
            return;
        }
        match angling.node {
            Some(node) => {
                self.pay_gather(player, node, true);
            }
            None => {
                let left_out = self.left_out(player);
                let drawn = self.place_table().map(|table| table.without(Skill::Fishing, |at| left_out.contains(&at)));
                if let Some(table) = drawn {
                    self.pay_skill(player, Skill::Fishing, &table, true);
                }
            }
        }
        let (level, dice) = (self.find_level(), self.dice(player));
        let (Some(found), Some(rod)) = (self.players.get_mut(&player), self.gather.rods.get_mut(&player)) else {
            return;
        };
        let Some(angling) = rod.line.as_mut() else { return };
        let from = angling.from;
        found.gear_changed = true;
        if let Some(vestige) = keep_catch(angling, &mut found.character, level, &dice) {
            self.lay(player, crate::Dropped::Vestige(vestige), from, from);
        }
    }

    /// Each tick: a line is put away when its angler strays `STRAY_M` from where they cast, falls, mounts, is struck or
    /// opens the menu, or the node it was cast into stands for them no more; an ended one is let go once it has
    /// lingered, and the rod of a player gone with it.
    pub(crate) fn keep_angling(&mut self) {
        let clock = self.clock;
        let players = &self.players;
        self.gather.rods.retain(|player, _| players.contains_key(player));
        let anglers: Vec<PlayerId> =
            self.gather.rods.iter().filter(|(_, rod)| rod.line.is_some()).map(|(&id, _)| id).collect();
        for player in anglers {
            let node = self.gather.rods.get(&player).and_then(|rod| rod.line.as_ref()?.node);
            let water_gone =
                node.is_some_and(|node| self.node_refused(player, node).is_some_and(|refused| refused != MOUNTED));
            let (Some(found), Some(rod)) = (self.players.get(&player), self.gather.rods.get_mut(&player)) else {
                continue;
            };
            let Some(angling) = rod.line.as_mut() else { continue };
            if let Some(ended) = angling.ended_at {
                if clock >= ended + LINGER_TICKS {
                    rod.line = None;
                }
                continue;
            }
            let body = &found.fighter.body;
            let strayed = libm::hypot(body.x - angling.from[0], body.y - angling.from[1]) > STRAY_M;
            let struck = found.struck_at.is_some_and(|struck| struck + 1 >= clock);
            let fallen = found.fighter.dead() || matches!(found.standing, Standing::Dead { .. });
            if strayed || struck || fallen || found.mounted || found.plate.menu || water_gone {
                angling.act.put_away();
                self.land_line(player);
            }
        }
    }

    /// Whether `player` has a line out.
    #[must_use]
    pub fn angling(&self, player: PlayerId) -> bool {
        self.line_of(player).is_some_and(|angling| !angling.act.done())
    }

    /// `player`'s line, out or just ended.
    #[must_use]
    pub fn line_of(&self, player: PlayerId) -> Option<&Angling> {
        self.gather.rods.get(&player)?.line.as_ref()
    }

    /// Every line out or lingering, as everyone near sees it.
    #[must_use]
    pub fn anglers_seen(&self) -> Vec<AnglerSeen> {
        let lines = self.gather.rods.iter().filter_map(|(&player, rod)| Some((player, rod.line.as_ref()?)));
        lines.map(|(player, angling)| angling.seen(player)).collect()
    }
}

#[cfg(test)]
#[path = "fishing_tests.rs"]
mod tests;
