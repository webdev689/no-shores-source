//! Widow's Walk, the hidden mission at Grey Point Light in the Saltgrass Downs. By the room's own night a lamp nobody
//! lit burns in the light's gallery and the door at its foot stands open. A player of `LEAST_LEVEL` or more on the
//! gallery begins the Long Wait with the company round the light: Tithe signal-men come along the shore, each to a
//! warning-fire point `FIRE_OUT_M` out, and kindle it unless downed first. `FIRES_LOSE` fires lit lose the night, the
//! lamp gone until the next. Every signal-man downed, the Tithe Reeve lands on the gallery; downed, the crossbow lies
//! against the rail for each of the company who has not had it, given as the framework's one call gives it
//! (`gear::Character::finish_quest`).

use crate::public::PublicMark;
use crate::sighting::daylight_at;
use crate::{Dropped, Floor, PlayerId, Room};
use ::foes::Rank;
use ::foes::roster::{REEVE, RUNNER};
use combat::fighter::FighterId;
use combat::sight::{apart, bearing};
use core::f64::consts::TAU;
use movement::blocks::ground_at;

/// Where the mission is: the node, and the place its layout names.
pub const NODE: &str = "saltgrass-downs";
pub const LIGHT: &str = "Grey Point Light";
/// The quest the framework records finished, and the crossbow it gives.
pub const QUEST: &str = "widows_walk";
/// The least level a player begins it at, and the most of a company that take part.
pub const LEAST_LEVEL: u8 = 22;
pub const COMPANY_MOST: usize = 4;
/// The gallery as a body stands on it: how far from the tower's middle at most, as far in as the rail (the layout's
/// `RAIL_OUT_M` less its half thickness); where its floor is read, clear of the lantern room; and where the crossbow
/// lies, against the rail on its east side. Metres.
pub const GALLERY_REACH_M: f64 = 3.85;
const FLOOR_READ_M: f64 = 3.0;
pub const RAIL_AT_M: f64 = 3.4;
/// The door at the light's foot (the layout's `light_door` and `DOOR_LEAF_*`): its middle from the tower's, and its
/// leaf shut, this far east of it (the stair's first flight runs east), across this much of the opening and this tall
/// from the arch's foot; the page draws the leaf where the room keeps its box. Metres.
pub const DOOR_AT_M: [f64; 2] = [-4.3, -5.0];
pub const DOOR_LEAF_OUT_M: f64 = 0.2;
pub const DOOR_LEAF_ACROSS_M: f64 = 1.76;
pub const DOOR_LEAF_HIGH_M: f64 = 2.465;
/// How far under the gallery's floor a body's feet still count as on it, metres.
const ON_FLOOR_M: f64 = 0.3;
/// The warning-fire points: how many, how far from the light, tried round it at `FIRE_TRIES` bearings for dry ground.
pub const FIRES: usize = 6;
pub const FIRE_OUT_M: f64 = 32.0;
const FIRE_TRIES: usize = 12;
/// A signal-man comes in this far along the shore from his fire, at this pace (metres a second), and kindles it in
/// this long once he stands at it: about 15 s from first sight to a lit fire.
pub const COME_ALONG_M: f64 = 18.0;
pub const SIGNAL_PACE: f64 = 2.4;
pub const KINDLE_TICKS: u64 = 8 * 60;
/// Lit fires that lose the night.
pub const FIRES_LOSE: usize = 3;
/// How many signal-men come for one player, and how many more for each other of the company.
pub const SIGNAL_MEN_ALONE: u32 = 8;
pub const SIGNAL_MEN_MORE: u32 = 3;
/// The first comes this long after the Long Wait begins; then one each `SIGNAL_EVERY_TICKS` for one player, the
/// gap shortened for a company (`gap`).
pub const FIRST_SIGNAL_TICKS: u64 = 5 * 60;
pub const SIGNAL_EVERY_TICKS: u64 = 14 * 60;
/// The Reeve's airship sets out this long after the last signal-man is downed.
pub const REEVE_AFTER_TICKS: u64 = 6 * 60;
/// The square of navmesh baked round the light for the Reeve, its stair and gallery among it, metres.
const LIGHT_SQUARE_M: f64 = 8.0;
/// How far from his post on the gallery the Reeve is held, metres.
const REEVE_LEASH_M: f64 = 12.0;

