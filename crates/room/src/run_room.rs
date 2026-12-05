//! A dungeon's room for a run: a patrol's dungeon at any tier, an Elite Dungeon (four or five blocks to its own Boss)
//! at Normal or as the week's Elite or Abyss Dungeon, a sea island's, and a forest block's. The run is fixed as the
//! room opens: what its first clear pays and in which day or week, the day's or the week's modifiers, five revives at
//! Abyss and the week's fixed level. Its first
//! clear in its period pays as the cache opens (`pay_clear`), by the record each character keeps (`gear::clears`).

use super::{Pays, REVIVES, Run};
use crate::{PlayerId, Room};
use ::foes::Rank;
use ::foes::roster::REEVE;
use dungeon::Dungeon;
use gear::Difficulty;
use gear::activities::{Weekly, elite_dungeon, island_of, modifier_of_the_day, of_the_week, week_modifiers};
use gear::clock::{day_of, week_of};
use gear::gate::Place;
use gear::world::island_levels;

/// Which dungeon a run is of.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum RunOf {
    /// A patrol's dungeon by its number.
    Patrol { patrol: String, number: usize },
    /// An Elite Dungeon by its node's id: the Elite Dungeon at Normal, the week's Elite or Abyss at those.
    Elite { place: String },
    /// A playlist's run of an Elite Dungeon by its node's id, every foe at `foes_at`, one of its bands' levels.
    Playlist { place: String, foes_at: u8 },
    /// A sea island's, by its seed, its style's key and its continent.
    Sea { seed: u32, style: String, continent: String },
    /// A forest block's, laid as a sea island's, and the block it is behind (its hub town, week and depth), whose
    /// dungeon may be a dungeon of the day (`forest_day.rs`).
    Forest { seed: u32, style: String, continent: String, hub: String, week: u64, depth: u32 },
    /// A story mission's, by its id in `content/quests/missions.json`, at Normal alone (`mission.rs`).
    Mission { id: String },
    /// The Worm's Throat behind an Elite Dungeon's hollow wall, by its node's id, at Elite alone (`saltfang.rs`).
    Throat { place: String },
}

/// An Elite Dungeon's seed and style, fixed by its place: none for a place that is none.
#[must_use]
pub fn elite_laid(place: &str) -> Option<(u32, dungeon::Style)> {
    let elite = elite_dungeon(place)?;
    Some((dungeon::lane::named(&format!("elite:{place}")), dungeon::style_of(elite.style)?))
}

impl Room {
    /// The room of a run at `tier`, opened at Unix `minute`: none for a dungeon no rule lays, an Elite Dungeon at Elite
    /// or Abyss that is not this week's, or a sea island of no band.
    #[must_use]
    pub fn dungeon_run(of: &RunOf, tier: Difficulty, minute: u64) -> Option<Self> {
        let (day, week) = (day_of(minute), week_of(minute));
        let revives = (tier == Difficulty::Abyss).then_some(REVIVES);
        let end_reeve = (REEVE, Rank::Miniboss);
        let mut room = match of {
            RunOf::Mission { id } => {
                return (tier == Difficulty::Normal).then(|| Self::mission_run(id, minute)).flatten();
            }
            RunOf::Throat { place } => {
                return (tier == Difficulty::Elite).then(|| Self::throat_run(place, minute)).flatten();
            }
            RunOf::Patrol { patrol, number } => {
                let island = island_of(patrol).filter(|island| island.patrols.contains(&patrol.as_str()))?;
                if *number >= dungeon::PER_PATROL {
                    return None;
                }
                let run = Run { revives, ..Run::default() };
                let (seed, style) = dungeon::of_patrol(patrol, *number);
                let name = format!("{patrol}--dungeon-{number}");
                let levels = island_levels(island.continent);
                let mut room = Self::laid_dungeon(&name, &Dungeon::forge(seed, style), levels, end_reeve, Some(run))?;
                room.place = Some(Place::PatrolDungeon);
                room.island = Some(island.continent);
                room
            }
            RunOf::Elite { place } | RunOf::Playlist { place, .. } => {
                let (elite, island) = (elite_dungeon(place)?, island_of(place)?);
                let (seed, style) = elite_laid(place)?;
                let laid = Dungeon::forge_elite(seed, style);
                let played = match of {
                    RunOf::Playlist { foes_at, .. } => {
                        Some(super::playlist_run::playlist_run(tier, *foes_at, (day, week), revives)?)
                    }
                    _ => None,
                };
                let (levels, run, gated) = match (played, Weekly::of(tier)) {
                    (Some(played), _) => played,
                    (None, None) => {
                        let run = Run { revives, ..Run::default() };
                        (island_levels(island.continent), run, Place::EliteDungeon)
                    }
                    (None, Some(weekly)) => {
                        if of_the_week(week, weekly).id != elite.id {
                            return None;
                        }
                        let foes_at = weekly.foes_at();
                        let modifiers = week_modifiers(week, weekly);
                        let run = Run {
                            pays: Pays::Week { weekly, week },
                            modifiers,
                            revives,
                            foes_at: Some(foes_at),
                            ..Run::default()
                        };
                        (Some((foes_at, foes_at)), run, Place::Week(weekly))
                    }
                };
                let name = format!("{place}--elite-dungeon");
                let mut room = Self::laid_dungeon(&name, &laid, levels, (elite.boss, Rank::Boss), Some(run))?;
                // Saltfang's hidden wall, in the Warrens' run at Elite alone.
                if tier == Difficulty::Elite && matches!(of, RunOf::Elite { .. }) && place == super::saltfang::WARRENS {
                    room.lay_hollow_wall(&laid, seed);
                }
                room.place = Some(gated);
                room.island = Some(island.continent);
                room
            }
            RunOf::Sea { seed, style, continent } | RunOf::Forest { seed, style, continent, .. } => {
                // A forest block's dungeon stands at its depth's levels, as the block's own foes, whatever its tier.
                let levels = match of {
                    RunOf::Forest { hub, depth, .. } => crate::forest_dead::forest_levels(hub, *depth)?,
                    _ => island_levels(continent)?,
                };
                let style = dungeon::style_of(style)?;
                let name = format!("sea-dungeon-{continent}-{}-{seed:08x}", style.key);
                // The day's pay and its modifier are fixed together as the run opens, as the week's are.
                let today = match of {
                    RunOf::Forest { hub, week, depth, .. } => {
                        crate::forest_day::is_of_the_day(hub, *week, *depth, minute)
                    }
                    _ => false,
                };
                let modifiers =
                    if tier != Difficulty::Normal && today { vec![modifier_of_the_day(day)] } else { vec![] };
                let pays = if today { Pays::Day { day } } else { Pays::Nothing };
                let as_laid = matches!(of, RunOf::Forest { .. });
                let run = Run { pays, modifiers, revives, as_laid, ..Run::default() };
                let mut room =
                    Self::laid_dungeon(&name, &Dungeon::forge(*seed, style), Some(levels), end_reeve, Some(run))?;
                room.set_island(continent);
                room
            }
        };
        room.source = match of {
            RunOf::Patrol { .. } => gear::Source::Dungeon,
            RunOf::Elite { .. } | RunOf::Playlist { .. } => gear::Source::elite_at(tier),
            RunOf::Sea { .. } | RunOf::Forest { .. } => gear::Source::Sea,
            RunOf::Mission { .. } | RunOf::Throat { .. } => gear::Source::Dungeon,
        };
        if let (RunOf::Elite { place } | RunOf::Playlist { place, .. }, Some(run)) = (of, room.run.as_mut()) {
            run.place = Some(place.clone());
        }
        room.set_difficulty(tier);
        room.set_minute(minute);
        // A run keeps to one company: the ground its fallen bands won stays won while the company is in it.
        room.respawning.holds_ground = true;
        Some(room)
    }

