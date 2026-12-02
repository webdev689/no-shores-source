//! Public events at sea (bible "Public Events", "At sea"), run as the land's are: on a clock (`schedule`, a pure
//! function by water and minute, which the page's `seaEventsLaw.ts` agrees with), in each of the Grey Tithe's two
//! waters by turns. A Tithe convoy sails the last leg of a lane to the water's port, to be sunk before its laden ship
//! makes port; a merchantman of the houses lies beset by Tithe ships, to be saved before it sinks (`ships`). Each has
//! `COUNTDOWN_MINUTES`; its heroic task is the whole of it within `HEROIC_MINUTES`. A player takes part who sails
//! within `PART_M` of its ships for 30 s or fights one; won, each who took part finds a chest in the flotsam, paid by
//! the land's chest rules (`flotsam::chests`), its tier three where the heroic task was met.

use super::Sea;
use super::musters::Mustered;
use crate::PlayerId;
use crate::battle::Sank;
use crate::clash::Clash;
use crate::flotsam::{FLOAT_TICKS, SeaChest};
use crate::public::{Heroic, Part, Phase, PublicMark, PublicSeen, TICKS_PER_MINUTE, Who, took_part};
use std::collections::BTreeMap;

/// The waters that hold events, in the order of their place on the clock: the Grey Tithe's two.
pub const WATERS: [&str; 2] = super::strike::TITHE_WATERS;
/// Each water runs one every `PERIOD_MINUTES`, the second `WATER_APART_MINUTES` after the first, so the sea runs
/// one at a time; each has `COUNTDOWN_MINUTES`, its heroic task the whole of it within `HEROIC_MINUTES`.
pub const PERIOD_MINUTES: u64 = 30;
pub const WATER_APART_MINUTES: u64 = 15;
pub const COUNTDOWN_MINUTES: u64 = 8;
pub const HEROIC_MINUTES: u64 = 5;
pub const RESULT_TICKS: u64 = 12 * 60;
/// A player takes part who sails within this of its ships (metres), for `crate::public::PRESENT_TICKS`.
pub const PART_M: f64 = 2_000.0;
/// The sea's told line as a player is first counted among those taking part.
pub const COUNTED: f64 = 46.0;
/// How long an event's chest lies to be gathered, ticks: ten minutes.
const CHEST_TICKS: u64 = FLOAT_TICKS * 10 / 3;

/// Which event at sea, numbered after the land's two.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SeaKind {
    Convoy = 3,
    Merchantman = 4,
}

/// The event `water` runs at `minute` (Unix minutes), and the minute it starts; none for a water that holds none.
#[must_use]
pub fn schedule(water: &str, minute: u64) -> Option<(SeaKind, u64)> {
    let place = WATERS.iter().position(|each| *each == water)? as u64;
    let offset = place * WATER_APART_MINUTES;
    let slot = minute.checked_sub(offset)? / PERIOD_MINUTES;
    // Each water runs the two by turns, and the two waters run different ones at once.
    let kind = if (slot + place).is_multiple_of(2) { SeaKind::Convoy } else { SeaKind::Merchantman };
    Some((kind, offset + slot * PERIOD_MINUTES))
}

/// The next event to start after `minute` in any water: its water, kind and start minute.
#[must_use]
pub fn next_after(minute: u64) -> Option<(&'static str, SeaKind, u64)> {
    let ahead = |water: &'static str| {
        let (_, start) = schedule(water, minute)?;
        let next = start + PERIOD_MINUTES;
        Some((water, schedule(water, next)?.0, next))
    };
    WATERS.iter().filter_map(|water| ahead(water)).min_by_key(|(.., start)| *start)
}

