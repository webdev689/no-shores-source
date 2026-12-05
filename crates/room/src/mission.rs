//! A mission's run, the story's or a house's, begun at Underbough's Pathway Gate (`gear::missions`): its way down laid
//! as one linear way (`Dungeon::forge_linear`), a fight in each block's deepest room on the way and its boss in the end
//! room. Nothing stands until a living player comes into a fight's room: then its foes stand, as many as the living
//! company calls for, its boss with more health for each player past the first. A fight is fought in stages, each
//! later one coming up the way as the one before falls. A fight cleared, its last stage fallen, is told to every
//! player in the run with every clear before it, and all again to a latecomer and to a player whose story moves on, so
//! a story stays whole; it never stands again. Its places are quest places; its cache is its portal home alone.

use crate::breach::waves::{HEALTH_PER_PLAYER, WAVE_MOST};
use crate::checkpoints::{Checkpoint, Won};
use crate::garrison::Post;
use crate::{PlayerId, Room};
use ::foes::Rank;
use combat::fighter::FighterId;
use combat::sight::bearing;
use dungeon::{BLOCK_CELLS, CELL_M, Dungeon, STOREY_M};
use gear::missions::MissionDef;
use gear::quests::{Event, Place};
use movement::Near;
use std::collections::{BTreeMap, BTreeSet};

/// One of a mission's fights: its place, the foes it stands in turn (its boss's alone), where they stand, the floor
/// of its storey, its checkpoint before it is won, the post its stage standing now stood at, the company its boss was
/// last matched to, and whether it is the boss's.
#[derive(Clone, Debug, PartialEq)]
struct Fight {
    place: Place,
    foes: Vec<(u8, Rank)>,
    /// Its later stages' foes, in turn, each standing as the one before it falls.
    waves: Vec<Vec<(u8, Rank)>>,
    /// How many of its stages have stood, its first among them.
    stood: usize,
    /// Every post its stages have stood at, its first stage's first: none of them stands again.
    posts: Vec<usize>,
    /// Where its later stages stand: down the way on from its room, deeper in, one foe a cell.
    way_on: Vec<[f64; 3]>,
    spots: Vec<[f64; 3]>,
    floor: f64,
    checkpoint: Option<([f64; 3], f64, f64)>,
    post: Option<usize>,
    matched: usize,
    boss: bool,
    /// Its room's span on its storey: west, north, east and south (m); on land, its place's square.
    span: [f64; 4],
    /// Whether it is fought on land (`MissionDef::land`): there a body in its span at any height is at it, and it
    /// stands only once every fight before it is cleared and the story is at it (`story_reached`).
    land: bool,
}

/// A mission's run as it goes: its file's own, its fights in the way's order (its boss's last), each cleared fight's
/// number in the way's order, and each player who has been in its company, by account.
#[derive(Clone, Debug, PartialEq)]
pub struct Mission {
    pub def: &'static MissionDef,
    fights: Vec<Fight>,
    pub cleared: Vec<usize>,
    roster: BTreeSet<String>,
    /// Each player's quest and task in each lane as the run last told them its clears (`tell_moved_stories`).
    stories: BTreeMap<PlayerId, [Option<(usize, usize)>; 2]>,
    /// Where its boss makes for once beaten, if he gets away (`BossDef::escapes`): the ship's side at its quay, on the
    /// mesh of that number; none under ground, or with no ship.
    berth: Option<(usize, [f64; 3])>,
    /// Its boss beaten and getting away: his number, and the tick he is gone by once he runs.
    beaten: Option<(FighterId, Option<u64>)>,
}

