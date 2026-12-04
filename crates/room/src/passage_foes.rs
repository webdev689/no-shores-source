//! A passage zone's foes: who stands at its depth, its bands on the sites' posts, its waves, and how many it stands at
//! once. The depth sets the roster from the Grey Tithe's own (`forest_foes.rs`); a strand, an old sea floor with its
//! wrecks inland, stands the Tithe's deck crew. A lamp's guard is the
//! design's, its Miniboss the Reeve at the second lamp and the Tithe-Mate at the third, and the fourth lamp's an Elite
//! Dungeon's Boss of the island's, by the week. The most a zone stands is by its size, Crowded's extra foes not
//! counted, and rises with its players as a public event's waves and great foes do.

use super::WAVE_STREAM;
use crate::Room;
use crate::forest_waves::forest_foes::{BAND_STREAM, CLEAR_M, member_of, roster, wave_from};
use crate::garrison::{Group, draws_of, index};
use ::foes::Rank::{self, Boss, Elite, Miniboss};
use ::foes::roster::{REEVE, TITHE_MATE};
use combat::fighter::FighterId;
use combat::sight::{apart, bearing};
use naval::random::Mulberry32;
use passage::{Current, Deal, Form, Ground, Mission};
use reach::Section;

/// How many more foes a zone stands for each player in it past the first, and a wave brings, at most this many more.
const FOES_PER_PLAYER: usize = 3;
const WAVE_MORE_MOST: usize = 3;
/// How much more health a zone's Miniboss or Boss stands with for each player in it past the first.
const HEALTH_PER_PLAYER: f64 = 0.5;
/// How far from the lamp its first band stands (m).
const LAMP_GUARD_M: f64 = 4.5;
/// A lamp's guard's Miniboss, or its Boss at the fourth: the Reeve, the Tithe-Mate, and one of the island's two Elite
/// Dungeons' Bosses, the week's by turns.
fn lamp_guard(lamp: u8, island: &str, week: u64) -> Option<(u8, Rank)> {
    match lamp {
        2 => Some((REEVE, Miniboss)),
        3 => Some((TITHE_MATE, Miniboss)),
        4 => {
            let place = gear::activities::ISLAND_PLACES.iter().find(|place| place.continent == island)?;
            Some((place.elite[usize::from(week % 2 == 1)].boss, Boss))
        }
        _ => None,
    }
}

/// Where a lamp's first band is tried, in turn: LAMP_GUARD_M east of the lamp, then north, west and south of it, where
/// rock closes a side under ground; last the post nearest the lamp.
fn beside_lamp(lamp: [f64; 2], posts: &[[f64; 2]]) -> Vec<[f64; 2]> {
    let sides = [[1.0, 0.0], [0.0, -1.0], [-1.0, 0.0], [0.0, 1.0]];
    let nearest = posts.iter().copied().min_by(|first, second| apart(*first, lamp).total_cmp(&apart(*second, lamp)));
    sides
        .into_iter()
        .map(|[east, south]| [lamp[0] + east * LAMP_GUARD_M, lamp[1] + south * LAMP_GUARD_M])
        .chain(nearest)
        .collect()
}

/// A vault's Miniboss in its end room: the Reeve to depth 10, the Tithe-Mate past it.
pub(crate) fn vault_miniboss(depth: u8) -> (u8, Rank) {
    if depth > 10 { (TITHE_MATE, Miniboss) } else { (REEVE, Miniboss) }
}

impl Room {
    /// Whether the zone is a strand above ground, where the deck crew stand.
    fn strand(&self) -> bool {
        self.zone().is_some_and(|zone| zone.zone.ground == Ground::Open { form: Form::Strand })
    }

    /// The most foes the zone stands at once now: its size's, Crowded's extra foes in each band standing, and three
    /// more for each player in it past the first.
    pub(crate) fn zone_foes_most(&self) -> usize {
        let bands = self.zone().map_or(0, |zone| zone.round.guards.len());
        self.counted_most() + self.band_crowding() * bands
    }

    /// A band's foes at a post as they count against the most, Crowded's extra not counted.
    pub(crate) fn band_counted(&self, post: usize) -> usize {
        self.garrison.get(post).map_or(0, |post| post.members.len().saturating_sub(self.band_crowding()))
    }

    /// The most foes, Crowded's not counted: the size's, and three more for each player in the zone past the first.
    pub(crate) fn counted_most(&self) -> usize {
        let Some(zone) = self.zone() else { return self.foes_most };
        zone.zone.size.foes_most() + FOES_PER_PLAYER * self.players_judged().saturating_sub(1)
    }

