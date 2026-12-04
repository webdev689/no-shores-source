//! The Grey Tithe's foes as a hub town's forest stands them, and a passage zone too: who stands at a depth, from its
//! walkers, collectors and crossbowmen shallow, its Enforcers among them from depth 6 and its Majors alone past 10,
//! the Tithe-Taker and the Reeve leading deep, and a strand's deck crew; and a wave of them, stood at the place
//! nearest a player of those at least CLEAR_M from every one, each foe hunting the player nearest it.

use crate::garrison::index;
use crate::{PlayerId, Room};
use ::foes::Rank::{self, Major, Minor};
use ::foes::roster::{
    BOSUN, COLLECTOR, CROSSBOWMAN, DECKHAND, ENFORCER, HOOKMAN, MARKSMAN, PISTOLEER, REEVE, RUNNER, TITHE_MATE,
    TITHE_TAKER,
};
use combat::fighter::FighterId;
use combat::sight::apart;
use movement::{TUNING, Terrain};
use naval::random::Mulberry32;

/// The stream a wave's foes' levels and shields are drawn on, apart from the room's other draws.
pub(crate) const BAND_STREAM: u64 = 0x7061_7373;
/// The bands' foes by depth: shallow (1 to 5), middle (6 to 10), deep (11 to 15) and deepest (16 to 20).
const SHALLOW: [(u8, Rank); 6] = [
    (RUNNER, Minor),
    (RUNNER, Major),
    (COLLECTOR, Minor),
    (COLLECTOR, Major),
    (CROSSBOWMAN, Minor),
    (CROSSBOWMAN, Major),
];
const MIDDLE: [(u8, Rank); 6] = [
    (RUNNER, Minor),
    (RUNNER, Major),
    (COLLECTOR, Major),
    (CROSSBOWMAN, Minor),
    (CROSSBOWMAN, Major),
    (ENFORCER, Major),
];
const DEEP: [(u8, Rank); 5] =
    [(RUNNER, Major), (COLLECTOR, Major), (CROSSBOWMAN, Major), (ENFORCER, Major), (COLLECTOR, Major)];
/// A strand's, the Tithe's deck crew: Deckhands, Hookmen and Pistoleers, their Bosuns among them past depth 10.
const DECK: [(u8, Rank); 6] =
    [(DECKHAND, Minor), (DECKHAND, Major), (HOOKMAN, Minor), (HOOKMAN, Major), (PISTOLEER, Minor), (PISTOLEER, Major)];
const DECK_DEEP: [(u8, Rank); 4] = [(DECKHAND, Major), (HOOKMAN, Major), (PISTOLEER, Major), (BOSUN, Major)];
/// The Elites that lead a band, and make an Elite band: the Enforcer and the Marksman, the Tithe-Taker with them past
/// depth 10, the Reeve past 15; on a strand the Bosun and the Tithe-Mate.
const ELITES: [u8; 4] = [ENFORCER, MARKSMAN, TITHE_TAKER, REEVE];
const DECK_ELITES: [u8; 2] = [BOSUN, TITHE_MATE];
/// No held band stands, and no wave, nearer a player than this (m).
pub(crate) const CLEAR_M: f64 = 12.0;
/// How far from a wave's foe's place the mesh is looked for where none lies within 4 m of it (m): a wave's place, a
/// band's spread round a spot in a dungeon's nook the mesh leaves out, can lie 6 m past it.
const OFF_MESH_M: f64 = 8.0;
/// How far off a solid's edge a wave's foe is placed where the mesh's point lies on it (m): past a cell of a
/// dungeon's mesh.
const EDGE_OFF_M: f64 = 0.5;

/// Who stands at a depth: its bands' foes and its Elites.
pub(crate) struct Roster {
    pub members: &'static [(u8, Rank)],
    pub elites: &'static [u8],
}

/// The roster at a depth, on a strand or not.
pub(crate) fn roster(depth: u8, strand: bool) -> Roster {
    match (strand, depth) {
        (true, 0..=10) => Roster { members: &DECK, elites: &DECK_ELITES },
        (true, _) => Roster { members: &DECK_DEEP, elites: &DECK_ELITES },
        (false, 0..=5) => Roster { members: &SHALLOW, elites: &ELITES[..2] },
        (false, 6..=10) => Roster { members: &MIDDLE, elites: &ELITES[..2] },
        (false, 11..=15) => Roster { members: &DEEP, elites: &ELITES[..3] },
        (false, _) => Roster { members: &DEEP, elites: &ELITES },
    }
}

/// The roster at a depth off a strand, its members and its Elites, as the band reckons their pay (`gear::band`) and a
/// block of a hub town's forest stands its bands (`forest_dead.rs`).
pub(crate) fn roster_of(depth: u8) -> (&'static [(u8, Rank)], &'static [u8]) {
    let Roster { members, elites } = roster(depth, false);
    (members, elites)
}