/// The event running: what, where and from which minute, how it stands, its countdown (or its result's time left),
/// its heroic task and its window's ticks left, its middle (its laden ship or its merchantman), its level, its ships,
/// the convoy's way to port, the merchantman's fight while no player is in it, and each player's part.
#[derive(Debug)]
pub struct Running {
    pub kind: SeaKind,
    pub water: &'static str,
    pub start: u64,
    pub phase: Phase,
    pub ticks_left: u64,
    pub heroic: Heroic,
    pub heroic_ticks: u64,
    pub middle: [f64; 2],
    pub level: u8,
    /// The convoy's ships, its laden ship first; the merchantman's Tithe ships.
    pub ships: Vec<Mustered>,
    /// The convoy's way to port, corner by corner, the port last.
    pub way: Vec<[f64; 2]>,
    /// The merchantman's traffic number, the share of its hull it keeps, and its fight while no player is in it.
    pub merchant: Option<(u64, f64)>,
    pub clash: Option<Clash>,
    parts: BTreeMap<Who, Part>,
}

impl Running {
    /// Whether any player is counted in among those taking part.
    #[must_use]
    pub fn counted(&self) -> bool {
        self.parts.values().any(took_part)
    }

    /// Whether any player has fought one of its ships: sailing near alone is no help to a merchantman.
    #[must_use]
    pub fn fought(&self) -> bool {
        self.parts.values().any(|part| part.did)
    }
}

/// The sea's events: the minute each water's last event began (or was let pass), and the one running.
#[derive(Debug, Default)]
pub struct SeaEvents {
    handled: BTreeMap<&'static str, u64>,
    pub running: Option<Running>,
    /// The next event's start and where it is fought, worked out once as it comes due, never for each snapshot.
    next: Option<(u64, Option<[f64; 2]>)>,
}

impl Sea {
    /// Who a player is to the parts: their account where the host told it, else their number.
    /// Who a player is to the parts: their account and their character's name where the host told them (one account
    /// holds several characters, and each takes part alone), else their number.
    fn who_at_sea(&self, player: PlayerId) -> Who {
        let Some(account) = self.harbour.accounts.get(&player) else { return Who::Player(player) };
        let name = self.harbour.names.get(&player).map_or("", String::as_str);
        Who::Account(format!("{account}#{name}"))
    }

    /// One tick of the events, after the fights stepped (`sank`, this tick's sinkings): the one due begins; the one
    /// running plays, its parts are counted, it is won or failed, and its result shows its time and is gone.
    pub(super) fn tick_events(&mut self, sank: &[Sank], time: f64) {
        if self.minute == 0 {
            return;
        }
        if let Some((water, kind, start)) = next_after(self.minute)
            && self.events.next.is_none_or(|(kept, _)| kept != start)
        {
            self.events.next = Some((start, self.event_place(water, kind)));
        }
        if self.events.running.is_none() {
            self.events.running = self.begin_due(time);
        }
        let Some(mut running) = self.events.running.take() else { return };
        if running.phase == Phase::Running {
            self.play_event(&mut running, sank, time);
            self.count_parts(&mut running);
            running.heroic_ticks = running.heroic_ticks.saturating_sub(1);
            if running.heroic == Heroic::Offered && running.heroic_ticks == 0 {
                running.heroic = Heroic::Missed;
            }
            if let Some(won) = self.event_outcome(&running) {
                self.settle_event(&mut running, won);
            }
        }
        running.ticks_left = running.ticks_left.saturating_sub(1);
        if running.ticks_left == 0 && running.phase == Phase::Running {
            self.settle_event(&mut running, false);
        }
        if running.ticks_left > 0 {
            self.events.running = Some(running);
        }
    }

    /// The event the clock has due in a water this sea holds, begun: none for one already begun or let pass, one
    /// whose countdown its start has already run out, or one with no place in its water.
    fn begin_due(&mut self, time: f64) -> Option<Running> {
        for water in WATERS {
            let Some((kind, start)) = schedule(water, self.minute) else { continue };
            if self.events.handled.get(water) == Some(&start) || self.minute - start >= COUNTDOWN_MINUTES {
                continue;
            }
            self.events.handled.insert(water, start);
            let late = self.minute - start;
            let mut running = self.stand_event(water, kind, start, time)?;
            running.ticks_left = (COUNTDOWN_MINUTES - late) * TICKS_PER_MINUTE;
            running.heroic_ticks = (HEROIC_MINUTES.saturating_sub(late)) * TICKS_PER_MINUTE;
            return Some(running);
        }
        None
    }