    /// The bands on the sites' posts, as many as the zone's most foes allow, the rest held back: a lamp's guard as the
    /// design gives it (an Elite band at the first lamp, a Miniboss and an Elite band at the second and third, a Boss
    /// and two Elite bands at the fourth); any other zone's a band on each post, from depth 6 one band in three led by
    /// an Elite and from depth 11 every band; none for a deal whose foes come in waves alone.
    pub(crate) fn stand_bands(&mut self, levels: (u8, u8)) {
        let Some(zone) = self.zone() else { return };
        let (deal, depth, posts) = (zone.zone.deal, zone.zone.depth, zone.sites.posts.clone());
        let (island, week, lamp) = (zone.island, zone.week, passage::lamp_number(depth));
        let near_lamp = zone.sites.lamp;
        let mut draws = draws_of(self.world_seed ^ BAND_STREAM);
        let mut groups: Vec<Group> = match (deal, lamp) {
            (Deal::Lamp, Some(number)) => {
                let great = lamp_guard(number, island, week).map(|great| Group {
                    members: vec![great],
                    leads: false,
                    farthest: true,
                    holds: false,
                });
                let elites = if number >= 4 { 2 } else { 1 };
                let bands: Vec<Group> = (0..elites).map(|_| self.band(&mut draws, depth, Some(true))).collect();
                great.into_iter().chain(bands).collect()
            }
            (Deal::Mission(Mission::Kindle | Mission::Hold | Mission::Ambush), _) => Vec::new(),
            _ => (0..posts.len()).map(|nth| self.band(&mut draws, depth, (nth % 3 == 0).then_some(false))).collect(),
        };
        if deal == Deal::Mission(Mission::Hunt) {
            // The marked band walks a round of the spots; the rest hold their posts.
            if let Some(first) = groups.first_mut() {
                first.farthest = false;
                if let Some(leader) = first.members.first_mut() {
                    *leader = (roster(depth, self.strand()).elites[0], Elite);
                }
            }
        }
        let crowding = self.band_crowding();
        let most = self.counted_most();
        let (mut standing, mut stood) = (0, 0);
        for (nth, group) in groups.into_iter().enumerate() {
            let tries = match (nth, near_lamp) {
                (0, Some(lamp)) if deal == Deal::Lamp => beside_lamp(lamp, &posts),
                _ => vec![posts.get(nth).copied().unwrap_or(posts.first().copied().unwrap_or_default())],
            };
            // Crowded's extra foes do not count against the most: it holds as many bands.
            let counted = group.members.len().saturating_sub(crowding);
            if stood == 0 || standing + counted <= most {
                if tries.iter().any(|&at| self.stand_band(&group, at, levels)) {
                    (standing, stood) = (standing + counted, stood + 1);
                }
            } else if let Some(zone) = self.zone_mut() {
                zone.held.push((group.members, group.farthest, tries[0]));
            }
        }
    }

    /// Stands a band at a post, girded at the zone's levels, Hardened's health on it, its places and its beat inside
    /// the hollow's floor above ground and the section under it: whether it stood.
    fn stand_band(&mut self, group: &Group, at: [f64; 2], levels: (u8, u8)) -> bool {
        let floor = self.zone().and_then(|zone| zone.floor.clone());
        let Some(section) = self.section.clone() else { return false };
        let section = Section { ring: floor.unwrap_or(section.ring), spawns: Vec::new(), ..section };
        let spots: Vec<(f64, f64)> =
            self.zone().map(|zone| zone.sites.spots.iter().map(|at| (at[0], at[1])).collect()).unwrap_or_default();
        let nth = (self.garrison.len() as u64) << 8;
        let mut draws = draws_of(self.world_seed ^ BAND_STREAM ^ nth);
        let mut beats = draws_of(self.world_seed ^ BAND_STREAM ^ 1 ^ nth);
        let lattice: &[(f64, f64)] = if group.farthest { &[] } else { &spots };
        let Some(mut post) = self.post_at(group, (at[0], at[1]), (&section, lattice, None), (&mut draws, &mut beats))
        else {
            return false;
        };
        let (seed, shield_chance) = (self.world_seed, self.shield_chance());
        let girded: u32 = self.garrison.iter().map(|post| post.members.len() as u32).sum();
        for (nth, &(_, rank, _, _)) in (girded..).zip(&post.members) {
            let (level, shield) = crate::garrison::gird_of(seed, nth, Some(levels), shield_chance);
            post.girds.push((level, shield.filter(|_| !matches!(rank, Miniboss | Boss))));
        }
        self.garrison.push(post);
        let number = self.garrison.len() - 1;
        self.stand_post(number);
        self.harden(&[number]);
        if let Some(zone) = self.zone_mut() {
            zone.round.guards.push(number);
        }
        self.toughen_posts(&[number]);
        true
    }

