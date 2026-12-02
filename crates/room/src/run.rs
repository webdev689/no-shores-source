//! A dungeon's run: what its first clear pays in its period, the modifiers it carries, the revives its company shares
//! at Abyss and, in the week's two, the level every foe stands at. Each modifier is one hook in the rules, read here:
//! a blow's weight (`modded_blow`, in `empower_as`), a spell's (`spell_times`), a recharge (`recharge_times`, in
//! `step_arts`), a heal (`heal_times`), the share of foes shielded (`shield_chance`, as the garrison girds) and the
//! drops (`modded`, in `drop_spoils`). A passage zone's currents weigh the same hooks (`passages.rs`). A room with no
//! run weighs everything as it always has.

use crate::Room;
use combat::fighter::FighterId;
use combat::judge::{Blow, BlowKind};
use gear::activities::{
    BRAWLER_TIMES, BURN_TIMES, EXPOSURE_TIMES, IRONCLAD_SHIELDS, LIGHTSWITCH_TIMES, MARKSMAN_TIMES, Modifier,
    TRICKLE_TIMES, Weekly,
};
use passage::Current;

/// The revives an Abyss run's company shares.
pub const REVIVES: u8 = 5;

/// What a run's first clear in its period pays beside its kills and its cache.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub enum Pays {
    #[default]
    Nothing,
    /// The shared patrol room's: the dungeon of the day's at Normal alone, while this patrol's dungeon is its island's
    /// as the cache opens. It carries no day's modifier, so it pays no harder tier.
    Today { patrol: String, number: usize },
    /// A run's opened as its island's dungeon of the day, with that day's modifier: the day's, in that day alone.
    Day { day: u64 },
    /// The week's Elite or Abyss Dungeon's, in the week the run was opened for.
    Week { weekly: Weekly, week: u64 },
    /// A playlist's, by the day and the week its run was opened in (`playlist_run`).
    Playlist { playlist: gear::playlist::Playlist, day: u64, week: u64 },
    /// A guild dungeon's, by its guild's key: a guild package to each member at their first clear in the week of the
    /// clear, whatever week the run was opened in.
    Guild { key: String },
}

/// A dungeon's run: what it pays, its modifiers, the revives left at Abyss, and the level every foe stands at in the
/// week's two.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Run {
    pub pays: Pays,
    pub modifiers: Vec<Modifier>,
    pub revives: Option<u8>,
    pub foes_at: Option<u8>,
    /// In a run that counts revives, the share of their health each kept player left with, by account, 0 for one
    /// who left down: given back as they come again, so leaving stands no one up whole (`abyss::keep_body`).
    pub left: std::collections::BTreeMap<String, f64>,
    /// Whether its cache has stood open: a run once won is never wiped, though its end post stands again later and
    /// shuts the cache.
    pub won: bool,
    /// The day it last counted a clear on, and the accounts it counted one for then (`count_clear`).
    pub cleared_for: (u64, std::collections::BTreeSet<String>),
    /// The accounts a playlist's clear was counted for in this run: once a run each (`pay_playlist`).
    pub playlist_counted: std::collections::BTreeSet<String>,
    /// An Elite Dungeon's id, in one's run, for the triumphs' moment of its clear.
    pub place: Option<String>,
    /// The accounts its clear has counted toward the triumphs: once a room each (`keep_cache`).
    pub triumphs_counted: std::collections::BTreeSet<String>,
    /// A story mission's run, its fights as they go (`mission.rs`).
    pub mission: Option<mission::Mission>,
    /// Saltfang's hidden mission: the Warrens' hollow wall, or the Worm's Throat behind it (`saltfang.rs`).
    pub saltfang: Option<saltfang::Saltfang>,
    /// The patrol zone a patrol's dungeon belongs to, by its node's id, whose dyes its foes drop as the zone's own
    /// (`Room::felled_zone`); none for any other run.
    pub zone: Option<String>,
    /// A derelict's hold's run, whose cache holds the wreck's ship materials and a chart one time in three
    /// (`derelict_hold.rs`).
    pub derelict: bool,
}

impl Run {
    /// A patrol's shared dungeon's: the day's clear at Normal while it is its island's dungeon of the day, and nothing
    /// more.
    #[must_use]
    pub fn today(patrol: &str, number: usize) -> Self {
        Run { pays: Pays::Today { patrol: patrol.to_owned(), number }, zone: Some(patrol.to_owned()), ..Run::default() }
    }

    /// Notes a clear counted toward an account's bounties on `day`: false for one counted already that day,
    /// since a cleared end post stands again ten minutes on with no player near, and its cache opens again.
    pub(crate) fn count_clear(&mut self, owner: &str, day: u64) -> bool {
        if self.cleared_for.0 != day {
            self.cleared_for = (day, std::collections::BTreeSet::new());
        }
        self.cleared_for.1.insert(owner.to_owned())
    }
}