/// The marks the page draws of it, with the public events' (`public::seen`): the lamp, its state the mission's phase,
/// its number the signal-men still to come or standing, its health the share of `FIRES_LOSE` lit; and each fire, its
/// state cold or lit.
pub const LAMP: u8 = 9;
pub const WARNING_FIRE: u8 = 10;
pub const COLD: u8 = 1;
pub const LIT: u8 = 2;

/// How the light stands: dark (by day, or the night spent), its lamp burning, the Long Wait, the Reeve come, or the
/// night won or lost, shown until day.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    #[default]
    Dark = 0,
    Burning = 1,
    Waiting = 2,
    Reeve = 3,
    Won = 4,
    Lost = 5,
}

/// A signal-man: his foe, the fire he makes for, and the tick he has it kindled by once he stands at it.
#[derive(Clone, Copy, Debug)]
struct Man {
    foe: FighterId,
    fire: usize,
    kindled: Option<u64>,
}

/// The mission as the room keeps it: the light's middle and its gallery's floor, found once; its phase and whether
/// the night is spent; the company; each fire's place and whether it is lit; the signal-men stood and those still to
/// come, and the tick the next comes; the Reeve, and the tick he comes; and the level its foes stand at.
#[derive(Debug, Default)]
pub(crate) struct Walk {
    started_ms: Option<f64>,
    light: Option<([f64; 2], f64)>,
    /// The door's leaf as the node's boxes hold it shut, and whether it stands among the room's blocks now.
    door: Option<(movement::Block, bool)>,
    pub(crate) phase: Phase,
    spent: bool,
    pub(crate) company: Vec<String>,
    pub(crate) fires: Vec<([f64; 3], bool)>,
    men: Vec<Man>,
    to_come: u32,
    next: u64,
    pub(crate) reeve: Option<FighterId>,
    reeve_due: Option<u64>,
    level: u8,
    baked: bool,
}

impl Walk {
    /// The signal-men still to come or standing with their fire cold.
    fn coming(&self, room: &Room) -> u32 {
        let standing =
            self.men.iter().filter(|man| man.kindled.is_none_or(|tick| tick > room.clock) && alive(room, man.foe));
        self.to_come + standing.count() as u32
    }

    fn lit(&self) -> usize {
        self.fires.iter().filter(|(_, lit)| *lit).count()
    }
}

fn alive(room: &Room, foe: FighterId) -> bool {
    room.foes.get(&foe).is_some_and(|found| !found.fighter.dead())
}

/// The gap between signal-men for a company of `company`: the whole for one, shorter for more.
fn gap(company: usize) -> u64 {
    SIGNAL_EVERY_TICKS * 2 / (company as u64 + 1)
}

impl Room {
    /// Each tick, in the Saltgrass Downs' room: the lamp lit or put out by the night, the Long Wait begun from the
    /// gallery, and played.
    pub(crate) fn keep_widows_walk(&mut self) {
        if self.quests.node.as_deref() != Some(NODE) {
            return;
        }
        if self.quests.walk.light.is_none() {
            let light = self.light_of();
            self.quests.walk.door = light.and_then(|(middle, _)| self.door_of(middle)).map(|block| (block, true));
            self.quests.walk.light = light;
        }
        let night = self.quests.walk.light.is_some_and(|(middle, _)| self.night_at(middle[1]));
        let mut walk = core::mem::take(&mut self.quests.walk);
        if let Some((middle, floor)) = walk.light {
            self.keep_walk(&mut walk, (middle, floor), night);
        }
        self.keep_door(&mut walk);
        self.quests.walk = walk;
    }

