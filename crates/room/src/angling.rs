//! Fishing in a room on land (`fishing` crate's act), from the player's own inputs: Use held where the look meets
//! water casts, and the act runs once an input from then on, its attack a strike and never a swing. The room rolls
//! the catch as the line lands, on its own dice, and pays it when the fish is landed. A cast is refused without the
//! rod, in a room fished nowhere in, away from water, in a fight, mounted, fallen or with the menu open; and the line
//! is put away when the player strays from where they cast, falls, mounts, is struck or opens the menu.

use crate::players::Input;
use crate::{Floor, PlayerId, Room, Standing};
use fishing::act::Bite;
use fishing::catch::{Waters, bite_of};
use fishing::fish::{Band, Place};
use fishing::tuning::{cast_point, over_water};
use fishing::{Act, Catch, Ended, Phase, Pressed};
use gear::Refusal;

/// The rod's buttons in an input: Use held for it, and the rod put away.
pub const ROD_HELD: u8 = 1;
pub const ROD_PUT_AWAY: u8 = 2;
/// How far from where they cast a player may stir before the line is put away, metres.
pub const STRAY_M: f64 = 1.0;
/// How long an ended line stays told, ticks, so every page hears how it ended.
pub const LINGER_TICKS: u64 = 90;
/// How hard the sky's storm must stand over the water for the fish to bite as in a storm (`sky::weather::storm_at`):
/// the storm at sea's own, so the Storm Marlin bites in the storm the sea room wears ships in.
pub const STORM_HIGH: f64 = sky::sea_storm::STORM_AT_SEA;

/// A player's line: the act, where their feet stood as they cast, the catch the room rolled as it landed, and once
/// ended, its tick and whether the fish was the biggest of its kind yet.
#[derive(Clone, Debug, PartialEq)]
pub struct Angling {
    pub act: Act,
    pub from: [f64; 3],
    pub catch: Option<Catch>,
    pub ended_at: Option<u64>,
    pub record: bool,
    /// The rod's skin its angler wore as they cast (`gear::angler`), which everyone near sees it in.
    pub skin: u16,
    /// The waters the line landed in, which the catch is rolled for as the fish bites; none while it flies.
    pub waters: Option<Waters>,
}

impl Angling {
    /// A line just cast from `from` with the rod in its `skin`.
    #[must_use]
    pub fn cast(from: [f64; 3], skin: u16) -> Self {
        Angling { act: Act::new(), from, catch: None, ended_at: None, record: false, skin, waters: None }
    }
}
impl Angling {
    /// The line landed in `waters`: kept for the catch, and the act's wait by them, its own dice seeded from `dice`. No
    /// fish is chosen yet, so nothing of it crosses the wire before it bites.
    pub(crate) fn wait_in(&mut self, waters: Waters, dawn_or_dusk: bool, dice: &gear::dice::Dice) {
        let seed = (dice.roll(gear::dice::Purpose::Fishing, 0) * (1_u64 << 53) as f64) as u64;
        let wait_mult = fishing::tuning::wait_mult(dawn_or_dusk, waters.storm, waters.school);
        self.waters = Some(waters);
        self.act.bitten_by(Bite { wait_mult, school: waters.school, seed, ..Bite::default() });
    }

    /// The fish (or a weapon) that bites, rolled on `dice` for the waters the line lies in, and its fight given the
    /// act.
    pub(crate) fn roll_catch(&mut self, dice: &gear::dice::Dice) {
        let Some(waters) = self.waters else { return };
        let mut nth = 0;
        let catch = fishing::roll(&waters, || {
            nth += 1;
            dice.roll(gear::dice::Purpose::Fishing, nth)
        });
        self.catch = catch;
        self.act.fish_on(bite_of(catch.unwrap_or(Catch::Weapon), 1.0, waters.school, 0));
    }
}

/// A line as everyone near sees it: whose, the act's numbers, where its angler stood, and once landed what came up
/// (`caught`: the fish's number, `WEAPON_CAUGHT`, or -1 for nothing yet) with its size and whether it was a trophy
/// and a record; and the rod's skin it is cast with.
#[derive(Clone, Debug, PartialEq)]
pub struct AnglerSeen {
    pub player: PlayerId,
    pub act: Vec<f64>,
    pub from: [f64; 3],
    pub caught: i16,
    pub size_cm: u16,
    pub trophy: bool,
    pub record: bool,
    pub skin: u16,
}

/// What `AnglerSeen::caught` says of a weapon brought up.
pub const WEAPON_CAUGHT: i16 = 255;

