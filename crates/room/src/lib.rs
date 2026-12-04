//! A shared space on the server: its players and foes, every one a fighter by the combat rules. Each player's inputs
//! are taken in order and step their fighter one input a tick, never faster than the room's own clock; foes think and
//! step each tick; blows are judged as their defenders saw them. A node's room stands its fighters on the node's window
//! of the land and judges each player against its section every tick. It has no network and no clock: whatever hosts
//! the room hands it inputs and ticks, and sends out what it sees.

mod arrivals;
mod arts;
pub mod asks;
mod atheric;
pub mod battle;
pub mod boarding_hands;
pub mod boss_ring;
mod bounties;
pub mod breach;
mod chain;
pub mod chart;
mod checkpoints;
pub mod clash;
mod clears;
mod coast;
mod companions;
mod course;
mod crafts;
pub mod crew;
pub mod deck;
mod deck_fight;
pub mod deck_goals;
mod drops;
mod dungeon_bake;
mod dungeon_gaps;
pub mod dungeon_ground;
mod dungeon_lines;
mod dungeon_room;
pub use dungeon_room::{climbed_blocks, fall_zones, unbroken_rooms};
pub mod encounter_plan;
pub mod encounters;
mod entrances;
mod find_holds;
mod finds;
pub mod fleet;
mod floor;
pub mod flotsam;
mod foes;
pub mod forest_dead;
mod forest_dungeon;
mod forest_room;
mod forest_waves;
pub mod friendlies;
mod garrison;
pub mod gather;
mod grants;
mod guild_book;
mod guild_room;
mod happening;
pub mod harbour;
pub mod horses;
pub mod hostiles;
pub mod island;
mod judged;
mod judging;
mod landing;
mod left;
mod lessons;
pub mod lore;
mod outpost;
mod outpost_boss;
mod passages;
pub mod patrol;
pub mod patrol_tasks;
mod perks;
mod plates;
mod players;
mod power;
pub mod public;
mod quests;
mod recharge;
mod respawns;
mod revive;
mod riding;
mod room_kind;
mod routes;
mod run;
pub mod sea;
pub mod sea_weather;
mod seeing;
pub use seeing::Seen;
pub mod ship_power;
pub mod sighting;
mod spells;
pub mod stats;
mod statuses;
mod stepping;
mod steps;
mod story;
mod test_room;
pub mod threat;
mod told;
pub mod winds;

pub use arrivals::{ArrivalSeen, Bringer, FoeArrival};
pub use arts::{Cast, Casting};
pub use asks::{Asked, Grant};
pub use companions::Companion;
pub use drops::{AMMO_REST_TICKS, DROP_TICKS, Drop, Dropped, POURED_REST_TICKS, VESTIGE_REST_TICKS};
pub use entrances::Entrance;
pub use find_holds::{CHEST_REACH, FIND_HEIGHT, OPEN_TICKS, SEARCH_REACH, SEARCH_TICKS};
pub use finds::{ChestPlace, Holder};
pub use floor::{Floor, standing_on};
pub use foes::{CLEAR_FOES, FOES_MOST, FoeSeen, NODE_FOES_MOST, PATROL_FOES_MOST, SHIELD_SHIFT};
pub use forest_dungeon::{BEFORE_DOOR_M, BlockDoor, door_of, door_placement, dungeon_tier, holds_dungeon};
pub use forest_room::{ForestAsk, ForestBlock, RIDE_REACH_M, WAY_REACH_M, forest_ground};
pub use forest_waves::{Waves, barren, waves_at};
pub use guild_book::{GuildSeen, Guilds};
pub use judging::{Event, EventKind, How};
pub use outpost::{Errand, Material, OutpostAsk, PENDING, What, guild_key};
pub use passages::{PassageAsk, PassageSeen, passage_ground};
pub use perks::trim_of;
pub use plates::Plate;
pub use players::{
    CATCH_UP, DRESS_LIMIT, GEAR_EVERY_TICKS, GRACE, Input, MOVE_LIMIT, PLAYERS_MOST, PlayerId, Refused, SLACK_TICKS,
    Shown, SpawnAsk, VIEW_LAG, WAITING_LIMIT,
};
pub use power::{allowed_arms, arms_allowed, loadout_arms};
pub use revive::{REVIVE_REACH_M, REVIVE_RISE_M, REVIVE_TICKS, Reviving};
pub use run::{Mission, REVIVES, RunOf, elite_laid, fight_rooms, mission_laid, throat_laid};
pub use spells::{Aimed, CRACK, ORB, OrbFlight, SpellSeen, loose_orb, orb_touches, raised_hand, steer_orb};
pub use steps::{StepSeen, way_between, way_length};

