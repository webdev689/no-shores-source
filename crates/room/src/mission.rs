//! A story mission's run under a patrol zone, or a house's under Underbough (`gear::missions`): its way down laid by
//! the dungeon generator as one linear way (`Dungeon::forge_linear`), a fight in each block's deepest room on the way
//! and its boss in the end room. Nothing stands until a living player comes into a fight's room: then its foes stand,
//! as many as the living company calls for, and its boss with more health for each player past the first, as a Breach's
//! great foes have. A fight cleared is told to every player in the run (`Event::Cleared`) with every clear before it in
//! the way's order, and all again to a latecomer, so a story stays whole however the fights fall; a fight cleared never
//! stands again. Its places are quest places, so the next fight is marked; its cache is its portal home alone, paying
//! nothing.

use crate::breach::waves::{HEALTH_PER_PLAYER, WAVE_MOST};
use crate::checkpoints::{Checkpoint, Won};
use crate::garrison::Post;
use crate::{PlayerId, Room};
use ::foes::Rank;
use combat::sight::bearing;
use dungeon::{BLOCK_CELLS, CELL_M, Dungeon, STOREY_M};
use gear::missions::MissionDef;
use gear::quests::{Event, Place};
use std::collections::BTreeSet;

/// One of a mission's fights: its place, the foes it stands in turn (its boss's alone), where they stand, the floor
/// of its storey, its checkpoint before it is won, the post it stood at once it stood, the company its boss was last
/// matched to, and whether it is the boss's.
#[derive(Clone, Debug, PartialEq)]
struct Fight {
    place: Place,
    foes: Vec<(u8, Rank)>,
    spots: Vec<[f64; 3]>,
    floor: f64,
    checkpoint: Option<([f64; 3], f64, f64)>,
    post: Option<usize>,
    matched: usize,
    boss: bool,
    /// Its room's span on its storey: west, north, east and south (m).
    span: [f64; 4],
}

/// A mission's run as it goes: its file's own, its fights in the way's order (its boss's last), each cleared fight's
/// number in the way's order, and each player who has been in its company, by account.
#[derive(Clone, Debug, PartialEq)]
pub struct Mission {
    pub def: &'static MissionDef,
    fights: Vec<Fight>,
    pub cleared: Vec<usize>,
    roster: BTreeSet<String>,
}

impl Mission {
    /// Its fights' quest places in the way's order, its boss's last: each a fight room's middle and its reach.
    pub fn places(&self) -> impl Iterator<Item = &Place> {
        self.fights.iter().map(|fight| &fight.place)
    }

    /// Its cleared fights' place names, in the way's order.
    fn cleared_places(&self) -> Vec<String> {
        self.cleared.iter().map(|&nth| self.fights[nth].place.name.clone()).collect()
    }
}

/// The dungeon a mission lays: none for a style the generator has not.
#[must_use]
pub fn mission_laid(def: &MissionDef) -> Option<Dungeon> {
    let (style, last) = (dungeon::style_of(&def.style)?, dungeon::style_of(&def.last)?);
    Some(Dungeon::forge_linear(def.seed, style, last, &def.storeys))
}

/// The rooms a mission's fights stand in, its boss's last: each block's deepest room on the main way but the way
/// in's and an alcove, by storey and then walk, and the end room.
#[must_use]
pub fn fight_rooms(laid: &Dungeon) -> Vec<usize> {
    let on_way = |room: usize| laid.rooms[room].cells.iter().any(|cell| laid.main_way.contains(cell));
    let block_of = |room: usize| {
        let found = &laid.rooms[room];
        laid.squares.iter().position(|&square| square == (found.x / BLOCK_CELLS, found.y / BLOCK_CELLS))
    };
    let deepest = |block: usize| {
        let open = |room: usize| room != laid.way_in.room && !laid.alcoves.contains(&room);
        let rooms = (0..laid.rooms.len()).filter(|&room| open(room) && block_of(room) == Some(block));
        rooms.max_by_key(|&room| (on_way(room), laid.rooms[room].storey, laid.rooms[room].walk))
    };
    let fights = (0..laid.squares.len().saturating_sub(1)).filter_map(deepest);
    fights.chain(core::iter::once(laid.end())).collect()
}