impl Mission {
    /// A run's mission as it opens: nothing cleared, no one in its company yet, and its boss not beaten.
    fn new(def: &'static MissionDef, fights: Vec<Fight>) -> Self {
        let (cleared, roster, stories) = (Vec::new(), BTreeSet::new(), BTreeMap::new());
        Self { def, fights, cleared, roster, stories, berth: None, beaten: None }
    }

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
    /// standing; one out in the forest laid on its block (`forest_mission_run`); none for a mission the file has not,
    /// or whose zone is in no island's region.
    #[must_use]
    pub fn mission_run(id: &str, minute: u64) -> Option<Self> {
        let def = gear::missions::mission(id)?;
        if def.forest.is_some() {
            return Self::forest_mission_run(id, minute);
        }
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
            let waves = def.fights.get(nth).map_or_else(Vec::new, |fight| {
                fight.waves.iter().map(|wave| crate::quests::foes_of(wave.foes.iter())).collect()
            });
            let way_on = way_on(&laid, number).into_iter().map(|cell| room.standing_in_cell(&laid, cell)).collect();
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
                waves,
                stood: 0,
                posts: Vec::new(),
                way_on,
                spots,
                floor: dungeon::storey_floor(found.storey),
                checkpoint,
                post: None,
                matched: 0,
                boss: nth == def.fights.len(),
                span,
                land: false,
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
            run.mission = Some(Mission::new(def, fights));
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

    /// Whether a garrison post is one of a mission's fights' stages, which never stands again once it falls.
    pub(crate) fn mission_post(&self, post: usize) -> bool {
        self.mission().is_some_and(|mission| mission.fights.iter().any(|fight| fight.posts.contains(&post)))
    }

    /// Each tick of a mission's run: the company counted, its boss's health matched to it as it grows; each fight
    /// not yet stood stands as a living player comes into its room's span on its storey, while there is room for it;
    /// each stage fallen brings the fight's next, while there is room for it; and each fight whose last stage has
    /// fallen is cleared and told to every player.
    pub(crate) fn keep_mission(&mut self) {
        let Some(mut mission) = self.run.as_mut().and_then(|run| run.mission.take()) else { return };
        self.add_to_roster(&mut mission.roster);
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
                // On land the way is held to one order, and to the story's where a player here walks it: nothing else
                // walls a fight off from those before it, nor from a step of the story before it (the porter followed).
                let uncleared = |before: usize| !mission.cleared.contains(&before);
                if fight.land && ((0..nth).any(uncleared) || !self.story_reached(&mission, nth)) {
                    continue;
                }
                let [west, north, east, south] = fight.span;
                let inside = |at: &[f64; 3]| {
                    (west..=east).contains(&at[0])
                        && (north..=south).contains(&at[1])
                        && (fight.land || (at[2] - fight.floor).abs() < STOREY_M / 2.0)
                };
                if living.iter().any(inside) {
                    let stood = self.stand_fight(&mission.fights[nth], &living);
                    let fight = &mut mission.fights[nth];
                    fight.post = stood;
                    fight.posts.extend(stood);
                    fight.stood = fight.posts.len();
                }
                continue;
            };
            if mission.cleared.contains(&nth) {
                continue;
            }
            let fallen = self.garrison.get(post).is_some_and(|found| found.cleared_at.is_some());
            if fallen && fight.stood <= fight.waves.len() {
                if let Some(next) = self.stand_stage(&mission.fights[nth], &living) {
                    let fight = &mut mission.fights[nth];
                    (fight.post, fight.stood) = (Some(next), fight.stood + 1);
                    fight.posts.push(next);
                }
                continue;
            }
            if fallen {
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
                // A fallen wave's post stays in a mission's run (`keep_garrison`), so every post keeps its number.
                let standing = self.garrison.get(post).and_then(|found| found.standing.first());
                if let Some(foe) = standing.copied().and_then(|id| self.foes.get_mut(&id)) {
                    foe.grow(times);
                }
                mission.fights[nth].matched = company;
            }
        }
        self.tell_moved_stories(&mut mission);
        self.keep_beaten(&mut mission);
        if let Some(run) = self.run.as_mut() {
            run.mission = Some(mission);
        }
    }

    /// Stands a fight at its post: its foes in turn, its own count and one more for every two of the `living`, at
    /// most WAVE_MOST, or its boss alone, at the island's levels, holding its post; and lays its checkpoint. Its post's
    /// number, or none while the room's living foes leave no room for it. A boss wakes turned to the nearest of the
    /// `living` on his floor, the one who came onto it, so he faces them across his room.
    fn stand_fight(&mut self, fight: &Fight, living: &[[f64; 3]]) -> Option<usize> {
        let count = if fight.boss { 1 } else { stage_count(&fight.foes, living) };
        if fight.foes.is_empty() || self.living_foes() + count > self.others_most() {
            return None;
        }
        let members = (0..count.min(fight.spots.len())).map(|nth| {
            let (number, rank) = fight.foes[nth % fight.foes.len()];
            let [x, y, posted] = fight.spots[nth];
            let on_floor = living.iter().filter(|at| fight.land || (at[2] - fight.floor).abs() < STOREY_M / 2.0);
            let nearest = on_floor.min_by(|one, two| {
                let apart = |at: &&[f64; 3]| libm::hypot(at[0] - x, at[1] - y);
                apart(one).total_cmp(&apart(two))
            });
            let facing = match nearest {
                Some(at) if fight.boss => bearing([x, y], [at[0], at[1]]),
                _ => posted,
            };
            let z = if fight.land { crate::standing_on(&self.floor, self.blocks.all(), x, y).z } else { fight.floor };
            (number, rank, [x, y, z], facing)
        });
        let members: Vec<(u8, Rank, [f64; 3], f64)> = members.collect();
        let post = self.post_of(members, [fight.place.at[0], fight.place.at[1], fight.floor]);
        if fight.boss {
            self.cache = self.cache.map(|cache| crate::dungeon_room::Cache { post, ..cache });
        }
        if let Some((at, facing, along)) = fight.checkpoint {
            self.respawning.checkpoints.push(Checkpoint { at, facing, along, won: Won::Post(post) });
        }
        Some(post)
    }

    /// Stands a fight's next stage up the way on from its room, deeper in (in its room where the way has no cell on):
    /// its foes in turn, as many as `stage_count` makes them, coming in on the hunt for the nearest living player, and
    /// moves the fight's checkpoint on to it, so its ground is won only as its last stage falls. Its post's number, or
    /// none while the room's living foes leave no room for it.
    fn stand_stage(&mut self, fight: &Fight, living: &[[f64; 3]]) -> Option<usize> {
        let foes = fight.waves.get(fight.stood.checked_sub(1)?)?;
        let count = stage_count(foes, living);
        let spots = if fight.way_on.is_empty() { &fight.spots } else { &fight.way_on };
        if foes.is_empty() || spots.is_empty() || self.living_foes() + count > self.others_most() {
            return None;
        }
        let members = (0..count).map(|nth| {
            let (number, rank) = foes[nth % foes.len()];
            // More foes than cells: the rest stand on the way's cells again, a body's width aside.
            let [x, y, z] = spots[nth % spots.len()];
            let aside = (nth / spots.len()) as f64 * crate::garrison::SPREAD / 2.0;
            let near = self.mesh_at([x, y, z]).nearest_point([x + aside, y, z]);
            let spot = self.floor.standing_clear(near.unwrap_or([x, y, z]));
            (number, rank, spot, bearing([spot[0], spot[1]], fight.place.at))
        });
        let members: Vec<(u8, Rank, [f64; 3], f64)> = members.collect();
        let first = members.first().map(|member| member.2)?;
        let post = self.post_of(members, first);
        let standing = self.garrison[post].standing.clone();
        let stage = u32::try_from(fight.stood).unwrap_or(u32::MAX);
        for &id in &standing {
            self.up_the_way(id, stage);
        }
        self.hunt_nearest(&standing);
        let was = fight.post.map(crate::checkpoints::Won::Post);
        for checkpoint in self.respawning.checkpoints.iter_mut().filter(|checkpoint| Some(checkpoint.won) == was) {
            checkpoint.won = crate::checkpoints::Won::Post(post);
        }
        Some(post)
    }

    /// Lays a post of a fight's `members` at `at`, holding its ground, each at the island's levels with its shield
    /// drawn (none for a great foe), and stands it: its number.
    fn post_of(&mut self, members: Vec<(u8, Rank, [f64; 3], f64)>, at: [f64; 3]) -> usize {
        let at = members.first().map_or(at, |member| member.2);
        let (seed, chance, levels) = (self.world_seed, self.shield_chance(), self.quests.levels);
        let first = self.garrison.len();
        let girds = (0..members.len()).map(|nth| {
            // Each stage draws on from the foes stood before it, so no two stages stand the same levels and shields.
            let drawn = u32::try_from(first * WAVE_MOST + nth).unwrap_or(0);
            let (level, shield) = crate::garrison::gird_of(seed, drawn, levels, chance);
            (level, shield.filter(|_| !matches!(members[nth].1, Rank::Miniboss | Rank::Boss)))
        });
        let girds = girds.collect();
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
        self.stand_post(first);
        first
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

    /// Tells each player whose quests have moved on since the run last told them its clears every clear again, once a
    /// move, as on arriving: one who walks a step of their story after the company cleared the fights past it (the
    /// porter followed late) catches up on them.
    fn tell_moved_stories(&mut self, mission: &mut Mission) {
        let (node, places) = (mission.def.run_node(), mission.cleared_places());
        let defs = self.quest_defs();
        let now = |room: &Self, player: PlayerId| {
            let found = room.players.get(&player);
            gear::quests::LANES.map(|lane| found.and_then(|found| found.character.now_in(defs, lane)))
        };
        mission.stories.retain(|player, _| self.players.contains_key(player));
        for player in self.players.keys().copied().collect::<Vec<PlayerId>>() {
            if mission.stories.get(&player) != Some(&now(self, player)) {
                self.tell_cleared(player, &node, &places);
                mission.stories.insert(player, now(self, player));
            }
        }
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

/// How many foes a fight's stage of `foes` stands for the `living` company: its own count and one more for every two
/// living players, WAVE_MOST at most.
fn stage_count(foes: &[(u8, Rank)], living: &[[f64; 3]]) -> usize {
    (foes.len() + living.len() / 2).min(WAVE_MOST)
}

/// The cells of the main way just past a fight's `room`, deeper in, nearest first, as many as a stage stands at most:
/// where its later stages stand, out of its room's sight.
fn way_on(laid: &Dungeon, room: usize) -> Vec<usize> {
    let inside = |cell: &usize| laid.rooms[room].cells.contains(cell);
    let Some(last) = laid.main_way.iter().rposition(inside) else { return Vec::new() };
    laid.main_way[last + 1..].iter().copied().take(WAVE_MOST).collect()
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

#[path = "land_mission.rs"]
mod land_mission;