use combat::arms::BARE_HANDS;
use combat::fighter::{FighterId, player};
use combat::judge::swing_blow;
use combat::shots::Line;
use combat::strike::struck;
use combat::{Fighter, Happening, Shot, Verdict};
use foes::Foe;
use judging::{Check, Group, Pending, how_of_swing};
pub use land::sites::NodeKind;
#[cfg(test)]
use movement::standing;
use movement::{Block, Body};
use players::Player;
pub use reach::{Section, Standing};
use std::collections::{BTreeMap, BTreeSet, VecDeque};

/// One shared space: its floor and course, where players stand, its section if it is a node's, its clock in ticks, its
/// players and foes in the order of their numbers, shots in flight, the blows waiting on their defenders' views, and
/// what happened since it was last asked.
#[derive(Debug)]
pub struct Room {
    /// The course, with the grid the movement rules find a body's near blocks by.
    pub(crate) blocks: movement::Blocks,
    pub(crate) floor: Floor,
    spawn_points: Vec<(f64, f64)>,
    /// Where a body stands at each of a patrol area's landing zones, fast travelled to (`asks.rs`); and its patrol
    /// beacons, a patrol task taken at each (`patrol_tasks.rs`).
    landings: Vec<[f64; 2]>,
    beacons: Vec<[f64; 2]>,
    section: Option<Section>,
    /// Whether players' asks for foes are taken: a course's room takes them, a node's only once told to.
    takes_foe_asks: bool,
    /// Whether players' Arts work here: everywhere but the prologue's wreck, where the player has none yet.
    arts: bool,
    /// Whether it plays the prologue's wreck (`story.rs`).
    story: bool,
    /// Whether it is a developer's test room (`test_room.rs`); a home's or a cabin's (`room_kind.rs`).
    pub(crate) test: bool,
    pub(crate) dwelling: bool,
    pub(crate) clock: u64,
    next_fighter: FighterId,
    /// How many players have joined: the next stands at the spawn this many turns on.
    joins: usize,
    pub(crate) players: BTreeMap<PlayerId, Player>,
    /// Each player's guild, as its host told it (`guild_book.rs`).
    pub(crate) guilds: guild_book::Guilds,
    pub(crate) foes: BTreeMap<FighterId, Foe>,
    /// The foes a page stood itself, whose phases call no one (`course.rs`).
    pub(crate) quiet: BTreeSet<FighterId>,
    /// Each with what its player loosed it with; a foe's with nothing.
    pub(crate) shots: Vec<(Shot, Option<power::Loosed>)>,
    pub(crate) pending: Vec<Pending>,
    pub(crate) groups: BTreeMap<u32, Group>,
    pub(crate) next_group: u32,
    pub(crate) events: Vec<judging::Event>,
    /// The fighter an Atheric's leap or burst being judged came from, which its events tell (`atheric.rs`).
    pub(crate) chain_from: Option<FighterId>,
    /// What the shot being judged was loosed with, whose perks it takes (`perk_on`); none outside a shot's judging.
    pub(crate) shot_loosed: Option<power::Loosed>,
    /// The verdicts (striker, defender) and telegraphed blows ended (foe, found no one, dodged perfectly) since the
    /// foes' brains were last told: one a player's leaving ends between ticks is told at the next.
    pub(crate) verdicts: Vec<(FighterId, FighterId, Verdict)>,
    pub(crate) ended_telegraphs: Vec<(FighterId, bool, bool)>,
    /// What the players asked of the foes, in turn, each with the level asked for.
    pub(crate) spawns: Vec<(PlayerId, SpawnAsk, u8)>,
    /// Swings begun this tick, for the foes' brains to see.
    pub(crate) swings: Vec<(FighterId, combat::fighter::Attack)>,
    /// Shots loosed this tick, by whom.
    pub(crate) loosed: Vec<FighterId>,
    /// The foes a swing settling now strikes: a burst it sets off passes them by, so one blow strikes a foe once.
    pub(crate) sweep: Vec<FighterId>,
    /// The balls that stopped since the last snapshot, each as its last segment and the point it left its gun.
    pub(crate) lines: Vec<Line>,
    /// What the foes share, how hot their fight runs, the routes they walk, the most it holds, and a node's garrison;
    /// the seed the players' loot is drawn from, and apart from it the seed the foes' chances and the camps are, since
    /// a player sees where a foe stands and what it does.
    pub(crate) board: ::foes::Board,
    pub(crate) director: ::foes::Director,
    pub(crate) nav: navmesh::NavMesh,
    /// Each foe's way over the navmesh, kept from one tick to the next.
    pub(crate) ways: BTreeMap<FighterId, navmesh::Way>,
    pub(crate) seed: u64,
    pub(crate) foes_most: usize,
    pub(crate) garrison: Vec<garrison::Post>,
    /// A mission's or a dungeon's garrison as one encounter, giving ground as it falls.
    pub(crate) encounter: Option<garrison::Encounter>,
    pub(crate) world_seed: u64,
    /// How many rolls the room has made for players, so no two share one, even in one tick.
    pub(crate) rolls: u64,
    /// Every fighter after each of the last ticks, to judge a player's blows as the player saw them.
    past: VecDeque<(u64, Vec<(FighterId, Fighter)>)>,
    /// A social space's counters, each serving its asks within reach (none for a room that is not one); the Test
    /// Ground's stall, which serves them all within reach; its nodes; and the Vestiges lying for its players.
    pub counters: Option<Vec<asks::Counter>>,
    pub(crate) stall: Option<[f64; 2]>,
    pub(crate) gather: gather::Nodes,
    /// A patrol's foes' sites, each with whether its group has stood there yet (`stands.rs`).
    pub(crate) foe_sites: Vec<garrison::Site>,
    /// Since when no player has come near each half-fallen patrol group, by its first foe as it stood (`stands.rs`).
    pub(crate) unvisited: BTreeMap<FighterId, u64>,
    pub(crate) drops: Vec<Drop>,
    pub(crate) spells: spells::Spells,
    /// The difficulty its voyage set out at; whether it is a patrol, whose gathered nodes return (`patrol.rs`); and
    /// the nodes each account's character gathered here, each with its minute (in a patrol, until it returns), kept
    /// past a player's leaving.
    pub(crate) difficulty: gear::Difficulty,
    pub(crate) patrol: bool,
    pub(crate) gathered: std::collections::BTreeMap<String, Vec<(u8, u64)>>,
    /// Its chests and searchable containers (`finds.rs`).
    pub(crate) finds: finds::Finds,
    /// A patrol's dungeons' entrances, or an Elite Dungeon's node's one (`entrances.rs`).
    pub(crate) entrances: Vec<entrances::Entrance>,
    /// The mouths of story missions not yet live, laid as a patrol starts but held back, each with its door's place,
    /// until the room is made a test room (`test_room.rs`).
    pub(crate) unshipped: Vec<(entrances::Entrance, gear::quests::Place)>,
    /// The task of the file's story a test room's test character begins at, by its number (`test_room.rs`).
    pub(crate) test_story: Option<usize>,
    /// What the gates know it as (`gear::gate`): none for a course, which no gate shuts.
    pub(crate) place: Option<gear::gate::Place>,
    /// A dungeon's run (`run.rs`): what its clear pays, its modifiers and its revives; none in any other room.
    pub(crate) run: Option<run::Run>,
    /// The players who struck (a blow, a shot or a cast) and have not since stood out of a patrol zone's landing or
    /// stood again: the landing's leave is not theirs (`landing.rs`).
    pub(crate) landing_struck: BTreeSet<FighterId>,
    /// The island it stands on, by its continent's id, for the feats it counts (`bounties.rs`); none at sea.
    pub(crate) island: Option<&'static str>,
    /// The content its drops come from, which their looks follow: a dungeon's, an Elite or Abyss Dungeon's or a sea
    /// dungeon's, else the world's (`gear::Source`).
    pub(crate) source: gear::Source,
    pub(crate) ashore: companions::Ashore,
    /// A boarded deck's goals: its crew, colours and captain (`deck_goals.rs`); none in any other room.
    pub(crate) goals: Option<deck_goals::Goals>,
    pub(crate) isle: Option<island::Isle>,
    /// A mission's, a dungeon's or a world boss's garrison's clear (`clears.rs`).
    pub(crate) clearing: Option<clears::Clearing>,
    /// The way a body faces as it stands at a spawn, and a dungeon's cache by its Reeve's post (`dungeon_room.rs`).
    pub(crate) facing: f64,
    pub(crate) cache: Option<dungeon_room::Cache>,
    /// A dungeon's ways out: its exit door's middle and its return portal's, at their feet; none in any other room.
    pub(crate) ways_out: Option<([f64; 3], [f64; 3])>,
    /// The minute it is, counted from the epoch (`set_minute`), whose day's wares and week's Shape it shows.
    pub minute: u64,
    pub shape_spots: Vec<[f64; 2]>,
    /// A zone's public events (`public/`); the foes the room moves itself, whose brains it leaves be; and the names
    /// some foes stand under in place of their type's.
    pub(crate) public: Option<public::Public>,
    pub(crate) inert: BTreeSet<FighterId>,
    pub(crate) names: BTreeMap<FighterId, &'static str>,
    /// The way each foe the room moves itself walks, kept from tick to tick.
    pub(crate) inert_ways: BTreeMap<FighterId, navmesh::Way>,
    /// Its node and places, and the groups the houses' roads stood here (`quests.rs`).
    pub(crate) quests: quests::QuestGround,
    /// An Elite Dungeon's seals and Court (`encounters.rs`); none in any other room.
    pub(crate) encounters: Option<Box<encounters::Encounters>>,
    /// A guild's outpost's errands, plot and War Horn's foe (`outpost.rs`); none in any other room.
    pub(crate) outpost: Option<Box<outpost::Outpost>>,
    /// A Breach's run (`breach/`), or a Breach's gate in its zone (`breach/gate.rs`); none in any other room.
    pub(crate) breach: Option<Box<breach::Breach>>,
    pub(crate) breach_gate: Option<Box<breach::gate::Gate>>,
    /// Its fallen being revived, and where they respawn (`revive.rs`).
    pub(crate) respawning: revive::Respawning,
    /// What brings foes now, the Tithe's airships and the Lattice's crowns, and the foes arriving (`arrivals.rs`).
    pub(crate) arrivals: arrivals::Arrivals,
    /// A passage zone's deal and its dive's word, or a patrol zone's mouths into its passages (`passages.rs`).
    pub(crate) passage: Option<passages::Passage>,
    /// A block of a hub town's forest, or its hub town's ride's end into it (`forest_room.rs`).
    pub(crate) forest: Option<forest_room::Forest>,
    /// A ringed world boss's post, where its ring rises round its fight (`boss_ring.rs`).
    pub(crate) ring: Option<boss_ring::Ring>,
}

