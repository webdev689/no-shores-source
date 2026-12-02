//! A passage zone's deal, run by its room each tick once a player is in it: a skirmish, a vault and a lamp are done as
//! their guard is down, a reliquary once opened and a vein once its nodes are gathered; a mission as the design gives
//! it (Kindle's three dead lamps lit while waves come, Hold's ring held 90 s against waves, Hunt's marked band down,
//! Reckoning's three collectors down, who run once found, Gauntlet's farthest mouth reached, in time or late, Ambush's
//! three waves beaten, Sever's three tally posts broken). Done, it pays its cache to each player in the zone who took
//! part, once a dive, and opens their mouths; in a public room it begins again 60 s on, and a player who came after it
//! was done goes on once its next round is done.

use super::{DealTarget, Round};
use crate::{PlayerId, Room};
use ::foes::Rank::Major;
use ::foes::roster::{COLLECTOR, ENFORCER};
use combat::sight::apart;
use gear::dive::Route;
use gear::lamps::Cache;
use gear::objectives::{Deed, Feat};
use passage::{Deal, Mission, PieceKind};
use std::collections::BTreeSet;

/// A public room's deal begins again this long after it is done: 60 s.
pub(crate) const AGAIN_TICKS: u64 = 60 * 60;
/// Hold's ring held, and Gauntlet's time to reach the far mouth: 90 s each.
pub(crate) const HOLD_TICKS: u64 = 90 * 60;
pub(crate) const GAUNTLET_TICKS: u64 = 90 * 60;
/// A wave comes every 30 s while a Kindle or a Hold runs, once the last is down; an Ambush's comes as the last is
/// down, three in all.
pub(super) const WAVE_EVERY_TICKS: u64 = 30 * 60;
pub(crate) const AMBUSH_WAVES: u8 = 3;
/// How far a collector sees a player from, and a mouth counts as reached from (m).
const FOUND_M: f64 = 12.0;
pub(crate) const REACHED_M: f64 = 3.0;
/// How near the arrival a Gauntlet's runner stands in a round for their reaching the far mouth to count (m).
const SET_OUT_M: f64 = 6.0;
/// How fast a found collector runs, metres a second.
const FLEE_PACE: f64 = 5.5;
/// The foes a vein's gather calls, each node.
const GATHER_WAVE: usize = 2;
/// The names over a Hunt's marked Elite, a Reckoning's collectors and a Sever's tally posts.
const MARKED: &str = "The Marked";
const COLLECTOR_NAME: &str = "Collector";
pub(crate) const TALLY_POST: &str = "Tally Post";

impl Room {
    /// Lays what the deal stands beside its bands as the room opens: Kindle's dead lamps, Reckoning's collectors on
    /// the farthest spots, Sever's tally posts at their pieces, the room moving each itself. In a round begun again a
    /// target with a player within CLEAR_M of its place waits (`keep_waiting`), as its guards' posts do.
    pub(crate) fn lay_deal(&mut self) {
        let Some(zone) = self.zone() else { return };
        let deal = zone.zone.deal;
        let pieces = zone.pieces.clone();
        let spots = zone.sites.spots.clone();
        let (guards, number, waiting) = (zone.round.guards.clone(), zone.round.number, zone.round.waiting.clone());
        let mut round = Round { guards, number, waiting, ..Round::default() };
        let targets: Vec<DealTarget> = match deal {
            // As many dead lamps as the plan stands, so a laying with fewer spots is still finished.
            Deal::Mission(Mission::Kindle) => {
                round.lit =
                    vec![false; pieces.iter().filter(|piece| matches!(piece.kind, PieceKind::Kindle(_))).count()];
                Vec::new()
            }
            Deal::Mission(Mission::Reckoning) => (0..)
                .zip(spots.iter().take(passage::plan::COLLECTORS))
                .map(|(nth, at)| ((COLLECTOR, Major), *at, 0.0, 100 + nth, COLLECTOR_NAME))
                .collect(),
            Deal::Mission(Mission::Sever) => (0..)
                .zip(pieces.iter().filter(|piece| matches!(piece.kind, PieceKind::Post(_))))
                .map(|(nth, piece)| {
                    ((ENFORCER, Major), [piece.at[0], piece.at[1]], piece.facing, 200 + nth, TALLY_POST)
                })
                .collect(),
            _ => Vec::new(),
        };
        if let Some(zone) = self.zone_mut() {
            zone.round = round;
        }
        for (place, target) in targets.into_iter().enumerate() {
            if self.clear_of_players(target.1) {
                self.stand_target(place, target);
            } else if let Some(zone) = self.zone_mut() {
                zone.round.waiting_targets.push((place, target));
            }
        }
        self.mark_hunted();
    }