    /// Pays a player the room keeps as the cache opens: the day's clear in the day the run was opened for, and the
    /// week's in the week the run was opened for. Its Vestige
    /// is kept with the record that pays it, in the carried ten, else the vault, else the mail, so it is never lost
    /// once paid. Nothing once taken.
    pub(crate) fn pay_clear(&mut self, player: PlayerId, level: u8) {
        let Some(pays) = self.run.as_ref().map(|run| run.pays.clone()) else { return };
        if matches!(pays, Pays::Playlist { .. }) {
            return self.pay_playlist(player, level);
        }
        if let Pays::Guild { key } = pays {
            return self.pay_delve(player, &key);
        }
        let (day, now, tier) = (self.day(), week_of(self.minute), self.difficulty);
        let dice = self.dice(player);
        // A player playing unkept keeps nothing: their record would be marked on a character the accounts never see.
        let Some(found) = self.players.get_mut(&player).filter(|found| found.owner.is_some()) else { return };
        let character = &mut found.character;
        let vestige = match pays {
            Pays::Nothing | Pays::Playlist { .. } | Pays::Guild { .. } => None,
            Pays::Day { day: opened } => {
                (opened == day).then(|| character.clear_of_the_day(day, tier, level, &dice)).flatten()
            }
            Pays::Week { weekly, week } => {
                (week == now).then(|| character.clear_of_the_week(week, weekly, &dice).map(Some)).flatten()
            }
        };
        // Paid, a Vestige to keep or a Normal one's item kept already; nothing once taken.
        let Some(paid) = vestige else { return };
        found.gear_changed = true;
        if let Some(vestige) = paid {
            character.keep_paid(vestige);
        }
    }

    /// Makes this run its guild's dungeon, the guild's key `key`: its clear pays as a sea island's dungeon's, and each
    /// member a guild package at their first clear of the week. False in a room that is no run.
    pub fn delve_for(&mut self, key: &str) -> bool {
        self.run.as_mut().map(|run| run.pays = Pays::Guild { key: key.to_owned() }).is_some()
    }

    /// Makes this run one begun from the region panel, whose end counts toward a quest's dungeon goal. False in a room
    /// that is no run.
    pub fn begun_from_region(&mut self) -> bool {
        self.run.as_mut().map(|run| run.region = true).is_some()
    }

    /// A guild package to a kept member of the run's guild from before the week turned, once a week: in the week of the
    /// clear, whatever week the run opened in, so a run across the turn still pays.
    fn pay_delve(&mut self, player: PlayerId, key: &str) {
        let seen = self.guilds.of(player).filter(|seen| crate::outpost::guild_key(&seen.id) == key);
        let Some(standing) = seen.map(|seen| seen.standing) else { return };
        let (dice, now) = (self.dice(player), week_of(self.minute));
        let Some(found) = self.players.get_mut(&player).filter(|found| found.owner.is_some()) else { return };
        // Refused once taken this week, to one who joined since it turned, or with ten Vestiges carried.
        if found.character.claim_delve_package(now, standing, &dice).is_ok() {
            found.gear_changed = true;
        }
    }
}

#[cfg(test)]
#[path = "run_room_tests.rs"]
mod run_room_tests;

#[cfg(test)]
#[path = "run_source_tests.rs"]
mod run_source_tests;