    /// Each tick: the most foes kept to the players in the zone, its Minibosses and Bosses toughened as more come, and
    /// a band held back stood once there is room and no player within CLEAR_M of its post.
    pub(crate) fn keep_zone_foes(&mut self) {
        let Some(zone) = self.zone() else { return };
        let (most_seen, levels, running) = (zone.most_seen, zone.levels, zone.round.done_at.is_none());
        let players = self.players_judged();
        if players > most_seen {
            let standing: Vec<FighterId> = self.foes.keys().copied().collect();
            self.toughen_great(&standing, most_seen.max(1), players);
            if let Some(zone) = self.zone_mut() {
                zone.most_seen = players;
            }
        }
        self.foes_most = self.zone_foes_most();
        if self.stand_spare(running) {
            return;
        }
        let Some((members, farthest, at)) = self.zone().and_then(|zone| zone.held.first().cloned()) else { return };
        let group = Group { members, leads: false, farthest, holds: false };
        // The bands stood, their foes fallen or not, hold the zone's most: only more players stand more.
        let crowding = self.band_crowding();
        let counted = |members: usize| members.saturating_sub(crowding);
        let guards = self.zone().map(|zone| zone.round.guards.clone()).unwrap_or_default();
        let stood: usize =
            guards.iter().filter_map(|&post| self.garrison.get(post)).map(|post| counted(post.members.len())).sum();
        let room_for = stood + counted(group.members.len()) <= self.counted_most();
        if running && room_for && self.clear_of_players(at) {
            // One whose post the mesh no longer reaches is let go, not tried again each tick.
            self.stand_band(&group, at, levels);
            if let Some(zone) = self.zone_mut() {
                zone.held.remove(0);
            }
        }
    }

    /// Whether no player stands within CLEAR_M of a place.
    pub(crate) fn clear_of_players(&self, at: [f64; 2]) -> bool {
        self.players.values().all(|player| apart([player.fighter.body.x, player.fighter.body.y], at) >= CLEAR_M)
    }

    /// Whether no player stands within CLEAR_M of a guard's post.
    pub(crate) fn post_clear(&self, post: usize) -> bool {
        self.garrison.get(post).is_some_and(|post| self.clear_of_players([post.at[0], post.at[1]]))
    }

    /// A band a round begun again left down stood again, the first in turn, once the round runs, there is room for it
    /// and no player is within CLEAR_M of its post: whether one waits.
    fn stand_spare(&mut self, running: bool) -> bool {
        let Some(post) = self.zone().and_then(|zone| zone.spare.first().copied()) else { return false };
        let guards = self.zone().map(|zone| zone.round.guards.clone()).unwrap_or_default();
        let stood: usize = guards.iter().map(|&each| self.band_counted(each)).sum();
        if running && self.post_clear(post) && stood + self.band_counted(post) <= self.counted_most() {
            self.stand_post(post);
            self.harden(&[post]);
            self.toughen_posts(&[post]);
            if let Some(zone) = self.zone_mut() {
                zone.spare.remove(0);
                zone.round.guards.push(post);
            }
        }
        true
    }

    /// The Minibosses and Bosses standing anew at these posts take the health of the most players the zone has seen.
    pub(crate) fn toughen_posts(&mut self, posts: &[usize]) {
        let most_seen = self.zone().map_or(1, |zone| zone.most_seen);
        let standing: Vec<FighterId> =
            posts.iter().filter_map(|&post| self.garrison.get(post)).flat_map(|post| post.standing.clone()).collect();
        self.toughen_great(&standing, 1, most_seen);
    }

    /// Each living Miniboss and Boss of `standing` stands with the health of `to` players' share where it stood with
    /// `from` players'.
    fn toughen_great(&mut self, standing: &[FighterId], from: usize, to: usize) {
        let share = |players: usize| 1.0 + HEALTH_PER_PLAYER * players.saturating_sub(1) as f64;
        let times = share(to) / share(from);
        if (times - 1.0).abs() < 1e-9 {
            return;
        }
        for id in standing {
            let Some(foe) = self.foes.get_mut(id).filter(|foe| !foe.fighter.dead()) else { continue };
            if matches!(foe.brain.rank, Miniboss | Boss) {
                foe.grow(times);
            }
        }
    }

    /// A band of the zone's roster at a depth: two to four, one or two more where Crowded runs, Veteran's share of its
    /// Minors standing as Majors, and led by an Elite where `elite` says (an Elite band, three Elites, for
    /// Some(true)), or as its depth makes it (from 6 one band in three, from 11 every band).
    fn band(&self, draws: &mut Mulberry32, depth: u8, elite: Option<bool>) -> Group {
        let size = 2 + index(draws, 3) + self.crowding();
        let elites = roster(depth, self.strand()).elites;
        let mut members: Vec<(u8, Rank)> = (0..size).map(|_| self.member(draws, depth)).collect();
        let led = match elite {
            Some(true) => true,
            Some(false) => depth >= 6,
            None => depth >= 11,
        };
        if led {
            members[0] = (elites[index(draws, elites.len())], Elite);
            if elite == Some(true) {
                members.truncate(3);
                for member in members.iter_mut().skip(1) {
                    *member = (elites[index(draws, elites.len())], Elite);
                }
            }
        }
        Group { members, leads: false, farthest: true, holds: false }
    }