    /// Stands a deal's target, inert and named, among the round's targets in its place's order.
    fn stand_target(&mut self, place: usize, (foe, at, facing, nth, name): DealTarget) {
        let Some(id) = self.stand_deal_foe(foe, at, facing, nth) else { return };
        self.names.insert(id, name);
        self.inert.insert(id);
        let Some(round) = self.zone_mut().map(|zone| &mut zone.round) else { return };
        let waiting_before = round.waiting_targets.iter().filter(|(waits, _)| *waits < place).count();
        let at = place.saturating_sub(waiting_before).min(round.targets.len());
        round.targets.insert(at, id);
        round.found.insert(at, false);
    }

    /// A Hunt's marked band, its first guard's, named once it stands.
    fn mark_hunted(&mut self) {
        let Some(round) =
            self.zone().filter(|zone| zone.zone.deal == Deal::Mission(Mission::Hunt)).map(|zone| &zone.round)
        else {
            return;
        };
        let first = round.guards.first().copied().filter(|post| !round.waiting.contains(post));
        if let Some(id) = first.and_then(|post| self.garrison.get(post)?.standing.first().copied()) {
            self.names.insert(id, MARKED);
        }
    }

    /// While a round begun again runs, each of its guards' posts and targets waiting stands once no player is within
    /// CLEAR_M of where it stands.
    fn keep_waiting(&mut self) {
        let Some(round) = self.zone().map(|zone| &zone.round).filter(|round| round.done_at.is_none()) else { return };
        let posts: Vec<usize> = round.waiting.iter().copied().filter(|&post| self.post_clear(post)).collect();
        let targets: Vec<(usize, DealTarget)> =
            round.waiting_targets.iter().filter(|(_, target)| self.clear_of_players(target.1)).copied().collect();
        if posts.is_empty() && targets.is_empty() {
            return;
        }
        if let Some(round) = self.zone_mut().map(|zone| &mut zone.round) {
            round.waiting.retain(|post| !posts.contains(post));
            round.waiting_targets.retain(|(place, _)| targets.iter().all(|(standing, _)| standing != place));
        }
        for &post in &posts {
            self.stand_post(post);
        }
        self.harden(&posts);
        self.toughen_posts(&posts);
        for (place, target) in targets {
            self.stand_target(place, target);
        }
        self.mark_hunted();
    }

    /// Each tick: the round begins as the first player is in, its holds are kept, its deal run until it is done; in
    /// a public room it begins again AGAIN_TICKS after; and a player who has gathered every node of a vein counts it.
    pub(crate) fn keep_passage(&mut self) {
        let Some(zone) = self.zone() else { return };
        if self.players.is_empty() {
            return;
        }
        let (done_at, route) = (zone.round.done_at, zone.route);
        if zone.round.began.is_none() {
            let clock = self.clock;
            if let Some(zone) = self.zone_mut() {
                zone.round.began = Some(clock);
            }
        }
        self.keep_waiting();
        self.keep_zone_foes();
        self.keep_holds();
        match done_at {
            None => {
                self.run_deal();
                if self.deal_met() {
                    self.deal_done();
                } else {
                    self.keep_cold_lamp();
                }
            }
            Some(done) if route == Route::Public && self.clock >= done + AGAIN_TICKS => self.begin_again(),
            Some(_) => self.keep_cold_lamp(),
        }
    }

