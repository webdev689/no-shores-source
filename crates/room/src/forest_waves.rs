//! A barren block's waves: a glade is always barren, and a stand one week in three by its own seed, so every copy of
//! the block agrees. As players go through it the Grey Tithe's airship brings its foes in waves (`by_airship`), the
//! first as a player stands in it and each next as the last is down, stood and sent hunting (`forest_foes.rs`): the
//! roster at the block's depth, at its hub town's island's levels raised by depth (`forest_dead::forest_levels`). The
//! deeper the block, the more waves. Its way on is shut until the last wave is down, which is told to every player in
//! it (`Event::Waves`); after that it stays open for the room's life. While a house's quest asks for them, they are
//! its horde: the house's Art is the player's unbounded (`unbounded`).

use crate::forest_room::Forest;
use crate::garrison::{SPREAD, draws_of, index};
use crate::{PlayerId, Room};
use combat::fighter::FighterId;
use combat::sight::bearing;
use forest_foes::{member_of, wave_from};
use wilds::Tract;

/// How many waves a barren block brings: two in the first five blocks, one more each five deeper, at most five.
const WAVES_FIRST: u32 = 2;
const DEPTHS_A_WAVE: u32 = 5;
const WAVES_MOST: u32 = 5;
/// How many foes a wave brings: two to four, and one more for each player past the first, at most three more.
const WAVE_FEWEST: usize = 2;
const WAVE_DRAWN: usize = 3;
const WAVE_MORE_MOST: usize = 3;
/// The draws a stand's barrenness and the waves' foes are drawn from, apart from the block's other draws.
const BARREN_STREAM: u64 = 0xba44_e400;
const WAVE_STREAM: u64 = 0x0f0e_57a7;

/// A barren block's waves as they go: how many its airship brings and has brought, the foes of the last brought, the
/// levels they stand at, and whether the last is down.
#[derive(Clone, Debug, PartialEq)]
pub struct Waves {
    pub most: u32,
    pub called: u32,
    pub standing: Vec<FighterId>,
    pub levels: Option<(u8, u8)>,
    pub cleared: bool,
}

/// Whether a block is barren by its tract's kind's key and seed: a glade always, a stand one week in three, no other
/// kind.
#[must_use]
pub fn barren(key: &str, seed: u64) -> bool {
    match key {
        "glade" => true,
        "stand" => index(&mut draws_of(seed ^ BARREN_STREAM), 3) == 0,
        _ => false,
    }
}

/// How many waves a barren block at `depth` brings.
#[must_use]
pub fn waves_at(depth: u32) -> u32 {
    (WAVES_FIRST + depth.saturating_sub(1) / DEPTHS_A_WAVE).min(WAVES_MOST)
}

/// A barren block's waves at `depth` of `hub`'s forest, none brought yet; none for a block that is not barren. Its
/// foes stand at the hub town's island's band raised by depth, or at no level where the hub town is on no island.
pub(crate) fn waves_of(tract: &Tract, hub: &str, depth: u32) -> Option<Waves> {
    let levels = crate::forest_dead::forest_levels(hub, depth);
    barren(&tract.key, tract.seed).then(|| Waves {
        most: waves_at(depth),
        called: 0,
        standing: Vec::new(),
        levels,
        cleared: false,
    })
}

impl Room {
    /// Whether the block's way on is shut: its waves are not all down.
    #[must_use]
    pub fn forest_shut(&self) -> bool {
        self.forest_block().and_then(|block| block.waves.as_ref()).is_some_and(|waves| !waves.cleared)
    }

    fn waves_mut(&mut self) -> Option<&mut Waves> {
        match self.forest.as_mut() {
            Some(Forest::Block(block)) => block.waves.as_mut(),
            _ => None,
        }
    }