    /// Each body standing where the leaf shuts goes out of the doorway to the nearer side of it, on what stands
    /// there, so none is left inside it or stuck: a Breach's seal shuts on no one, a door at dawn may.
    fn out_of_the_doorway(&mut self, leaf: movement::Block) {
        let reach = movement::TUNING.radius + 0.05;
        let middle = (leaf.min_x + leaf.max_x) / 2.0;
        for found in self.players.values_mut() {
            let body = &mut found.fighter.body;
            let across = body.y > leaf.min_y - reach && body.y < leaf.max_y + reach;
            let high = body.z < leaf.top && body.z + movement::TUNING.height > leaf.bottom;
            if !across || !high || body.x <= leaf.min_x - reach || body.x >= leaf.max_x + reach {
                continue;
            }
            body.x = if body.x < middle { leaf.min_x - reach } else { leaf.max_x + reach };
            body.z = ground_at(&self.blocks, &self.floor, body.x, body.y, body.z + movement::TUNING.step);
        }
    }

    /// The door's leaf among the node's boxes: the box across the opening at its place.
    fn door_of(&self, middle: [f64; 2]) -> Option<movement::Block> {
        let at = [middle[0] + DOOR_AT_M[0] + DOOR_LEAF_OUT_M, middle[1] + DOOR_AT_M[1]];
        self.blocks.iter().copied().find(|block| {
            let centre = [(block.min_x + block.max_x) / 2.0, (block.min_y + block.max_y) / 2.0];
            apart(centre, at) < 0.1 && (block.max_y - block.min_y - DOOR_LEAF_ACROSS_M).abs() < 0.1
        })
    }

    /// The door shut by day and open by night, as a Breach's seal is: its leaf's box taken out of the room's blocks
    /// and stood among them again at the end, as the page's prediction does (`widowsWalk.ts` `DoorKeeper`).
    fn keep_door(&mut self, walk: &mut Walk) {
        let Some((leaf, shut)) = walk.door else { return };
        let want = walk.phase == Phase::Dark;
        if want == shut {
            return;
        }
        if want {
            self.out_of_the_doorway(leaf);
            self.stand_block(leaf);
        } else {
            self.take_block(leaf);
        }
        walk.door = Some((leaf, want));
    }

    /// The light's middle, by its place, and its gallery's floor: the top of what stands there over the ground.
    fn light_of(&self) -> Option<([f64; 2], f64)> {
        let place = self.quests.places.iter().find(|place| place.name == LIGHT)?;
        let middle = place.at;
        let (x, y) = (middle[0] + FLOOR_READ_M, middle[1]);
        let floor = ground_at(&self.blocks, &self.floor, x, y, f64::from(u16::MAX));
        (floor > movement::Terrain::height_at(&self.floor, x, y) + 1.0).then_some((middle, floor))
    }

    /// Keeps the wall's time at the room's first tick, milliseconds since 1970, as its host gives it.
    pub fn set_world_start_ms(&mut self, unix_ms: f64) {
        self.quests.walk.started_ms = Some(unix_ms);
    }

    /// Whether it is night at `y`, as the page's sky draws it there: the world time its welcome's epoch and this
    /// tick say (roomConnection.ts), else, before its host gives it, the minute's.
    pub(crate) fn night_at(&self, y: f64) -> bool {
        let unix_s = match self.quests.walk.started_ms {
            Some(started) => started / 1000.0 + self.clock as f64 * movement::TICK_SECONDS,
            None if self.minute > 0 => self.minute as f64 * 60.0,
            None => return false,
        };
        naval::night::is_night(daylight_at(y, unix_s))
    }

    fn keep_walk(&mut self, walk: &mut Walk, (middle, floor): ([f64; 2], f64), night: bool) {
        match walk.phase {
            Phase::Dark | Phase::Won | Phase::Lost if !night => {
                walk.phase = Phase::Dark;
                walk.spent = false;
            }
            Phase::Dark if !walk.spent => walk.phase = Phase::Burning,
            Phase::Burning if !night => walk.phase = Phase::Dark,
            Phase::Burning => self.begin_walk(walk, middle, floor),
            // Dawn ends a night still fought: the lamp burns by night alone.
            Phase::Waiting | Phase::Reeve if !night => self.lose_walk(walk),
            Phase::Waiting | Phase::Reeve => self.play_walk(walk, middle, floor),
            _ => {}
        }
    }