impl Room {
    /// A story mission's run by its id, opened at Unix `minute`: its way laid, its fights' places set, nothing yet
    /// standing; none for a mission the file has not, or whose zone is in no island's region.
    #[must_use]
    pub fn mission_run(id: &str, minute: u64) -> Option<Self> {
        let def = gear::missions::mission(id)?;
        // A patrol zone's island, or a hub town's: Underbough is in a region and in no patrol.
        let continent = world::regions::of_node(&def.node)?.island.as_str();
        let laid = mission_laid(def)?;
        let mut room = Self::dungeon_ground(&def.run_node(), &laid, Vec::new(), &[], Some(crate::run::Run::default()))?;
        if let crate::Floor::Dungeon(ground) = &room.floor {
            room.finds = crate::finds::Finds::of_dungeon(&laid, ground, &[]);
            room.finds.breakables = crate::dungeon_ground::breakables::Breakables::of_dungeon(&laid, ground);
        }
        room.quests.node = Some(def.run_node());
        room.quests.levels = gear::world::island_levels(continent);
        room.set_island(continent);
        // Gated as its patrol zone's dungeons are, the prologue played first, not by its seas alone.
        room.place = Some(gear::gate::Place::PatrolDungeon);
        let walks = crate::encounter_plan::walks(&laid);
        let (arrival, _) = laid.arrival();
        let rooms = fight_rooms(&laid);
        // A fight for every place the file names, or none of the run: a block whose rooms are the way in's alone
        // stands no fight.
        if rooms.len() != def.places().count() {
            return None;
        }
        let boss = crate::quests::foes_of([(def.boss.foe.clone(), "Boss".to_owned())].iter());
        let mut fights = Vec::new();
        for (nth, &number) in rooms.iter().enumerate() {
            let found = &laid.rooms[number];
            let middle = [
                (found.x as f64 + found.width as f64 / 2.0) * CELL_M,
                (found.y as f64 + found.depth as f64 / 2.0) * CELL_M,
            ];
            let radius = libm::hypot(found.width as f64, found.depth as f64) * CELL_M / 2.0;
            let name = def.places().nth(nth)?.to_owned();
            let foes =
                def.fights.get(nth).map_or_else(|| boss.clone(), |fight| crate::quests::foes_of(fight.foes.iter()));
            let mut spots = room.placed(&laid, number, if def.fights.get(nth).is_some() { WAVE_MOST } else { 1 });
            let checkpoint = crate::checkpoints::doorway_of(&laid, &walks, number)
                .map(|(at, facing)| (at, facing, f64::from(found.walk)));
            // A boss in a dig is posted at its pit's kerb across it from the chamber's way in, in its cold light, so
            // the look across the pit finds him there.
            // Only where that lands on his own room's floor: else he keeps the spot nearest its middle.
            let in_room = |[x, y, _]: [f64; 3]| {
                let (west, north) = (found.x as f64 * CELL_M, found.y as f64 * CELL_M);
                (west..=west + found.width as f64 * CELL_M).contains(&x)
                    && (north..=north + found.depth as f64 * CELL_M).contains(&y)
            };
            if nth == def.fights.len()
                && let (Some(pit), Some((door, _, _))) = (laid.pit.as_ref(), checkpoint)
                && pit.room == number
                && let Some(goal) = beyond_the_pit(pit, door)
                && let Some(post) = room.nav.nearest_point(goal)
                && in_room(room.floor.standing_clear(post))
            {
                let stood = room.floor.standing_clear(post);
                spots = vec![[stood[0], stood[1], 0.0]];
            }
            // A boss faces the way in; a fight's foes face out from their room's middle.
            let facing = |spot: &[f64; 3]| {
                if nth == def.fights.len() {
                    bearing([spot[0], spot[1]], arrival)
                } else {
                    bearing(middle, [spot[0], spot[1]])
                }
            };
            spots.iter_mut().for_each(|spot| spot[2] = facing(spot));
            if spots.is_empty() {
                return None;
            }
            let (west, north) = (found.x as f64 * CELL_M, found.y as f64 * CELL_M);
            let span = [west, north, west + found.width as f64 * CELL_M, north + found.depth as f64 * CELL_M];
            fights.push(Fight {
                place: Place { name, at: middle, radius },
                foes,
                spots,
                floor: dungeon::storey_floor(found.storey),
                checkpoint,
                post: None,
                matched: 0,
                boss: nth == def.fights.len(),
                span,
            });
        }
        room.quests.places = fights.iter().map(|fight| fight.place.clone()).collect();
        // Its cache by the boss's post, its portal home opening as he falls, which pays nothing (`keep_cache`): shut to
        // every post until he stands at his.
        let boss_at = fights.last().and_then(|fight| fight.spots.first().map(|spot| [spot[0], spot[1], fight.floor]));
        room.cache = boss_at
            .and_then(|at| crate::dungeon_room::cache_by(&room.floor, &laid, at))
            .map(|cache| crate::dungeon_room::Cache { post: usize::MAX, ..cache });
        if let Some(run) = room.run.as_mut() {
            run.mission = Some(Mission { def, fights, cleared: Vec::new(), roster: BTreeSet::new() });
        }
        room.source = gear::Source::Dungeon;
        room.set_difficulty(gear::Difficulty::Normal);
        room.set_minute(minute);
        room.respawning.holds_ground = true;
        Some(room)
    }

