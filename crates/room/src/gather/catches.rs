//! What comes up on a line, on land and off a deck alike: the waters it lands in (from the shore or a deck, the
//! shore's climate band, night and a storm over the water, and a school), the catch the room rolls for them as the
//! fish bites (`fishing::catch`), and what a landed catch keeps besides the gather it pays: a fish of its kind counted
//! and measured (`gear::catches`), or a weapon from the water. A line as everyone near sees it tells what came up.

use super::fishing::{AnglerSeen, Angling, STORM_HIGH};
use crate::PlayerId;
use fishing::catch::bite_of;
use fishing::{Act, Band, Catch, Ended, Place, Waters};
use gear::character::{Character, Vestige};
use gear::dice::{Dice, Purpose};

/// What `AnglerSeen::caught` says of a weapon brought up.
pub const WEAPON_CAUGHT: i16 = 255;

/// The climate of a continent by its id (`content/world/layout.json`), empty for one it does not name.
#[must_use]
pub fn climate_of(island: &str) -> &'static str {
    static CLIMATES: std::sync::OnceLock<Vec<(String, String)>> = std::sync::OnceLock::new();
    let climates = CLIMATES.get_or_init(|| {
        let layout = world::layout::parse(include_str!("../../../../content/world/layout.json")).unwrap_or_default();
        let continents = layout.continents.into_iter();
        continents.map(|continent| (continent.id, continent.climate.unwrap_or_default())).collect()
    });
    climates.iter().find(|(id, _)| id == island).map_or("", |(_, climate)| climate.as_str())
}

/// The waters a line lands in at (x, y) at world time `world_s`, under `air`'s sky: night where the sun is down, a
/// storm where the sky's stands over `STORM_HIGH`; and whether the first and last hours of daylight stand there.
#[must_use]
pub fn waters_at(place: Place, band: Band, air: &sky::air::Air, [x, y]: [f64; 2], world_s: f64) -> (Waters, bool) {
    let daylight = sky::heavens::heavens_at(y, world_s).daylight();
    let storm = sky::weather::storm_at(air, x, y, world_s) > STORM_HIGH;
    (Waters { place, band, night: daylight <= 0.0, storm, school: false }, daylight > 0.0 && daylight < 1.0)
}

impl Angling {
    /// A line just cast from `from`, into the node of water `node` (none for the sea), with the rod in its `skin`.
    #[must_use]
    pub fn cast(from: [f64; 3], node: Option<u8>, skin: u16) -> Self {
        let (catch, waters, record, ended_at) = (None, None, false, None);
        Angling { act: Act::new(), from, node, ended_at, catch, waters, record, skin }
    }

    /// The catch rolled on `dice` for the waters the line lies in, as the fish bites, and its fight given the act; so
    /// nothing of what bites crosses the wire before it does. A line whose waters the room never set catches nothing.
    pub(crate) fn roll_catch(&mut self, dice: &Dice) {
        let Some(waters) = self.waters else { return };
        let mut nth = 0;
        self.catch = fishing::roll(&waters, || {
            nth += 1;
            dice.roll(Purpose::Fishing, nth)
        });
        if let Some(catch) = self.catch {
            self.act.fish_on(bite_of(catch, waters.school));
        }
    }

    /// Whether the line has landed its catch and not yet kept it.
    pub(crate) fn landed(&self) -> bool {
        self.act.done() && self.act.ended == Ended::Landed
    }

    /// What everyone near sees of the line: once landed, what came up, its size, whether a trophy and a record.
    #[must_use]
    pub fn seen(&self, player: PlayerId) -> AnglerSeen {
        let (caught, size_cm, trophy) = match self.catch.filter(|_| self.landed()) {
            Some(Catch::Fish { kind, size_cm, trophy }) => (i16::from(kind), size_cm, trophy),
            Some(Catch::Weapon) => (WEAPON_CAUGHT, 0, false),
            None => (-1, 0, false),
        };
        let (act, from, node, record, skin) = (self.act.numbers(), self.from, self.node, self.record, self.skin);
        AnglerSeen { player, act, from, node, caught, size_cm, trophy, record, skin }
    }
}

/// Keeps a landed catch on `character`: a fish counted and measured, the line told whether it is the biggest of its
/// kind yet; a weapon rolled as the world's loot of water of `level`, a sealed Vestige handed back to lay or carry.
pub(crate) fn keep_catch(angling: &mut Angling, character: &mut Character, level: u8, dice: &Dice) -> Option<Vestige> {
    match angling.catch? {
        Catch::Fish { kind, size_cm, .. } => {
            angling.record = character.land_fish(usize::from(kind), size_cm).is_some_and(|landed| landed.record);
            None
        }
        Catch::Weapon => character.land_weapon(level, dice),
    }
}

#[cfg(test)]
#[path = "angler_trade_tests.rs"]
mod angler_trade_tests;