    /// Who a player is to the company: their account, so one who drops and comes back is still of it; a player of no
    /// account (a room played alone), their number.
    fn company_member(&self, player: PlayerId) -> Option<String> {
        let found = self.players.get(&player)?;
        Some(found.owner.clone().unwrap_or_else(|| format!("player {player}")))
    }

    /// The company's players in the room now.
    fn of_company(&self, walk: &Walk) -> Vec<PlayerId> {
        let ids = self.players.keys().copied();
        ids.filter(|id| self.company_member(*id).is_some_and(|member| walk.company.contains(&member))).collect()
    }

    /// Whether a player stands on the gallery.
    fn on_gallery(&self, player: PlayerId, middle: [f64; 2], floor: f64) -> bool {
        self.players.get(&player).is_some_and(|found| {
            let body = found.fighter.body;
            found.living() && apart([body.x, body.y], middle) <= GALLERY_REACH_M && body.z >= floor - ON_FLOOR_M
        })
    }

    /// The Long Wait begins once a player of the level stands on the gallery: the company is everyone living round
    /// the light, nearest first, up to `COMPANY_MOST`.
    fn begin_walk(&mut self, walk: &mut Walk, middle: [f64; 2], floor: f64) {
        let climbed = self
            .players
            .iter()
            .any(|(id, found)| found.character.level() >= LEAST_LEVEL && self.on_gallery(*id, middle, floor));
        if !climbed {
            return;
        }
        let reach = self.quests.places.iter().find(|place| place.name == LIGHT).map_or(30.0, |place| place.radius);
        let mut round: Vec<(f64, PlayerId)> = self
            .players
            .iter()
            .filter(|(_, found)| found.living())
            .map(|(id, found)| (apart([found.fighter.body.x, found.fighter.body.y], middle), *id))
            .filter(|(far, _)| *far <= reach)
            .collect();
        round.sort_by(|one, two| one.0.total_cmp(&two.0).then(one.1.cmp(&two.1)));
        let taken: Vec<PlayerId> = round.into_iter().take(COMPANY_MOST).map(|(_, id)| id).collect();
        walk.company = taken.iter().filter_map(|id| self.company_member(*id)).collect();
        let company = walk.company.len();
        walk.level = taken
            .iter()
            .filter_map(|id| self.players.get(id).map(|found| found.character.level()))
            .fold(LEAST_LEVEL, u8::max);
        walk.fires = self.fire_points(middle);
        walk.men.clear();
        walk.to_come = SIGNAL_MEN_ALONE + SIGNAL_MEN_MORE * (company as u32).saturating_sub(1);
        walk.next = self.clock + FIRST_SIGNAL_TICKS;
        (walk.reeve, walk.reeve_due) = (None, None);
        if !walk.baked {
            walk.baked = true;
            let square = self.light_square(middle);
            self.nav.join(vec![square]);
        }
        walk.phase = Phase::Waiting;
    }

    /// The navmesh round the light, its stair and gallery among it, as a public event's ground's is baked.
    pub(crate) fn light_square(&self, middle: [f64; 2]) -> navmesh::NavMesh {
        crate::public::square(&self.floor, &self.blocks, (middle, LIGHT_SQUARE_M), &[])
    }

    /// The warning-fire points round the light, on dry ground, spread round it as far as the land lets them.
    fn fire_points(&self, middle: [f64; 2]) -> Vec<([f64; 3], bool)> {
        let tried: Vec<[f64; 2]> = (0..FIRE_TRIES)
            .map(|nth| {
                let angle = TAU * nth as f64 / FIRE_TRIES as f64;
                [middle[0] + libm::sin(angle) * FIRE_OUT_M, middle[1] - libm::cos(angle) * FIRE_OUT_M]
            })
            .collect();
        let dry: Vec<[f64; 2]> = tried.iter().copied().filter(|at| self.dry(*at)).collect();
        let kept = if dry.len() >= FIRES_LOSE { dry } else { tried };
        let every = kept.len().div_ceil(FIRES).max(1);
        kept.iter().step_by(every).take(FIRES).map(|&at| (self.on_ground(at), false)).collect()
    }