    /// The mission this run is, if it is one.
    #[must_use]
    pub fn mission(&self) -> Option<&Mission> {
        self.run.as_ref()?.mission.as_ref()
    }

    /// Why a house's mission's run shuts to a character pledged to another house; none in any other room.
    pub(crate) fn house_shut(&self, character: &gear::Character) -> Option<gear::gate::Shut> {
        let key = self.mission()?.def.house.as_deref()?;
        let house = gear::factions::factions().factions.iter().find(|faction| faction.key == key)?;
        (house.id != character.allegiance.pledge).then_some(gear::gate::Shut::House(house.id))
    }

    /// Whether a garrison post is one of a mission's fights, which never stands again once it falls.
    pub(crate) fn mission_post(&self, post: usize) -> bool {
        self.mission().is_some_and(|mission| mission.fights.iter().any(|fight| fight.post == Some(post)))
    }

    /// Each tick of a mission's run: the company counted, its boss's health matched to it as it grows; each fight
    /// not yet stood stands as a living player comes into its room's span on its storey, while there is room for it;
    /// and each fight stood whose foes have all fallen is cleared and told to every player.
    pub(crate) fn keep_mission(&mut self) {
        let Some(mut mission) = self.run.as_mut().and_then(|run| run.mission.take()) else { return };
        for id in self.counted_players() {
            let key = self.players.get(&id).and_then(|found| found.owner.clone()).unwrap_or_else(|| format!("#{id}"));
            mission.roster.insert(key);
        }
        let company = mission.roster.len().max(1);
        let living: Vec<[f64; 3]> = self
            .players
            .values()
            .filter(|found| !found.fighter.dead())
            .map(|found| [found.fighter.body.x, found.fighter.body.y, found.fighter.body.z])
            .collect();
        for nth in 0..mission.fights.len() {
            let fight = &mission.fights[nth];
            let Some(post) = fight.post else {
                let [west, north, east, south] = fight.span;
                let inside = |at: &[f64; 3]| {
                    (west..=east).contains(&at[0])
                        && (north..=south).contains(&at[1])
                        && (at[2] - fight.floor).abs() < STOREY_M / 2.0
                };
                if living.iter().any(inside) {
                    mission.fights[nth].post = self.stand_fight(&mission.fights[nth], &living);
                }
                continue;
            };
            if mission.cleared.contains(&nth) {
                continue;
            }
            if self.garrison.get(post).is_some_and(|found| found.cleared_at.is_some()) {
                // Every clear again in the way's order, so a story waiting on a fight the company passed by catches up.
                mission.cleared.push(nth);
                mission.cleared.sort_unstable();
                let (node, places) = (mission.def.run_node(), mission.cleared_places());
                for player in self.players.keys().copied().collect::<Vec<PlayerId>>() {
                    self.tell_cleared(player, &node, &places);
                }
                if nth + 1 == mission.fights.len()
                    && let Some(run) = self.run.as_mut()
                {
                    run.won = true;
                }
                continue;
            }
            // A boss standing grows with the company, keeping its share of health.
            let boss = nth + 1 == mission.fights.len();
            if boss && company > fight.matched {
                let times = company_times(company) / company_times(fight.matched.max(1));
                // shortcut: a fallen quest wave's post leaves the garrison and shifts the numbers after it; no mission
                // stands one in its run, so post numbers hold. Give posts lasting ids if a story ever does.
                let standing = self.garrison.get(post).and_then(|found| found.standing.first());
                if let Some(foe) = standing.copied().and_then(|id| self.foes.get_mut(&id)) {
                    foe.grow(times);
                }
                mission.fights[nth].matched = company;
            }
        }
        if let Some(run) = self.run.as_mut() {
            run.mission = Some(mission);
        }
    }