    /// Whether the round's guards are down: none waits to stand again, and each band stood is cleared.
    fn guards_down(&self) -> bool {
        let Some(round) = self.zone().map(|zone| &zone.round) else { return false };
        round.waiting.is_empty()
            && round.guards.iter().all(|&post| self.garrison.get(post).is_none_or(|post| post.cleared_at.is_some()))
    }

    /// Whether the round's deal is met now.
    fn deal_met(&self) -> bool {
        let Some(zone) = self.zone() else { return false };
        let round = &zone.round;
        match zone.zone.deal {
            Deal::Mission(Mission::Kindle) => round.lit.iter().all(|lit| *lit),
            Deal::Mission(Mission::Hold) => round.held >= HOLD_TICKS,
            Deal::Mission(Mission::Hunt) => round.guards.first().is_none_or(|&post| {
                !round.waiting.contains(&post) && self.garrison.get(post).is_none_or(|post| post.cleared_at.is_some())
            }),
            Deal::Mission(Mission::Reckoning | Mission::Sever) => {
                round.waiting_targets.is_empty() && round.targets.iter().all(|&id| !self.standing_foe(id))
            }
            Deal::Mission(Mission::Gauntlet) => round.reached && !self.gauntlet_running(),
            Deal::Mission(Mission::Ambush) => {
                round.waves >= AMBUSH_WAVES && round.wave_foes.iter().all(|&id| !self.standing_foe(id))
            }
            Deal::Reliquary => round.opened,
            Deal::Vein => !self.resource_nodes.is_empty() && round.gathered.len() >= self.resource_nodes.len(),
            Deal::Skirmish | Deal::Vault | Deal::Lamp => self.guards_down(),
        }
    }

    /// Runs a mission's own rules for a tick: its waves, Hold's ring, Reckoning's collectors, Gauntlet's far mouth.
    fn run_deal(&mut self) {
        let Some(zone) = self.zone() else { return };
        let (deal, began) = (zone.zone.deal, zone.round.began.unwrap_or(self.clock));
        let since = self.clock.saturating_sub(began);
        match deal {
            Deal::Mission(Mission::Kindle | Mission::Hold) => {
                let last_down = zone.round.wave_foes.iter().all(|&id| !self.standing_foe(id));
                if since.is_multiple_of(WAVE_EVERY_TICKS) && last_down {
                    self.call_wave(None);
                }
                if deal == Deal::Mission(Mission::Hold)
                    && self.ring_held()
                    && let Some(zone) = self.zone_mut()
                {
                    zone.round.held += 1;
                }
            }
            Deal::Mission(Mission::Ambush) => {
                let round = &zone.round;
                if round.waves < AMBUSH_WAVES && round.wave_foes.iter().all(|&id| !self.standing_foe(id)) {
                    self.call_wave(None);
                }
            }
            Deal::Mission(Mission::Reckoning) => self.run_collectors(),
            Deal::Mission(Mission::Gauntlet) => {
                let Some(far) = self.far_mouth() else { return };
                let (arrive, number) = (zone.sites.arrive, zone.zone.number);
                let at = |player: &crate::players::Player| [player.fighter.body.x, player.fighter.body.y];
                // A run is set out on from the way in in this round, by one whose dive is here and not yet done.
                let running = |player: &crate::players::Player| {
                    !player.fighter.dead()
                        && player.character.passage.as_ref().is_some_and(|dive| dive.zone == number && !dive.done)
                };
                let setting_out: Vec<PlayerId> = self
                    .players
                    .iter()
                    .filter(|(_, player)| running(player) && apart(at(player), arrive) <= SET_OUT_M)
                    .map(|(id, _)| *id)
                    .collect();
                let reachers: Vec<PlayerId> = self
                    .players
                    .iter()
                    .filter(|(id, player)| {
                        running(player)
                            && (zone.round.set_out.contains(id) || setting_out.contains(id))
                            && apart(at(player), far) <= REACHED_M
                    })
                    .map(|(id, _)| *id)
                    .collect();
                let Some(zone) = self.zone_mut() else { return };
                zone.round.set_out.extend(setting_out);
                self.reach_far_mouth(&reachers);
            }
            _ => {}
        }
    }