    fn dry(&self, [x, y]: [f64; 2]) -> bool {
        match &self.floor {
            Floor::Land(ground, _) => matches!(ground.water_at(x, y), land::ground::WaterAt::Dry),
            _ => true,
        }
    }

    /// One tick of the Long Wait or the Reeve's fight.
    fn play_walk(&mut self, walk: &mut Walk, middle: [f64; 2], floor: f64) {
        if self.of_company(walk).is_empty() {
            self.lose_walk(walk);
            return;
        }
        if walk.phase == Phase::Waiting {
            self.send_men(walk, middle);
            self.walk_men(walk);
            if walk.lit() >= FIRES_LOSE {
                self.lose_walk(walk);
                return;
            }
            let downed =
                walk.men.iter().all(|man| !alive(self, man.foe) || man.kindled.is_some_and(|tick| tick <= self.clock));
            if walk.to_come == 0 && downed {
                walk.phase = Phase::Reeve;
                walk.reeve_due = Some(self.clock + REEVE_AFTER_TICKS);
            }
            return;
        }
        if walk.reeve_due.is_some_and(|tick| self.clock >= tick) {
            walk.reeve_due = None;
            self.land_reeve(walk, middle, floor);
        }
        if walk.reeve.is_some_and(|reeve| self.foes.get(&reeve).is_some_and(|found| found.fighter.dead())) {
            self.win_walk(walk, middle, floor);
        }
    }

    /// The next signal-man comes in along the shore toward a cold fire no other makes for, when his time comes and
    /// the room has room for him.
    fn send_men(&mut self, walk: &mut Walk, middle: [f64; 2]) {
        if walk.to_come == 0 || self.clock < walk.next || self.living_foes() >= self.foes_most {
            return;
        }
        let made_for = |fire: usize| walk.men.iter().any(|man| man.fire == fire && alive(self, man.foe));
        let cold = (0..walk.fires.len()).filter(|fire| !walk.fires[*fire].1);
        let Some(fire) = cold.clone().find(|fire| !made_for(*fire)).or_else(|| cold.clone().next()) else { return };
        let at = walk.fires[fire].0;
        let out = bearing(middle, [at[0], at[1]]);
        // Along the shore one way or the other, whichever is dry, by turns.
        let side = if walk.men.len().is_multiple_of(2) { 1.0 } else { -1.0 };
        let start = |side: f64| {
            let along = out + side * core::f64::consts::FRAC_PI_2;
            [at[0] + libm::sin(along) * COME_ALONG_M, at[1] - libm::cos(along) * COME_ALONG_M]
        };
        let from = if self.dry(start(side)) { start(side) } else { start(-side) };
        let Some(kind) = ::foes::foe_type(RUNNER) else { return };
        let facing = bearing(from, [at[0], at[1]]);
        let foe = self.stand_foe(kind, Rank::Minor, self.on_ground(from), facing, None);
        self.gird(foe, walk.level, None);
        self.inert.insert(foe);
        walk.men.push(Man { foe, fire, kindled: None });
        walk.to_come -= 1;
        walk.next = self.clock + gap(walk.company.len());
    }

    /// Each signal-man walks to his fire and kindles it; one downed is the room's no more to move.
    fn walk_men(&mut self, walk: &mut Walk) {
        for man in &mut walk.men {
            if !alive(self, man.foe) {
                self.inert.remove(&man.foe);
                continue;
            }
            match man.kindled {
                Some(tick) if self.clock >= tick => {
                    // The night is lost at the last fire it takes: two kindled on one tick never light one past it.
                    let lit = walk.fires.iter().filter(|(_, lit)| *lit).count();
                    if lit < FIRES_LOSE {
                        walk.fires[man.fire].1 = true;
                    }
                }
                Some(_) => {}
                None => {
                    if self.walk_inert(man.foe, walk.fires[man.fire].0, SIGNAL_PACE) {
                        man.kindled = Some(self.clock + KINDLE_TICKS);
                    }
                }
            }
        }
    }