/// One of the roster's foes at a depth, on a strand or not, a Minor drawn standing as a Major at `veteran`'s chance.
pub(crate) fn member_of(draws: &mut Mulberry32, depth: u8, strand: bool, veteran: f64) -> (u8, Rank) {
    let members = roster(depth, strand).members;
    let (number, rank) = members[index(draws, members.len())];
    let raised = rank == Minor && draws.draw() < veteran;
    (number, if raised { Major } else { rank })
}

impl Room {
    /// The players the room's foes count: those the room keeps, where it keeps anyone, so a joiner not yet let in, or
    /// turned away, adds none.
    pub(crate) fn players_judged(&self) -> usize {
        let keeps = self.players.values().any(|found| found.owner.is_some());
        self.players.values().filter(|found| !keeps || found.owner.is_some()).count()
    }

    /// A foe stood outside a band at `levels` (a wave's, a target's), on the mesh nearest `at`, posted where it stands:
    /// the `nth` such foe's level and shield drawn from the room's seed.
    pub(crate) fn stand_wave_foe(
        &mut self,
        (number, rank): (u8, Rank),
        at: [f64; 2],
        facing: f64,
        (nth, levels): (u32, Option<(u8, u8)>),
    ) -> Option<FighterId> {
        // Placed on the floor's level: a dungeon's rock and solids stand as tall as its walls, and a place inside one
        // read at its top finds no floor near and stands its foe up there, out of every player's reach.
        let ground = [at[0], at[1], self.floor.floor_at(at[0], at[1])];
        // In a nook the mesh leaves out it stands at the mesh's point nearest, further off; where no mesh is near,
        // none.
        let mesh = self.mesh_at(ground);
        let place = mesh.nearest_point(ground).or_else(|| mesh.nearest_point_within(ground, OFF_MESH_M))?;
        // The mesh is cut in cells, so its point can lie on a dungeon solid's very edge, where the ground reads the
        // solid's top: the mesh's point nearest one a little off it, round it, is taken instead.
        let on_floor = |point: &[f64; 3]| self.floor.height_at(point[0], point[1]) <= point[2] + TUNING.step;
        let mut off_edge = (0..8).filter_map(|turn| {
            let angle = core::f64::consts::TAU * f64::from(turn) / 8.0;
            let point = [place[0] + libm::sin(angle) * EDGE_OFF_M, place[1] - libm::cos(angle) * EDGE_OFF_M, place[2]];
            mesh.nearest_point(point)
        });
        let place = if on_floor(&place) { place } else { off_edge.find(on_floor).unwrap_or(place) };
        let place = self.floor.standing_clear(place);
        let id = self.stand_foe(::foes::foe_type(number)?, rank, place, facing, None);
        let (level, shield) =
            crate::garrison::gird_of(self.world_seed ^ BAND_STREAM ^ 2, nth, levels, self.shield_chance());
        self.gird(id, self.at_seas(level), shield);
        self.foes.get_mut(&id)?.brain.posted_at(place, facing);
        Some(id)
    }

    /// The players standing, each with where they stand.
    pub(crate) fn players_standing(&self) -> Vec<(PlayerId, [f64; 3])> {
        let living = self.players.iter().filter(|(_, player)| !player.fighter.dead());
        living
            .map(|(id, player)| (*id, [player.fighter.body.x, player.fighter.body.y, player.fighter.body.z]))
            .collect()
    }

    /// Sets each of a wave's foes `ids` hunting the player of `players` nearest it.
    pub(crate) fn hunt_wave(&mut self, ids: &[FighterId], players: &[(PlayerId, [f64; 3])]) {
        let clock = self.clock;
        for id in ids {
            let Some(foe) = self.foes.get(id) else { continue };
            let here = [foe.fighter.body.x, foe.fighter.body.y];
            let hunted = players.iter().min_by(|one, two| {
                apart(here, [one.1[0], one.1[1]]).total_cmp(&apart(here, [two.1[0], two.1[1]])).then(one.0.cmp(&two.0))
            });
            if let (Some((player, body)), Some(foe)) = (hunted.copied(), self.foes.get_mut(id)) {
                foe.brain.hunt(player, body, clock);
            }
        }
    }
}

/// Where a wave stands of `places`: the one nearest a player of those at least CLEAR_M from every one.
pub(crate) fn wave_from(players: &[(PlayerId, [f64; 3])], places: Vec<[f64; 2]>) -> Option<[f64; 2]> {
    let nearest =
        |at: [f64; 2]| players.iter().map(|(_, body)| apart([body[0], body[1]], at)).fold(f64::INFINITY, f64::min);
    let open = places.into_iter().filter(|at| nearest(*at) >= CLEAR_M);
    open.min_by(|one, two| nearest(*one).total_cmp(&nearest(*two)))
}