impl Room {
    /// Whether the room's run carries a modifier; never for a room with no run.
    pub(crate) fn modded(&self, modifier: Modifier) -> bool {
        self.run.as_ref().is_some_and(|run| run.modifiers.contains(&modifier))
    }

    /// The Art a Burn the run carries names.
    pub(crate) fn burning(&self) -> Option<u8> {
        let modifiers = self.run.as_ref().map(|run| run.modifiers.as_slice()).unwrap_or_default();
        modifiers.iter().find_map(|modifier| match modifier {
            Modifier::Burn(art) => Some(*art),
            _ => None,
        })
    }

    /// What the run's modifiers weigh a blow by: Brawler a player's swing, Marksman a player's shot, Lightswitch a
    /// foe's swing or telegraphed blow on a player, Burn a foe's blow on a player wearing its Art, and an Elite
    /// Dungeon's Fury any foe's blow on a player (`court.rs`), and a Breach's Hard and Hold True a foe's blow on a
    /// player (`breach/`); their product, 1 for none.
    pub(crate) fn modded_blow(&self, blow: &Blow, defender: FighterId) -> f64 {
        let by_player = self.players.contains_key(&blow.striker);
        let on_player = self.players.get(&defender).filter(|_| self.foes.contains_key(&blow.striker));
        let melee = matches!(blow.kind, BlowKind::Swing(_));
        let mut times = 1.0;
        if by_player && melee && self.modded(Modifier::Brawler) {
            times *= BRAWLER_TIMES;
        }
        if by_player && matches!(blow.kind, BlowKind::Shot(_)) && self.modded(Modifier::Marksman) {
            times *= MARKSMAN_TIMES;
        }
        // A passage zone's currents: Kindled a player's blow, Sharpened a foe's on a player.
        if let Some(strength) = self.current(Current::Kindled).filter(|_| by_player) {
            times *= 1.0 + passage::zone::KINDLED * strength;
        }
        if let Some(strength) = self.current(Current::Sharpened).filter(|_| on_player.is_some()) {
            times *= 1.0 + passage::zone::SHARPENED * strength;
        }
        if let Some(player) = on_player {
            if (melee || matches!(blow.kind, BlowKind::Telegraph(_))) && self.modded(Modifier::Lightswitch) {
                times *= LIGHTSWITCH_TIMES;
            }
            if self.burning() == Some(player.character.arts.worn) {
                times *= BURN_TIMES;
            }
            times *= self.fury_times();
            times *= self.held_times(defender) * self.hard_times(defender);
        }
        // In a Breach: the Lodestone's Strike, and the Steward laid bare.
        if by_player && melee && self.bears_lodestone(blow.striker) {
            times *= crate::breach::lodestone_strike();
        }
        if by_player {
            times *= self.bare_times(defender);
        }
        times
    }

    /// What a spell of an Art deals, times: twice for the Art a Burn names.
    pub(crate) fn spell_times(&self, art: u8) -> f64 {
        if self.burning() == Some(art) { BURN_TIMES } else { 1.0 }
    }

    /// How much longer an Art's recharge takes: half again under Trickle.
    #[must_use]
    pub fn recharge_times(&self) -> f64 {
        let spent = self.current(Current::Spent).map_or(1.0, |strength| 1.0 + passage::zone::SPENT * strength);
        let trickle = if self.modded(Modifier::Trickle) { TRICKLE_TIMES } else { 1.0 };
        spent * trickle / self.bare_recharge()
    }

    /// What a heal on a player gives, times: half under Exposure.
    pub(crate) fn heal_times(&self) -> f64 {
        let frail = self.current(Current::Frail).map_or(1.0, |strength| 1.0 - passage::zone::FRAIL * strength);
        frail * if self.modded(Modifier::Exposure) { EXPOSURE_TIMES } else { 1.0 }
    }

    /// The share of the garrison's foes that stand with a shield: half under Ironclad, else any foe's.
    pub(crate) fn shield_chance(&self) -> f64 {
        let shielded = self.current(Current::Shielded).map_or(0.0, |strength| passage::zone::SHIELDED * strength);
        shielded + if self.modded(Modifier::Ironclad) { IRONCLAD_SHIELDS } else { gear::element::SHIELD_CHANCE }
    }
}

#[cfg(test)]
#[path = "run_tests.rs"]
mod run_tests;

#[path = "run_room.rs"]
mod run_room;
pub use run_room::{RunOf, elite_laid};

#[path = "abyss.rs"]
mod abyss;

#[path = "playlist_run.rs"]
mod playlist_run;

#[path = "mission.rs"]
mod mission;
pub use mission::{Mission, fight_rooms, mission_laid};

#[path = "saltfang.rs"]
pub mod saltfang;
pub use saltfang::throat_laid;