    /// The Reeve lands on the gallery by airship, on its west side, and fights the company there; with no Reeve in the
    /// roster the night is lost rather than waited on for ever.
    fn land_reeve(&mut self, walk: &mut Walk, middle: [f64; 2], floor: f64) {
        let Some(kind) = ::foes::foe_type(REEVE) else {
            self.lose_walk(walk);
            return;
        };
        let at = [middle[0] - RAIL_AT_M + 0.6, middle[1], floor];
        let facing = bearing([at[0], at[1]], middle);
        let reeve = self.stand_foe(kind, Rank::Miniboss, at, facing, None);
        self.gird(reeve, walk.level, None);
        self.toughen(reeve, walk.company.len());
        let hunted = self.nearest_player(middle);
        let clock = self.clock;
        if let Some(found) = self.foes.get_mut(&reeve) {
            found.brain.posted_at(at, facing);
            found.brain.leashed(REEVE_LEASH_M);
            if let Some((player, there)) = hunted {
                found.brain.hunt(player, there, clock);
            }
        }
        self.by_airship(&[reeve]);
        walk.reeve = Some(reeve);
    }

    /// The night lost: every signal-man still standing and the Reeve gone, the lamp out until the next night. A win
    /// clears the light so too before it lays the crossbow.
    fn lose_walk(&mut self, walk: &mut Walk) {
        for foe in walk.men.iter().map(|man| man.foe).chain(walk.reeve) {
            if alive(self, foe) {
                self.gone(foe);
            }
        }
        walk.men.clear();
        (walk.phase, walk.spent, walk.to_come, walk.reeve, walk.reeve_due) = (Phase::Lost, true, 0, None, None);
    }

    /// The night won: the lamp goes out, and the crossbow lies against the rail for each of the company in the room
    /// of the level who has not had it.
    fn win_walk(&mut self, walk: &mut Walk, middle: [f64; 2], floor: f64) {
        self.lose_walk(walk);
        walk.phase = Phase::Won;
        let Some(named) = gear::catalogue::catalogue().named(QUEST) else { return };
        let rail = [middle[0] + RAIL_AT_M, middle[1], floor];
        for player in self.of_company(walk) {
            let Some(found) = self.players.get(&player) else { continue };
            let character = &found.character;
            if character.level() < LEAST_LEVEL || character.atheric_bounties.finished.contains(QUEST) {
                continue;
            }
            let item = gear::vestige::named_item(0, named, named.kind.slot());
            self.lay_drop(player, Dropped::Item(item, walk.level), rail);
        }
    }

    /// The marks the page draws of it, once the light is found: the lamp, dark (its door shut) or burning, whose
    /// phase it shows; and, once the Long Wait has begun, each fire.
    pub(crate) fn walk_marks(&self, marks: &mut Vec<PublicMark>) {
        let walk = &self.quests.walk;
        let Some((middle, floor)) = walk.light else { return };
        let health = walk.lit() as f32 / FIRES_LOSE as f32;
        let at = [middle[0], middle[1], floor + 1.2];
        marks.push(PublicMark { kind: LAMP, id: walk.coming(self), at, health, state: walk.phase as u8 });
        if matches!(walk.phase, Phase::Dark | Phase::Burning) {
            return;
        }
        for (nth, (at, lit)) in walk.fires.iter().enumerate() {
            marks.push(PublicMark {
                kind: WARNING_FIRE,
                id: nth as u32,
                at: *at,
                health: 1.0,
                state: if *lit { LIT } else { COLD },
            });
        }
    }
}

#[cfg(test)]
#[path = "widows_walk_tests.rs"]
mod widows_walk_tests;