impl Room {
    /// An empty room on its floor and navmesh (`garrison.rs` bakes it), its blocks, its spawns and its section.
    pub(crate) fn on(
        floor: Floor,
        blocks: Vec<Block>,
        spawn_points: Vec<(f64, f64)>,
        section: Option<Section>,
        nav: navmesh::NavMesh,
    ) -> Self {
        Room {
            blocks: blocks.into(),
            floor,
            spawn_points,
            landings: Vec::new(),
            beacons: Vec::new(),
            takes_foe_asks: section.is_none(),
            arts: true,
            story: false,
            test: false,
            dwelling: false,
            section,
            clock: 0,
            next_fighter: 1,
            joins: 0,
            players: BTreeMap::new(),
            foes: BTreeMap::new(),
            quiet: BTreeSet::new(),
            shots: Vec::new(),
            pending: Vec::new(),
            groups: BTreeMap::new(),
            next_group: 1,
            events: Vec::new(),
            chain_from: None,
            shot_loosed: None,
            verdicts: Vec::new(),
            ended_telegraphs: Vec::new(),
            spawns: Vec::new(),
            swings: Vec::new(),
            loosed: Vec::new(),
            sweep: Vec::new(),
            lines: Vec::new(),
            board: ::foes::Board::default(),
            director: ::foes::Director::default(),
            nav,
            ways: BTreeMap::new(),
            seed: SEED,
            foes_most: FOES_MOST,
            garrison: Vec::new(),
            encounter: None,
            world_seed: SEED,
            rolls: 0,
            past: VecDeque::new(),
            counters: None,
            stall: None,
            gather: gather::Nodes::default(),
            foe_sites: Vec::new(),
            unvisited: BTreeMap::new(),
            drops: Vec::new(),
            spells: spells::Spells::default(),
            difficulty: gear::Difficulty::Normal,
            patrol: false,
            gathered: std::collections::BTreeMap::new(),
            finds: finds::Finds::default(),
            entrances: Vec::new(),
            unshipped: Vec::new(),
            test_story: None,
            place: None,
            source: gear::Source::World,
            run: None,
            landing_struck: BTreeSet::new(),
            island: None,
            ashore: companions::Ashore::default(),
            goals: None,
            isle: None,
            clearing: None,
            facing: core::f64::consts::PI,
            cache: None,
            ways_out: None,
            minute: 0,
            shape_spots: Vec::new(),
            public: None,
            inert: BTreeSet::new(),
            inert_ways: BTreeMap::new(),
            names: BTreeMap::new(),
            quests: quests::QuestGround::default(),
            guilds: guild_book::Guilds::default(),
            encounters: None,
            outpost: None,
            breach: None,
            breach_gate: None,
            respawning: revive::Respawning::default(),
            arrivals: arrivals::Arrivals::default(),
            passage: None,
            forest: None,
            ring: None,
        }
    }