    /// Hold's ring: round its first spot, held while a player stands in it, alive, and no foe within CONTEST_M of it;
    /// those in it take part.
    fn ring_held(&mut self) -> bool {
        let Some(ring) = self.zone().and_then(|zone| zone.sites.spots.first().copied()) else { return false };
        let holding: Vec<PlayerId> = self
            .players
            .iter()
            .filter(|(_, player)| {
                let at = [player.fighter.body.x, player.fighter.body.y];
                !player.fighter.dead() && apart(at, ring) <= passage::plan::RING_M
            })
            .map(|(id, _)| *id)
            .collect();
        if let Some(zone) = self.zone_mut() {
            zone.round.took_part.extend(&holding);
        }
        !holding.is_empty() && !self.contested(ring)
    }

    /// The onward mouth farthest from the way in, Gauntlet's goal.
    pub(crate) fn far_mouth(&self) -> Option<[f64; 2]> {
        let sites = &self.zone()?.sites;
        sites.far_mouth().and_then(|far| sites.onward.get(far)).map(|door| door.at)
    }

    /// Each collector found (a player within FOUND_M) runs from the nearest player to the spot farthest from them.
    fn run_collectors(&mut self) {
        let Some(zone) = self.zone() else { return };
        let (targets, mut found, spots) =
            (zone.round.targets.clone(), zone.round.found.clone(), zone.sites.spots.clone());
        let players: Vec<[f64; 2]> = self
            .players
            .values()
            .filter(|player| !player.fighter.dead())
            .map(|player| [player.fighter.body.x, player.fighter.body.y])
            .collect();
        for (nth, id) in targets.iter().enumerate() {
            let Some(body) = self.foes.get(id).filter(|foe| !foe.fighter.dead()).map(|foe| foe.fighter.body) else {
                continue;
            };
            let nearest = |at: [f64; 2]| players.iter().map(|player| apart(*player, at)).fold(f64::INFINITY, f64::min);
            if nearest([body.x, body.y]) <= FOUND_M {
                found[nth] = true;
            }
            if !found[nth] {
                continue;
            }
            let away = spots.iter().copied().max_by(|one, two| nearest(*one).total_cmp(&nearest(*two)));
            if let Some(away) = away {
                let to = [away[0], away[1], self.floor_height(away)];
                self.walk_inert(*id, to, FLEE_PACE);
            }
        }
        if let Some(zone) = self.zone_mut() {
            zone.round.found = found;
        }
    }

    fn floor_height(&self, at: [f64; 2]) -> f64 {
        movement::Terrain::height_at(&self.floor, at[0], at[1])
    }

    /// Gauntlet runners at the far mouth, each on their own clock: one within their 90 s from their arrival or the
    /// round's start (the later) is paid at once, one past it is late and unpaid, and either has the deal done for
    /// their dive; the round runs on for any runner still in time.
    pub(crate) fn reach_far_mouth(&mut self, reachers: &[PlayerId]) {
        if reachers.is_empty() {
            return;
        }
        let late: Vec<PlayerId> = reachers.iter().copied().filter(|id| self.gauntlet_late(*id)).collect();
        let Some(zone) = self.zone_mut() else { return };
        zone.round.reached = true;
        zone.round.late.extend(late);
        zone.round.took_part.extend(reachers.iter().copied());
        self.deal_done_for(reachers);
    }