    /// Counts each player at sea out of home waters within `PART_M` of the event's ships or its middle, and marks each
    /// in a fight holding one of them as having done something for it; one first counted is told so.
    fn count_parts(&mut self, running: &mut Running) {
        let places: Vec<[f64; 2]> = std::iter::once(running.middle)
            .chain(running.ships.iter().filter(|ship| ship.fights_on()).map(|ship| [ship.hostile.x, ship.hostile.y]))
            .collect();
        let near = |at: [f64; 2]| places.iter().any(|place| libm::hypot(place[0] - at[0], place[1] - at[1]) <= PART_M);
        let present: Vec<PlayerId> = self
            .ships()
            .filter(|(_, ship)| !self.chart.home([ship.x, ship.y]) && near([ship.x, ship.y]))
            .map(|(player, _)| player)
            .collect();
        let ids: Vec<u32> = running.ships.iter().map(|ship| ship.hostile.id).collect();
        let traffic = running.merchant.map(|(traffic, _)| traffic);
        let holds = |fought: &&crate::battle::SeaFight| {
            fought.hostiles.values().any(|hostile| ids.contains(&hostile.id))
                || fought.friends.values().any(|friend| Some(friend.traffic) == traffic)
        };
        let fighting: Vec<PlayerId> =
            self.fights.list.iter().filter(holds).flat_map(|fought| fought.crews.keys().copied()).collect();
        let tick = self.clock as f64;
        for player in present.iter().chain(&fighting) {
            let who = self.who_at_sea(*player);
            let part = running.parts.entry(who).or_default();
            let before = took_part(part);
            if fighting.contains(player) {
                part.did = true;
            } else {
                part.present = part.present.saturating_add(1);
            }
            if !before && took_part(part) {
                self.harbour.told.push((*player, vec![COUNTED, tick]));
            }
        }
    }

    /// Won or failed: the result shows `RESULT_TICKS`; won, each player at sea who took part is laid a chest at its
    /// middle, of tier 1, or 3 with its heroic task met. Whatever of it still sails is let go.
    fn settle_event(&mut self, running: &mut Running, won: bool) {
        if running.heroic == Heroic::Offered {
            running.heroic = if won { Heroic::Met } else { Heroic::Missed };
        }
        running.phase = if won { Phase::Won } else { Phase::Failed };
        running.ticks_left = RESULT_TICKS;
        // A fight still running with no player in it goes back to the sea: its ships sail on as any ship's do, a
        // merchantman afloat for its port.
        if let Some(clash) = running.clash.take() {
            let (tithe, friends) = clash.sail_on();
            let parted: Vec<u32> = tithe.iter().map(|hostile| hostile.id).collect();
            self.hostiles.back_from_clash(tithe);
            self.friendlies.back_from_clash(&parted, friends);
        }
        if !won {
            return;
        }
        let tier = 1 + if running.heroic == Heroic::Met { 2 } else { 0 };
        // Every event stands ships, each of its level: the first gives the chest its rank and level.
        let Some(first) = running.ships.first().map(|ship| ship.hostile) else { return };
        let tick = self.clock as f64;
        let players: Vec<PlayerId> = self.berths.keys().copied().collect();
        for player in players {
            let taken = running.parts.get(&self.who_at_sea(player)).is_some_and(took_part);
            if !taken {
                continue;
            }
            let down =
                Sank { hostile: first, at: running.middle, players: vec![player], wind: [0.0; 2], struck: false };
            let chest = SeaChest::Event { tier, water: running.water };
            let laid = self.harbour.flotsam.lay_chest(player, &down, chest, self.clock + CHEST_TICKS);
            // The win counts as its chest is laid, as a land event's does, whether or not its chest is opened.
            if let Some(character) = self.harbour.characters.get_mut(&player) {
                let dice = gear::dice::Dice { seed: running.start ^ 0x5ea_e7e7, tick: self.clock, player };
                character.event_won(running.water, &dice);
                let mut fields = vec![("zone", running.water)];
                fields.extend((tier >= 3).then_some(("heroic", "met")));
                character.count(&gear::triumphs::Moment::new("event", &fields));
                self.harbour.changed.insert(player);
            }
            let event = naval::fight::Event::Flotsam { id: laid.id, at: laid.at, kind: naval::fight::Piece::Chest };
            self.harbour.told.extend(naval::wire::told_numbers(&event, tick).map(|numbers| (player, numbers)));
        }
    }