    pub(crate) fn next_id(&mut self) -> FighterId {
        let id = self.next_fighter;
        self.next_fighter += 1;
        id
    }

    /// A body standing at a spawn: on the ground in a node's room or a dwelling (under any storey over it), on the top
    /// of the block under it on a course.
    fn stand(&self, (x, y): (f64, f64)) -> Body {
        let body = if let Some(breach) = self.breach.as_ref() {
            // Over the dark, from the top of the space it is in: the floor at 0 lies far below every space.
            let ceiling = breach.plan.ceiling_at(x, y).unwrap_or_else(|| self.stage_at(breach).0[2] + 1.0);
            let z = movement::blocks::ground_at(&self.blocks, &self.floor, x, y, ceiling);
            Body { z, ..movement::standing(x, y) }
        } else if self.section.is_some() || self.dwelling {
            standing_on(&self.floor, &self.blocks, x, y)
        } else {
            self.on_top(x, y)
        };
        Body { facing: self.facing, ..body }
    }

    /// A new player, standing at the next spawn in turn with nothing drawn; none when the room is full.
    pub fn join(&mut self) -> Option<PlayerId> {
        if self.players.len() >= PLAYERS_MOST {
            return None;
        }
        let body = self.next_spawn();
        Some(self.join_standing(body))
    }