/// A pond on flat ground, which the tests fish in: its north-west and south-east corners (x, y) and its surface's
/// height. No room of the game lays one.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pond {
    pub corners: [[f64; 2]; 2],
    pub surface: f64,
}

impl Pond {
    /// Whether a point (x, y) lies over it.
    #[must_use]
    pub fn holds(&self, x: f64, y: f64) -> bool {
        let [[west, north], [east, south]] = self.corners;
        (west..=east).contains(&x) && (north..=south).contains(&y)
    }
}

/// The waters a cast lands in, from the shore or a deck: the shore's band by its climate's key, night and the hours
/// of dawn and dusk by the sun over it, and the storm over the water, at world time `world_s`.
#[must_use]
pub fn waters_at(place: Place, climate: &str, at: [f64; 2], world_s: f64, school: bool) -> (Waters, bool) {
    let [x, y] = at;
    let daylight = sky::heavens::heavens_at(y, world_s).daylight();
    let air = sky::air::Air::of_climate(climate, y);
    let storm = sky::weather::storm_at(&air, x, y, world_s) > STORM_HIGH;
    let waters = Waters { place, band: Band::of_climate(climate), night: daylight <= 0.0, storm, school };
    (waters, daylight > 0.0 && daylight < 1.0)
}

/// What an `Angling` shows everyone.
#[must_use]
pub fn seen_of(player: PlayerId, angling: &Angling) -> AnglerSeen {
    let landed = angling.act.done() && angling.act.ended == Ended::Landed;
    let (caught, size_cm, trophy) = match angling.catch.filter(|_| landed) {
        Some(Catch::Fish { kind, size_cm, trophy }) => (i16::from(kind), size_cm, trophy),
        Some(Catch::Weapon) => (WEAPON_CAUGHT, 0, false),
        None => (-1, 0, false),
    };
    AnglerSeen {
        player,
        act: angling.act.numbers(),
        from: angling.from,
        caught,
        size_cm,
        trophy,
        record: angling.record,
        skin: angling.skin,
    }
}

/// The surface of the water under a point of a room's ground, or none where it is dry or the floor holds no water: a
/// node's sea, lakes and rivers, an island's sea, and a test's pond.
#[must_use]
pub fn water_under(floor: &Floor, pond: Option<Pond>, x: f64, y: f64) -> Option<f64> {
    match floor {
        Floor::Land(ground, _) => match ground.water_at(x, y) {
            land::ground::WaterAt::Dry => None,
            land::ground::WaterAt::Sea => Some(0.0),
            land::ground::WaterAt::Lake { surface } | land::ground::WaterAt::River { surface } => Some(surface),
        },
        Floor::Island(heights) => (movement::Terrain::height_at(heights.as_ref(), x, y) < 0.0).then_some(0.0),
        Floor::Flat => pond.filter(|pond| pond.holds(x, y)).map(|pond| pond.surface),
        Floor::Sea(_) | Floor::Deck(_) | Floor::Dark | Floor::Dungeon(_) => None,
    }
}

/// Why the ground refuses a cast from feet at `feet` looking along `look` (its yaw, radians clockwise from north, and
/// its pitch, up positive), or none: a room fished nowhere in (a dungeon, a deck, a social space or a home, `social`)
/// and a look that meets no water `CAST_AHEAD_M` ahead within the rod's reach of it. The page's prompt asks it too.
#[must_use]
pub fn spot_refused(
    floor: &Floor,
    pond: Option<Pond>,
    social: bool,
    feet: [f64; 3],
    look: [f64; 2],
) -> Option<Refusal> {
    let fished = matches!(floor, Floor::Land(..) | Floor::Island(_) | Floor::Flat) && !social;
    if !fished {
        return Some(Refusal::NoFishingHere);
    }
    let eye = [feet[0], feet[1], feet[2] + movement::TUNING.eye];
    let [yaw, pitch] = look;
    let point = cast_point(eye, libm::sin(yaw), libm::cos(yaw), libm::sin(pitch));
    let water = water_under(floor, pond, point[0], point[1]).filter(|surface| over_water(point[2], *surface));
    water.is_none().then_some(Refusal::NoWater)
}

impl Room {
    /// Lays a pond on a flat room's ground, as the tests fish in.
    pub fn set_pond(&mut self, pond: Option<Pond>) {
        self.pond = pond;
    }