    /// Whether a Gauntlet runner is past their 90 s: from their arrival, or an earlier round's player from this one's
    /// start.
    fn gauntlet_late(&self, player: PlayerId) -> bool {
        let Some(zone) = self.zone() else { return false };
        let began = zone.round.began.unwrap_or(self.clock);
        let came = zone.arrived.get(&player).copied().unwrap_or(began).max(began);
        self.clock.saturating_sub(came) > GAUNTLET_TICKS
    }

    /// Whether a runner set out in this round is still in their time and not yet at the far mouth, fallen or not: the
    /// round waits for them.
    fn gauntlet_running(&self) -> bool {
        let Some(zone) = self.zone() else { return false };
        let number = zone.zone.number;
        self.players.iter().any(|(id, player)| {
            zone.round.set_out.contains(id)
                && player.character.passage.as_ref().is_some_and(|dive| dive.zone == number && !dive.done)
                && !self.gauntlet_late(*id)
        })
    }

    /// The deal done: each player in the zone has it done for their dive (`deal_done_for`), and the round with it.
    /// One who came after an earlier round was done is in this one. Each account away that took part, not late, is
    /// owed its cache as it comes back (`first_arrival`).
    fn deal_done(&mut self) {
        let players: Vec<PlayerId> = self.players.keys().copied().collect();
        self.deal_done_for(&players);
        let clock = self.clock;
        if let Some(zone) = self.zone_mut() {
            zone.round.done_at = Some(clock);
            let owed = zone.round.left.iter().filter(|(_, [took_part, _, late])| *took_part && !*late);
            zone.owed.extend(owed.map(|(owner, _)| owner.clone()));
        }
    }

    /// The deal done for these players: each has it done for their dive, opening their mouths, and one who took part
    /// is paid its cache once a dive (a Gauntlet's none who reached its far mouth late), the passages' bounties
    /// counted.
    pub(crate) fn deal_done_for(&mut self, players: &[PlayerId]) {
        let Some(round) = self.zone().map(|zone| &zone.round) else { return };
        let due = |player: &PlayerId| round.took_part.contains(player) && !round.late.contains(player);
        let paying: Vec<(PlayerId, bool)> = players.iter().map(|player| (*player, due(player))).collect();
        self.deal_done_paying(&paying);
    }

    /// The deal done for each of these players' dives, opening their mouths, and its cache paid, once a dive, to each
    /// whose pay is due, the passages' bounties counted.
    pub(crate) fn deal_done_paying(&mut self, players: &[(PlayerId, bool)]) {
        let Some(zone) = self.zone() else { return };
        let (deal, number, depth, levels, island, week) =
            (zone.zone.deal, zone.zone.number, zone.zone.depth, zone.levels, zone.island, zone.week);
        let (difficulty, source) = (self.difficulty, self.source);
        let cache = match deal {
            Deal::Skirmish => Some(Cache::Skirmish),
            Deal::Mission(_) => Some(Cache::Mission),
            Deal::Vault => Some(Cache::Vault),
            Deal::Vein => Some(Cache::Vein),
            Deal::Reliquary => Some(Cache::Reliquary),
            Deal::Lamp => passage::lamp_number(depth).map(Cache::Lamp),
        };
        let at = gear::lamps::Zone { island, week, zone: number, depth, level: levels.1 };
        for &(player, due) in players {
            let dice = self.dice(player);
            let Some(found) = self.players.get_mut(&player) else { continue };
            found.character.dive_deal_done(number);
            let cache = cache.filter(|_| due);
            let paid = cache.is_some_and(|cache| found.character.pay_cache(at, cache, difficulty, source, &dice));
            found.gear_changed = true;
            // The bounties count only those its cache paid, once a dive, so a round camped counts nothing more.
            if !paid {
                continue;
            }
            let deed = match deal {
                Deal::Mission(_) => Some(Deed::Mission),
                Deal::Reliquary => Some(Deed::Reliquary),
                Deal::Vein => Some(Deed::Vein),
                _ => None,
            };
            if let Some(deed) = deed {
                self.saw(player, &Feat::Passage(deed));
            }
            if deal == Deal::Mission(Mission::Kindle)
                && let Some(found) = self.players.get_mut(&player)
            {
                found.character.toward_bounties(gear::atheric_bounty::Toward::Kindled { island });
            }
            if deal == Deal::Reliquary {
                self.quest_drop(player, gear::atheric_bounty::At::Reliquary { island, depth });
            }
        }
    }