    /// Stands a fight at its post: its foes in turn, its own count and one more for every two of the `living`, at
    /// most WAVE_MOST, or its boss alone, at the island's levels, holding its post; and lays its checkpoint. Its post's
    /// number, or none while the room's living foes leave no room for it. A boss wakes turned to the nearest of the
    /// `living` on his floor, the one who came onto it, so he faces them across his room.
    fn stand_fight(&mut self, fight: &Fight, living: &[[f64; 3]]) -> Option<usize> {
        let count = if fight.boss { 1 } else { (fight.foes.len() + living.len() / 2).min(WAVE_MOST) };
        if fight.foes.is_empty() || self.living_foes() + count > self.others_most() {
            return None;
        }
        let members = (0..count.min(fight.spots.len())).map(|nth| {
            let (number, rank) = fight.foes[nth % fight.foes.len()];
            let [x, y, posted] = fight.spots[nth];
            let on_floor = living.iter().filter(|at| (at[2] - fight.floor).abs() < STOREY_M / 2.0);
            let nearest = on_floor.min_by(|one, two| {
                let apart = |at: &&[f64; 3]| libm::hypot(at[0] - x, at[1] - y);
                apart(one).total_cmp(&apart(two))
            });
            let facing = match nearest {
                Some(at) if fight.boss => bearing([x, y], [at[0], at[1]]),
                _ => posted,
            };
            (number, rank, [x, y, fight.floor], facing)
        });
        let members: Vec<(u8, Rank, [f64; 3], f64)> = members.collect();
        let at = members.first().map_or([fight.place.at[0], fight.place.at[1], fight.floor], |member| member.2);
        let (seed, chance, levels) = (self.world_seed, self.shield_chance(), self.quests.levels);
        let girds = (0..members.len()).map(|nth| {
            let (level, shield) = crate::garrison::gird_of(seed, u32::try_from(nth).unwrap_or(0), levels, chance);
            (level, shield.filter(|_| !matches!(members[nth].1, Rank::Miniboss | Rank::Boss)))
        });
        let girds = girds.collect();
        let post = self.garrison.len();
        self.garrison.push(Post {
            at,
            members,
            girds,
            beat: None,
            standing: Vec::new(),
            cleared_at: None,
            leader: None,
            broken: false,
            defending: false,
            fallback: at,
            anchor: None,
            arrival: false,
        });
        self.stand_post(post);
        if fight.boss {
            self.cache = self.cache.map(|cache| crate::dungeon_room::Cache { post, ..cache });
        }
        if let Some((at, facing, along)) = fight.checkpoint {
            self.respawning.checkpoints.push(Checkpoint { at, facing, along, won: Won::Post(post) });
        }
        Some(post)
    }

    /// Tells a player arriving in a mission's run each fight cleared before they came, in the way's order.
    pub(crate) fn mission_arrived(&mut self, player: PlayerId) {
        let Some(mission) = self.mission() else { return };
        let (node, places) = (mission.def.run_node(), mission.cleared_places());
        // Past the mouth by being in: a companion may have felled its guards first, or this player joined by name.
        let (zone, mouth) = (mission.def.node.clone(), mission.def.mouth.clone());
        for _ in 0..MOUTH_TASKS_MOST {
            if !self.tell_quest(player, &Event::WentDown { node: &zone, place: &mouth }) {
                break;
            }
        }
        self.tell_cleared(player, &node, &places);
    }

    /// Tells a player each of a run's cleared `places` in turn: a clear their story has passed, or is not yet at, is
    /// nothing to it.
    fn tell_cleared(&mut self, player: PlayerId, node: &str, places: &[String]) {
        for place in places {
            self.tell_quest(player, &Event::Cleared { node, place });
        }
    }

    /// The foes standing at a mission's fight by its number in the way's order, for a test.
    #[cfg(test)]
    pub(crate) fn fight_standing(&self, nth: usize) -> Vec<combat::fighter::FighterId> {
        let post = self.mission().and_then(|mission| mission.fights.get(nth)?.post);
        post.and_then(|post| self.garrison.get(post)).map(|post| post.standing.clone()).unwrap_or_default()
    }
}

/// The most tasks in a row a story may wait at a mission's mouth (its way down, its guards), told one by one.
const MOUTH_TASKS_MOST: usize = 4;

/// A great foe's health times for a company of `players`, as a Breach's are.
fn company_times(players: usize) -> f64 {
    1.0 + HEALTH_PER_PLAYER * (players.max(1) - 1) as f64
}

/// How far out past a dig's kerb its boss is posted (m).
const BOSS_OFF_KERB_M: f64 = 1.0;

/// The point `BOSS_OFF_KERB_M` out past a pit's kerb on the far side of it from `door`, on the line from the door
/// through its middle, on its floor; none for a door at its middle.
fn beyond_the_pit(pit: &dungeon::Pit, door: [f64; 3]) -> Option<[f64; 3]> {
    let [west, north, east, south] = pit.span;
    let middle = [(west + east) / 2.0, (north + south) / 2.0];
    let (away_x, away_y) = (middle[0] - door[0], middle[1] - door[1]);
    let length = libm::hypot(away_x, away_y);
    if length < 1e-6 {
        return None;
    }
    let (along_x, along_y) = (away_x / length, away_y / length);
    // Out along that line to the kerb's edge, then past it.
    let to_x = if along_x.abs() > 1e-6 { (east - west) / 2.0 / along_x.abs() } else { f64::INFINITY };
    let to_y = if along_y.abs() > 1e-6 { (south - north) / 2.0 / along_y.abs() } else { f64::INFINITY };
    let reach = to_x.min(to_y) + BOSS_OFF_KERB_M;
    Some([middle[0] + along_x * reach, middle[1] + along_y * reach, pit.floor])
}

#[cfg(test)]
#[path = "mission_tests.rs"]
mod mission_tests;