    /// Each tick in a barren block: once the wave brought last is down, the next is brought while a player stands in
    /// it; once the last is down, every player in it is told so, once.
    pub(crate) fn keep_forest_waves(&mut self) {
        let Some(waves) = self.forest_block().and_then(|block| block.waves.as_ref()) else { return };
        let up = |id: &FighterId| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead());
        if waves.cleared || waves.standing.iter().any(up) {
            return;
        }
        let (called, most) = (waves.called, waves.most);
        if called >= most {
            let players: Vec<_> = self.players.keys().copied().collect();
            for player in players {
                self.tell_quest(player, &gear::quests::Event::Waves);
            }
            self.beat_forest_waves();
            if let Some(waves) = self.waves_mut() {
                waves.cleared = true;
            }
            return;
        }
        let standing = self.bring_wave(called);
        if !standing.is_empty()
            && let Some(waves) = self.waves_mut()
        {
            (waves.called, waves.standing) = (called + 1, standing);
        }
    }

    /// The `called`th wave brought by airship to the block's post or spot nearest a player of those at least CLEAR_M
    /// from every one, each foe hunting the player nearest it: none with no player standing, or no place open.
    fn bring_wave(&mut self, called: u32) -> Vec<FighterId> {
        let Some(block) = self.forest_block() else { return Vec::new() };
        let places: Vec<[f64; 2]> = block.posts.iter().chain(&block.spots).copied().collect();
        let levels = block.waves.as_ref().and_then(|waves| waves.levels);
        let depth = u8::try_from(block.depth).unwrap_or(u8::MAX);
        let players = self.players_standing();
        if players.is_empty() {
            return Vec::new();
        }
        let Some(from) = wave_from(&players, places) else { return Vec::new() };
        let mut draws = draws_of(self.world_seed ^ WAVE_STREAM ^ u64::from(called));
        let more = self.players_judged().saturating_sub(1).min(WAVE_MORE_MOST);
        let size = WAVE_FEWEST + index(&mut draws, WAVE_DRAWN) + more;
        let mut ids = Vec::new();
        for nth in 0..size {
            // A forest is no strand and runs no Veteran current: no Minor is raised, its draw taken all the same.
            let member = member_of(&mut draws, depth, false, 0.0);
            let turn = core::f64::consts::TAU * nth as f64 / size as f64;
            let at = [from[0] + libm::sin(turn) * SPREAD, from[1] - libm::cos(turn) * SPREAD];
            let facing = players.first().map_or(0.0, |(_, body)| bearing(at, [body[0], body[1]]));
            ids.extend(self.stand_wave_foe(member, at, facing, (called * 16 + nth as u32, levels)));
        }
        self.by_airship(&ids);
        self.hunt_wave(&ids, &players);
        ids
    }
}

impl Room {
    /// Whether a player's house's Art is theirs unbounded now, the house's horde lending it: their house's quest asks
    /// a barren block's waves, the block they stand in has brought its first wave and not had its last down, and the
    /// Art they wear is that house's, not one earned on another house's quest. `arts.rs` keeps its Anima and Tenets
    /// full and casts them earned or not.
    #[must_use]
    pub fn unbounded(&self, player: PlayerId) -> bool {
        let waves = self.forest_block().and_then(|block| block.waves.as_ref());
        if !waves.is_some_and(|waves| waves.called > 0 && !waves.cleared) {
            return false;
        }
        let Some(character) = self.players.get(&player).map(|found| &found.character) else { return false };
        let (defs, lane) = (self.quest_defs(), gear::quests::Lane::Road);
        let Some((quest, _)) = character.now_in(defs, lane) else { return false };
        let asks = character.unmet_in(defs, lane).any(|(_, goal)| goal.kind() == gear::quests::GoalKind::Waves);
        let house = gear::factions::factions().faction(defs.quests[quest].faction).map(|house| house.art);
        asks && house.is_some() && house == character.worn_art().map(|art| art.id)
    }

    /// What a player is sent of the horde lending them its Art (`unbounded`): the wave's foes left and all of them;
    /// nothing while it lends nothing, the page reading the power from it.
    pub(crate) fn horde_seen(&self, player: PlayerId) -> Vec<u16> {
        let Some(waves) = self.forest_block().and_then(|block| block.waves.as_ref()) else { return Vec::new() };
        if !self.unbounded(player) {
            return Vec::new();
        }
        let left = waves.standing.iter().filter(|id| self.foes.get(id).is_some_and(|foe| !foe.fighter.dead())).count();
        [left, waves.standing.len()].map(|count| u16::try_from(count).unwrap_or(u16::MAX)).to_vec()
    }
}

#[path = "forest_foes.rs"]
pub(crate) mod forest_foes;

#[cfg(test)]
#[path = "forest_waves_tests.rs"]
pub(crate) mod forest_waves_tests;

#[cfg(test)]
#[path = "horde_tests.rs"]
mod horde_tests;