    /// A public room's deal begins again: its guards cleared stand again (a band still standing keeps its own) while
    /// the players there now make room for them, the rest kept to stand as more come; its targets with them, its
    /// progress from nothing. A guard or target with a player within CLEAR_M of where it stands waits until none is.
    /// The accounts there are in it from its start, and one away comes into it anew.
    fn begin_again(&mut self) {
        let Some(zone) = self.zone() else { return };
        let (guards, targets, waves) =
            (zone.round.guards.clone(), zone.round.targets.clone(), zone.round.wave_foes.clone());
        // A Hunt's marked band is its target, which stands again whoever is there.
        let marked = guards.first().copied().filter(|_| zone.zone.deal == Deal::Mission(Mission::Hunt));
        for id in targets.into_iter().chain(waves) {
            self.gone(id);
        }
        let cleared = |post: &usize| self.garrison.get(*post).is_some_and(|post| post.cleared_at.is_some());
        let (cleared, still): (Vec<usize>, Vec<usize>) = guards.into_iter().partition(cleared);
        let mut standing: usize = still.iter().map(|&post| self.band_counted(post)).sum();
        let (mut again, mut spare) = (Vec::new(), Vec::new());
        for post in cleared {
            let size = self.band_counted(post);
            // As the bands first stood: the first always, then each the most foes make room for.
            if Some(post) == marked || (standing == 0 && again.is_empty()) || standing + size <= self.counted_most() {
                standing += size;
                again.push(post);
            } else {
                spare.push(post);
            }
        }
        // Each stands now where no player is near its post; the rest wait for them to go (`keep_waiting`).
        let (now, waiting): (Vec<usize>, Vec<usize>) = again.into_iter().partition(|&post| self.post_clear(post));
        for &post in &now {
            self.stand_post(post);
        }
        self.harden(&now);
        self.toughen_posts(&now);
        if let Some(zone) = self.zone_mut() {
            zone.round.guards.retain(|post| !spare.contains(post));
            zone.spare.extend(spare);
        }
        let clock = self.clock;
        let here: BTreeSet<String> = self.players.values().filter_map(|found| found.owner.clone()).collect();
        if let Some(zone) = self.zone_mut() {
            zone.round.number += 1;
            zone.round.waiting = waiting;
            zone.came.retain(|owner, _| here.contains(owner));
        }
        self.lay_deal();
        if let Some(zone) = self.zone_mut() {
            zone.round.began = Some(clock);
        }
    }

    /// A vein's node gathered by a player: counted gathered this round, the player taking part, and a wave of two
    /// called.
    pub(crate) fn vein_gathered(&mut self, player: PlayerId, node: u8) {
        let Some(zone) = self.zone_mut().filter(|zone| zone.zone.deal == Deal::Vein && zone.round.done_at.is_none())
        else {
            return;
        };
        zone.round.gathered.insert(node);
        zone.round.took_part.insert(player);
        self.call_wave(Some(GATHER_WAVE));
    }

    /// Whether the zone's mouths are open for a player: once its deal was done for their dive, or at once in a
    /// gauntlet.
    pub(crate) fn mouths_open(&self, player: PlayerId) -> bool {
        let Some(zone) = self.zone() else { return false };
        zone.zone.deal == Deal::Mission(Mission::Gauntlet) || self.dive_done_here(player)
    }

    /// Whether the clock's week is past the zone's web's: its ways lead elsewhere now.
    pub fn shifted(&self) -> bool {
        self.zone().is_some_and(|zone| gear::clock::week_of(self.minute) > zone.week)
    }
}