    /// A body standing at the next spawn in turn, as each join is stood.
    pub(crate) fn next_spawn(&mut self) -> Body {
        let turn = self.joins % self.spawn_points.len().max(1);
        self.joins += 1;
        self.stand(self.spawn_points.get(turn).copied().unwrap_or((0.0, 0.0)))
    }

    /// A new player standing as `body` stands, with nothing drawn; in the prologue's wreck room, armed for the story.
    pub(crate) fn join_standing(&mut self, body: Body) -> PlayerId {
        let id = self.next_id();
        let mut joined = Player::new(player(body, BARE_HANDS), self.clock, self.joining_character());
        if self.story {
            story::wake_for_story(&mut joined);
        }
        self.players.insert(id, joined);
        self.arrived(id);
        // Trimmed at once: the test character by its gear, its perks and its weapon, and anyone by the room's heals.
        self.retrim(id);
        id
    }

    /// The player leaves: blows waiting on them are dropped, each telegraphed one counted as judged so it still ends.
    pub fn leave(&mut self, player: PlayerId) {
        self.open_chests_of(player);
        self.steps_left(player);
        self.part(player);
        self.drops.retain(|drop| drop.player != player);
        let (gone, kept): (Vec<Pending>, Vec<Pending>) =
            std::mem::take(&mut self.pending).into_iter().partition(|pending| pending.defender == player);
        self.pending = kept;
        for pending in &gone {
            self.group_judged(pending, None);
        }
    }