    /// The events as every snapshot shows them: the one running (or the last's result) and the next.
    #[must_use]
    pub fn event_seen(&self) -> Option<PublicSeen> {
        if self.minute == 0 || self.events.running.is_none() && next_after(self.minute).is_none() {
            return None;
        }
        let (next_kind, next_ground, next_ticks) =
            next_after(self.minute).map_or((0, [0.0; 3], 0), |(_, kind, start)| {
                let place = self.events.next.filter(|(kept, _)| *kept == start).and_then(|(_, at)| at);
                let ground = place.map_or([0.0; 3], |at| [at[0], at[1], 0.0]);
                let ticks = (start.saturating_sub(self.minute)) * TICKS_PER_MINUTE;
                (kind as u8, ground, u32::try_from(ticks).unwrap_or(u32::MAX))
            });
        let mut seen = PublicSeen {
            kind: 0,
            phase: 0,
            ground: [0.0; 3],
            radius: PART_M,
            ticks_left: 0,
            next_kind,
            next_ground,
            next_ticks,
            stage: 0,
            stages: 0,
            progress: 0,
            needed: 1_000,
            heroic: 0,
            heroic_ticks: 0,
            bonus: false,
            marks: Vec::new(),
            next_wave_ticks: 0,
        };
        let Some(running) = &self.events.running else { return Some(seen) };
        let kept = match running.kind {
            SeaKind::Convoy => {
                running.ships.first().map_or(0.0, |laden| if laden.fights_on() { laden.hull } else { 0.0 })
            }
            SeaKind::Merchantman => running.merchant.map_or(0.0, |(_, hull)| hull),
        };
        seen.kind = running.kind as u8;
        seen.phase = running.phase as u8;
        seen.ground = [running.middle[0], running.middle[1], 0.0];
        seen.ticks_left = u32::try_from(running.ticks_left).unwrap_or(u32::MAX);
        seen.progress = (kept * 1_000.0).round() as u16;
        seen.heroic = running.heroic as u8;
        seen.heroic_ticks = u32::try_from(running.heroic_ticks).unwrap_or(u32::MAX);
        seen.marks = self.event_marks(running);
        Some(seen)
    }
}

/// What an event at sea's mark is of: a Tithe ship, the convoy's laden ship, the merchantman, and the convoy's port.
pub const TITHE_SHIP: u8 = 9;
pub const LADEN: u8 = 10;
pub const MERCHANT: u8 = 11;
pub const PORT: u8 = 12;
/// A ship mark's state: at sea, fighting, gone (sunk, struck or made port).
pub const AT_SEA: u8 = 1;
pub const FIGHTING: u8 = 2;
pub const GONE: u8 = 3;

/// A mark of a ship: what it is, its number, where it is and the share of its hull it keeps.
pub(super) fn ship_mark(kind: u8, id: u32, at: [f64; 2], (hull, state): (f64, u8)) -> PublicMark {
    PublicMark { kind, id, at: [at[0], at[1], 0.0], health: hull as f32, state }
}

#[path = "sea_event_ships.rs"]
mod ships;

#[cfg(test)]
#[path = "sea_events_tests.rs"]
mod tests;