    /// The climate a room's shore lies in: its island's, as the world's layout names it.
    fn climate(&self) -> &'static str {
        static CLIMATES: std::sync::OnceLock<Vec<(String, String)>> = std::sync::OnceLock::new();
        let climates = CLIMATES.get_or_init(|| {
            let text = include_str!("../../../content/world/layout.json");
            let layout = world::layout::parse(text).unwrap_or_default();
            layout
                .continents
                .into_iter()
                .map(|continent| (continent.id, continent.climate.unwrap_or_default()))
                .collect()
        });
        let island = self.island.unwrap_or("");
        climates.iter().find(|(id, _)| id == island).map_or("", |(_, climate)| climate.as_str())
    }

    /// World time now, seconds, to the minute the host set: the sun and the storms move far slower.
    fn world_s(&self) -> f64 {
        sky::clock::world_seconds(self.minute as f64 * 60_000.0)
    }

    /// Why a player may not cast now, or none: they keep the rod, stand in a room fished in, alive, unmounted, out of a
    /// fight and with no menu open, and the look meets water no higher than the rod reaches.
    pub(crate) fn cast_refused(&self, player: PlayerId, input: &Input) -> Option<Refusal> {
        let found = self.players.get(&player)?;
        let social = self.counters.as_ref().is_some_and(|counters| !counters.is_empty()) || self.dwelling;
        let body = &found.fighter.body;
        let look = [input.intent.controls.yaw, input.intent.combat.pitch];
        let spot = spot_refused(&self.floor, self.pond, social, [body.x, body.y, body.z], look);
        if !found.character.catches.rod {
            Some(Refusal::NoRod)
        } else if spot == Some(Refusal::NoFishingHere) {
            spot
        } else if found.fighter.dead() || matches!(found.standing, Standing::Dead { .. }) {
            Some(Refusal::FishingFallen)
        } else if input.intent.controls.mounted {
            Some(Refusal::FishingMounted)
        } else if found.struck_at.is_some_and(|struck| self.clock <= struck + crate::asks::TO_SHIP_AFTER_TICKS) {
            Some(Refusal::FishingInFight)
        } else if input.menu {
            Some(Refusal::FishingMenuOpen)
        } else {
            spot
        }
    }

    /// One input's part in fishing: Use newly held casts, if the room allows it (else the refusal is the player's
    /// answer); a line out runs its act on the input and takes its attack as a strike. Called before the input steps
    /// the fighter.
    pub(crate) fn angle(&mut self, player: PlayerId, input: &mut Input) {
        let clock = self.clock;
        let held = input.rod & ROD_HELD != 0;
        let Some(found) = self.players.get_mut(&player) else { return };
        let pressed = held && !found.rod_held;
        found.rod_held = held;
        let out = found.angling.as_ref().is_some_and(|angling| !angling.act.done());
        if !out && pressed {
            if let Some(refusal) = self.cast_refused(player, input) {
                let Some(found) = self.players.get_mut(&player) else { return };
                found.answer = crate::asks::answer_code(Err(refusal));
                (found.answered, found.gear_changed) = (found.answered.wrapping_add(1), true);
                return;
            }
            let Some(found) = self.players.get_mut(&player) else { return };
            let from = [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z];
            let skin = found.character.catches.rod_skin;
            found.angling = Some(Angling::cast(from, skin));
        }
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some(angling) = found.angling.as_mut().filter(|angling| !angling.act.done()) else { return };
        let attack = input.intent.combat.attack.is_some();
        // While the line is out the attack is the rod's strike: no swing, guard, shot, aim or spell.
        input.intent.combat =
            combat::CombatInput { pitch: input.intent.combat.pitch, ..combat::CombatInput::default() };
        input.cast = None;
        if input.rod & ROD_PUT_AWAY != 0 {
            angling.act.put_away();
        } else {
            let yaw_deg = input.intent.controls.yaw.to_degrees();
            let before = angling.act.phase;
            angling.act.tick(movement::TICK_SECONDS, Pressed { held, attack, yaw_deg });
            let after = angling.act.phase;
            if before == Phase::Wind && after == Phase::Fly && !self.landed_dry(player) {
                self.roll_bite(player, Place::Shore);
            } else if before == Phase::Wait && after == Phase::Tug {
                let dice = self.dice(player);
                if let Some(angling) = self.players.get_mut(&player).and_then(|found| found.angling.as_mut()) {
                    angling.roll_catch(&dice);
                }
            }
        }
        self.land_line(player, clock);
    }

    /// A line just cast that lands on dry ground, the look turned off the water while it was drawn back, is put away
    /// and the cast refused as a dry look's is. Answers whether it was.
    fn landed_dry(&mut self, player: PlayerId) -> bool {
        let Some(found) = self.players.get_mut(&player) else { return false };
        let Some(angling) = found.angling.as_mut() else { return false };
        let turn = angling.act.cast_yaw.to_radians();
        let throw = angling.act.throw_m;
        let at = [angling.from[0] + libm::sin(turn) * throw, angling.from[1] - libm::cos(turn) * throw];
        if water_under(&self.floor, self.pond, at[0], at[1]).is_some() {
            return false;
        }
        angling.act.put_away();
        found.answer = crate::asks::answer_code(Err(Refusal::NoWater));
        (found.answered, found.gear_changed) = (found.answered.wrapping_add(1), true);
        true
    }

    /// The waters a line just cast from the shore lands in, kept for the catch, and the wait they give it, the act's
    /// own dice seeded from the room's.
    pub(crate) fn roll_bite(&mut self, player: PlayerId, place: Place) {
        let dice = self.dice(player);
        let climate = self.climate();
        let world_s = self.world_s();
        let Some(angling) = self.players.get_mut(&player).and_then(|found| found.angling.as_mut()) else { return };
        let act = &angling.act;
        let turn = act.cast_yaw.to_radians();
        let at = [angling.from[0] + libm::sin(turn) * act.throw_m, angling.from[1] - libm::cos(turn) * act.throw_m];
        let (waters, dawn_or_dusk) = waters_at(place, climate, at, world_s, false);
        angling.wait_in(waters, dawn_or_dusk, &dice);
    }

    /// Pays a line just ended: a fish landed counted and measured, a weapon kept as found loot is (a Vestige for want
    /// of room laid at the angler's feet); then the line lingers, told, and is gone.
    pub(crate) fn land_line(&mut self, player: PlayerId, clock: u64) {
        let level = self.find_level();
        // A weapon landed takes dice of its own (`dice` counts each roll), so no loot rolled the same tick shares them.
        let weapon = self.players.get(&player).and_then(|found| found.angling.as_ref()).is_some_and(|angling| {
            angling.act.ended == Ended::Landed && angling.ended_at.is_none() && angling.catch == Some(Catch::Weapon)
        });
        let dice = if weapon { self.dice(player) } else { self.dice_aside(player) };
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some(angling) = found.angling.as_mut() else { return };
        if !angling.act.done() || angling.ended_at.is_some() {
            return;
        }
        angling.ended_at = Some(clock);
        if angling.act.ended != Ended::Landed {
            return;
        }
        let (from, catch) = (angling.from, angling.catch);
        found.gear_changed = true;
        match catch {
            Some(Catch::Fish { kind, size_cm, .. }) => {
                let landed = found.character.land_fish(usize::from(kind), size_cm);
                if let Some(angling) = found.angling.as_mut() {
                    angling.record = landed.is_some_and(|landed| landed.record);
                }
            }
            Some(Catch::Weapon) => {
                if let Some(vestige) = found.character.land_weapon(level, &dice) {
                    self.lay(player, crate::Dropped::Vestige(vestige), from, from);
                }
            }
            None => {}
        }
    }

    /// Each tick: a line is put away when its angler strays, falls, mounts, is struck or opens the menu; an ended
    /// one is let go once it has lingered.
    pub(crate) fn keep_angling(&mut self) {
        let clock = self.clock;
        let anglers: Vec<PlayerId> =
            self.players.iter().filter(|(_, found)| found.angling.is_some()).map(|(&id, _)| id).collect();
        for player in anglers {
            let Some(found) = self.players.get_mut(&player) else { continue };
            let Some(angling) = found.angling.as_mut() else { continue };
            if let Some(ended) = angling.ended_at {
                if clock >= ended + LINGER_TICKS {
                    found.angling = None;
                }
                continue;
            }
            let body = &found.fighter.body;
            let strayed = libm::hypot(body.x - angling.from[0], body.y - angling.from[1]) > STRAY_M;
            let struck = found.struck_at.is_some_and(|struck| struck + 1 >= clock);
            let fallen = found.fighter.dead() || matches!(found.standing, Standing::Dead { .. });
            if strayed || struck || fallen || found.mounted || found.plate.menu {
                angling.act.put_away();
                self.land_line(player, clock);
            }
        }
    }

    /// Every line out or lingering, as everyone near sees it.
    #[must_use]
    pub fn anglers_seen(&self) -> Vec<AnglerSeen> {
        let lines = self.players.iter().filter_map(|(&id, found)| Some((id, found.angling.as_ref()?)));
        lines.map(|(player, angling)| seen_of(player, angling)).collect()
    }
}

#[cfg(test)]
#[path = "angling_tests.rs"]
mod tests;