    /// The player's input, which must follow their last. Its intent and look wait for the room's next tick; a new
    /// dress is taken at once.
    pub fn input(&mut self, player: PlayerId, mut input: Input) -> Result<(), Refused> {
        let found = self.players.get_mut(&player).ok_or(Refused::NoSuchPlayer)?;
        let expected = found.received.wrapping_add(1);
        if input.sequence != expected {
            return Err(Refused::OutOfOrder { expected, got: input.sequence });
        }
        if !input.fits() {
            return Err(Refused::BadLook);
        }
        if found.waiting.len() >= WAITING_LIMIT {
            // Let go of the oldest as though taken: the order holds, and the player is never further behind than this.
            found.waiting.pop_front();
            found.acknowledged = found.acknowledged.wrapping_add(1);
        }
        let first = found.received == 0;
        found.received = input.sequence;
        found.plate.menu = input.menu;
        found.shown_tick = found.shown_tick.max(input.seen.min(self.clock));
        if found.held {
            // Taken in order, as standing still, asking and casting nothing; its dress kept, sent only when it changes.
            let Input { sequence, seen, shown, arms, dress, .. } = input;
            input = Input { sequence, seen, shown, arms, dress, ..Input::default() };
        }
        // A dress waits its turn; one back to the dress shown clears whatever waited, so the last sent is the one
        // shown. One that does not read is refused, and the last that did is kept.
        if let Some(dress) = input.dress.take().filter(|dress| gear::cosmetics::read_dress(dress).is_some()) {
            found.dress_next = (dress != found.dress_sent).then_some(dress);
        }
        // A player never begins a telegraphed blow.
        input.intent.combat.telegraph = None;
        found.waiting.push_back(input);
        // A first input here: one the passages stood on an arrival has seen it now (`landing.rs`).
        self.arrival_seen(player, first);
        Ok(())
    }

    /// One tick of the room's clock: each player's waiting inputs step their fighter in order, as many as the clock
    /// allows; the foes think and step; shots fly; blows waiting on a player's view are judged; the dead stand again
    /// or are gone; and every fighter is kept for judging later blows as players saw them.
    pub fn tick(&mut self) {
        self.clock += 1;
        self.breach_blocks();
        self.step_players();
        self.keep_spots();
        self.spawn_asked();
        self.keep_arrivals();
        self.keep_patrol();
        self.keep_gathering();
        self.keep_horses();
        self.keep_finds();
        self.keep_opening();
        self.keep_deck_goals();
        self.keep_companions();
        self.step_foes();
        self.keep_on_course();
        self.fly_shots();
        self.step_arts();
        self.judge_waiting();
        self.heal_linked();
        self.regrow_shields();
        self.tell_brains();
        self.fall_with_callers();
        self.raise_the_dead();
        let checkpoint = self.checkpoint();
        self.keep_garrison();
        self.keep_boss_ring();
        self.keep_outpost();
        self.keep_encounters();
        self.keep_breach();
        self.keep_breach_gate();
        self.keep_checkpoints(checkpoint);
        self.keep_public();
        self.keep_cache();
        self.keep_passage();
        self.keep_forest_waves();
        self.keep_quests();
        self.keep_lessons();
        self.give_guilds();
        self.keep_steps();
        self.pick_up_drops();
        self.past.push_back((self.clock, self.fighters()));
        while self.past.len() > usize::try_from(VIEW_LAG).unwrap_or(24) + 1 {
            self.past.pop_front();
        }
    }
}

/// The seed every course's room draws its chances from, and every node's mixes with its id: one room plays the same
/// fight for the same inputs.
const SEED: u64 = 0x4f56_4552_4c4f_4f4b;
#[cfg(test)]
mod balance_tests;
#[cfg(test)]
mod band_measure_tests;
#[cfg(test)]
mod climb_tests;
#[cfg(test)]
mod commons_tests;
#[cfg(test)]
mod course_tests;
#[cfg(test)]
mod deal_measure_tests;
#[cfg(test)]
mod faction_tests;
#[cfg(test)]
mod fair_tests;
#[cfg(test)]
mod fight_tests;
#[cfg(test)]
mod foe_tests;
#[cfg(test)]
mod gate_tests;
#[cfg(test)]
mod gear_tests;
#[cfg(test)]
mod horses_tests;
#[cfg(test)]
mod loadout_tests;
#[cfg(test)]
mod measure_tests;
#[cfg(test)]
mod node_tests;
#[cfg(test)]
mod pace_tests;
#[cfg(test)]
mod perks_tests;
#[cfg(test)]
mod recharge_tests;
#[cfg(test)]
mod ring_tests;
#[cfg(test)]
mod room_tests;
#[cfg(test)]
mod spread_tests;