    /// One of the roster's foes at a depth, Veteran's share of its Minors standing as Majors.
    pub(crate) fn member(&self, draws: &mut Mulberry32, depth: u8) -> (u8, Rank) {
        let veteran = self.current(Current::Veteran).map_or(0.0, |strength| passage::zone::VETERAN * strength);
        member_of(draws, depth, self.strand(), veteran)
    }

    /// How many of a band's foes Crowded added, which its most does not count: none in a lamp's, whose Elite bands are
    /// cut to three, Crowded's extra foes with them.
    fn band_crowding(&self) -> usize {
        if self.zone().is_some_and(|zone| zone.zone.deal == Deal::Lamp) { 0 } else { self.crowding() }
    }

    /// How many more foes Crowded stands in each band and wave: one, two past depth 14.
    pub(crate) fn crowding(&self) -> usize {
        let depth = self.zone().map_or(1, |zone| zone.zone.depth);
        match self.current(Current::Crowded) {
            Some(_) if depth > 14 => 2,
            Some(_) => 1,
            None => 0,
        }
    }

    /// Hardened's share more health on every foe standing at these garrison posts, as they stand.
    pub(crate) fn harden(&mut self, posts: &[usize]) {
        let Some(strength) = self.current(Current::Hardened) else { return };
        let standing: Vec<FighterId> =
            posts.iter().filter_map(|&post| self.garrison.get(post)).flat_map(|post| post.standing.clone()).collect();
        for id in standing {
            if let Some(foe) = self.foes.get_mut(&id) {
                foe.grow(1.0 + passage::zone::HARDENED * strength);
            }
        }
    }

    /// A wave of the Tithe: `size` of the zone's roster (two to four if none is asked, Crowded's more and a foe more
    /// for each player past the first), at the post or spot at least CLEAR_M from every player that is nearest one,
    /// each hunting the nearest player; none while the zone's waves standing leave no room for them.
    pub(crate) fn call_wave(&mut self, size: Option<usize>) {
        let Some(zone) = self.zone() else { return };
        let (called, depth) = (u32::from(zone.round.waves) + zone.round.number * 32, zone.zone.depth);
        let places: Vec<[f64; 2]> = zone.sites.posts.iter().chain(&zone.sites.spots).copied().collect();
        let mut draws = draws_of(self.world_seed ^ WAVE_STREAM ^ u64::from(called));
        let more = self.players_judged().saturating_sub(1).min(WAVE_MORE_MOST);
        let size = size.unwrap_or_else(|| 2 + index(&mut draws, 3) + more) + self.crowding();
        // Only the zone's waves count against its most here, so a reliquary's keepers and a vein's waves still come
        // while its bands stand.
        let waves = self.zone().map_or(0, |zone| {
            zone.round.wave_foes.iter().filter(|id| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead())).count()
        });
        if waves + size > self.counted_most() + self.crowding() {
            return;
        }
        let players = self.players_standing();
        let Some(from) = wave_from(&players, places) else { return };
        let mut ids = Vec::new();
        for nth in 0..size {
            let member = self.member(&mut draws, depth);
            let turn = core::f64::consts::TAU * nth as f64 / size as f64;
            let at = [
                from[0] + libm::sin(turn) * crate::garrison::SPREAD,
                from[1] - libm::cos(turn) * crate::garrison::SPREAD,
            ];
            let facing = players.first().map_or(0.0, |(_, body)| bearing(at, [body[0], body[1]]));
            ids.extend(self.stand_deal_foe(member, at, facing, 1_000 + called * 16 + nth as u32));
        }
        self.hunt_wave(&ids, &players);
        if let Some(zone) = self.zone_mut() {
            zone.round.waves = zone.round.waves.saturating_add(1);
            zone.round.wave_foes.extend(ids);
        }
    }

    /// A foe stood for the deal outside its bands (a wave's, a target's), at the zone's levels and the currents'
    /// weight.
    pub(crate) fn stand_deal_foe(
        &mut self,
        (number, rank): (u8, Rank),
        at: [f64; 2],
        facing: f64,
        nth: u32,
    ) -> Option<FighterId> {
        let levels = self.zone()?.levels;
        let id = self.stand_wave_foe((number, rank), at, facing, (nth, Some(levels)))?;
        if let Some(strength) = self.current(Current::Hardened)
            && let Some(foe) = self.foes.get_mut(&id)
        {
            foe.grow(1.0 + passage::zone::HARDENED * strength);
        }
        Some(id)
    }
}
