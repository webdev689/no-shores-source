//! Wildlife's packs: the giant rats, bats, spiders and scorpions. A pack is of one kind, drawn evenly from the four,
//! its count drawn evenly from the kind's: rats and bats all Minor, a pack of spiders or scorpions led by a Major. A
//! patrol lays its dens along its ways, and three of them hold a pack at a time, each a foes' site that stands its pack
//! as a territory does when a player comes near, walking the way. A pack whose last animal fell moves on, once
//! STAND_AGAIN has passed, to a den no player is near, so a killed pack is replaced where none sees it. In a dungeon a
//! band room holds a pack in place of its Tithe band one time in four; in a derelict's hold, of its rats or spiders.

use super::{EVENT_CLEAR, SITE_NEAR, Site};
use crate::Room;
use crate::garrison::{Group, STAND_AGAIN, draws_of, index};
use ::foes::Rank::{Major, Minor};
use ::foes::roster::{GIANT_BAT, GIANT_RAT, GIANT_SCORPION, GIANT_SPIDER};
use combat::sight::apart;
use naval::random::Mulberry32;

/// Each kind of pack: its type, the fewest and the most of it, and whether its first comes Major.
pub(crate) const PACKS: [Kind; 4] =
    [(GIANT_RAT, 3, 4, false), (GIANT_BAT, 2, 3, false), (GIANT_SPIDER, 2, 3, true), (GIANT_SCORPION, 1, 2, true)];

/// A patrol's dens lie this far apart along a way, metres; clear of every place's reach, every Tithe site and every
/// landing by these; at most DENS_MOST of them, PACKS_OUT holding a pack at a time.
const DEN_EVERY_M: f64 = 150.0;
const DEN_PLACE_CLEAR_M: f64 = 60.0;
const DEN_SITE_CLEAR_M: f64 = 100.0;
const DEN_LANDING_CLEAR_M: f64 = 80.0;
/// Nor nearer a dungeon's entrance than a landing, where a player leaving it stands.
const DEN_ENTRANCE_CLEAR_M: f64 = 80.0;
const DENS_MOST: usize = 12;
const PACKS_OUT: usize = 3;
/// Which dens hold the packs is drawn from a stream of its own, and each pack from its site's stream mixed with
/// another, so no Tithe draw shifts.
const PACK_STREAM: u64 = 0x7061_636b_5f64_656e;
pub(super) const WILD_STREAM: u64 = 0x7769_6c64_5f61_6e69;
/// A dungeon's band room holds a pack in place of its band at this chance, drawn from a stream of its own by the
/// room's number.
const PACK_ROOM_CHANCE: f64 = 0.25;
const PACK_ROOM_STREAM: u64 = 0x7061_636b_5f72_6f6f;

/// The packs that nest in a derelict's hold: its rats and its spiders.
pub(crate) const WRECK_PACKS: [Kind; 2] = [PACKS[0], PACKS[2]];

/// A kind of pack: its type, the fewest and the most of it, and whether its first comes Major.
pub(crate) type Kind = (u8, usize, usize, bool);

/// A pack, drawn: of `size` animals when it is given, else of a count drawn evenly from its kind's.
pub(crate) fn pack(draws: &mut Mulberry32, size: Option<usize>) -> Group {
    pack_of(draws, size, &PACKS)
}

/// A pack of one of `kinds`, drawn as `pack` draws one.
fn pack_of(draws: &mut Mulberry32, size: Option<usize>, kinds: &[Kind]) -> Group {
    let (number, least, most, led) = kinds[index(draws, kinds.len())];
    let size = size.unwrap_or_else(|| least + index(draws, most - least + 1));
    let members = (0..size).map(|nth| (number, if led && nth == 0 { Major } else { Minor })).collect();
    Group { members, leads: false, farthest: false, holds: false }
}

/// The pack a dungeon's band room of `count` foes holds in place of its band, one time in four, drawn from the
/// room's own stream; none for the rest.
pub(crate) fn room_pack(seed: u64, room: usize, count: usize, kinds: &[Kind]) -> Option<Group> {
    let mut draws = draws_of(seed ^ PACK_ROOM_STREAM ^ (room as u64).wrapping_mul(0x9e37_79b9_7f4a_7c15));
    (draws.draw() < PACK_ROOM_CHANCE).then(|| pack_of(&mut draws, Some(count), kinds))
}

/// The packs a dungeon's band rooms hold, each `(room, its band's count)` in turn, each of one of `kinds`: each as
/// `room_pack` draws it, and, where none drew one, one room of two or more holds a pack all the same, drawn, so "a few
/// rooms" never comes to none.
pub(crate) fn pack_rooms(seed: u64, rooms: &[(usize, usize)], kinds: &[Kind]) -> Vec<Option<Group>> {
    let packs = rooms.iter().map(|&(room, count)| room_pack(seed, room, count, kinds));
    let mut packs: Vec<Option<Group>> = packs.collect();
    if rooms.len() > 1 && packs.iter().all(Option::is_none) {
        let mut draws = draws_of(seed ^ PACK_ROOM_STREAM);
        let nth = index(&mut draws, rooms.len());
        packs[nth] = Some(pack_of(&mut draws, Some(rooms[nth].1), kinds));
    }
    packs
}

impl Room {
    /// Lays a patrol's dens once its foes' sites, ways, places, landings and public events are known: a point of a
    /// way each DEN_EVERY_M along it, clear of the places, the Tithe's sites, the landings, the room's own square and
    /// each public event's ground; and stands a pack's site at PACKS_OUT of them, drawn.
    pub fn lay_dens(&mut self) {
        if self.place != Some(gear::gate::Place::Patrol) {
            return;
        }
        let (Some(square), Some(section)) = (self.own_square(), self.section.as_ref()) else { return };
        let events = self.event_grounds();
        let sites: Vec<[f64; 2]> = self.foe_sites.iter().map(|site| site.at).collect();
        let clear = |at: [f64; 2]| {
            let [x, y] = at;
            let in_square = (square.min_x..=square.max_x).contains(&x) && (square.min_y..=square.max_y).contains(&y);
            !in_square
                && reach::inside(&section.ring, x, y)
                && self
                    .entrances
                    .iter()
                    .all(|entrance| apart([entrance.at[0], entrance.at[1]], at) >= DEN_ENTRANCE_CLEAR_M)
                && self.quests.places.iter().all(|place| apart(place.at, at) - place.radius >= DEN_PLACE_CLEAR_M)
                && sites.iter().all(|&site| apart(site, at) >= DEN_SITE_CLEAR_M)
                && self.landings.iter().all(|&landing| apart(landing, at) >= DEN_LANDING_CLEAR_M)
                && events.iter().all(|&(middle, radius)| apart(middle, at) > radius + EVENT_CLEAR)
        };
        let mut dens = Vec::new();
        for way in &self.quests.paths {
            let mut travelled = 0.0;
            for pair in way.windows(2) {
                travelled += apart(pair[0], pair[1]);
                // Ways along one trunk lay no two dens together: they keep as far apart as from a Tithe site.
                let crowded = dens.iter().any(|&den| apart(den, pair[1]) < DEN_SITE_CLEAR_M);
                if travelled < DEN_EVERY_M || dens.len() >= DENS_MOST || crowded || !clear(pair[1]) {
                    continue;
                }
                travelled = 0.0;
                dens.push(pair[1]);
            }
        }
        let mut draws = draws_of(self.world_seed ^ PACK_STREAM);
        let mut free = dens.clone();
        for _ in 0..PACKS_OUT.min(free.len()) {
            let at = free.remove(index(&mut draws, free.len()));
            self.foe_sites.push(Site { at, stood: false, post: None, near: 0, own: false, wild: true });
        }
        self.quests.dens = dens;
    }

    /// Whether a garrison post is a pack's: never stood again by airship, nor made whole.
    pub(crate) fn wild_post(&self, post: usize) -> bool {
        let Some(found) = self.garrison.get(post) else { return false };
        self.foe_sites.iter().any(|site| site.wild && site.post == Some(found.at))
    }

    /// Moves each pack whose last animal fell STAND_AGAIN ago, or whose den held no post on its ground (`stand_sites`
    /// gives that den up), to a den holding none, not its own, with no player within SITE_NEAR of it, drawn; a fallen
    /// pack's post is dropped, and the new den's pack stands when a player comes near. One with no such den waits a
    /// tick.
    pub(super) fn move_packs(&mut self) {
        for site in 0..self.foe_sites.len() {
            let Site { post: at, stood, wild: true, .. } = self.foe_sites[site] else { continue };
            let fell = match at {
                Some(at) => {
                    let Some(post) = self.garrison.iter().position(|post| post.at == at) else { continue };
                    let Some(cleared) = self.garrison[post].cleared_at else { continue };
                    if self.clock < cleared + STAND_AGAIN {
                        continue;
                    }
                    Some(post)
                }
                None if stood => None,
                None => continue,
            };
            let held: Vec<[f64; 2]> = self.foe_sites.iter().filter(|site| site.wild).map(|site| site.at).collect();
            let unseen = |den: &[f64; 2]| {
                self.players
                    .values()
                    .all(|player| apart([player.fighter.body.x, player.fighter.body.y], *den) > SITE_NEAR)
            };
            let mut free: Vec<[f64; 2]> =
                self.quests.dens.iter().copied().filter(|den| !held.contains(den) && unseen(den)).collect();
            // A zone whose every den holds a pack stands a fallen one again at its own, once no player is near it.
            let own = self.foe_sites[site].at;
            if free.is_empty() && fell.is_some() && unseen(&own) {
                free.push(own);
            }
            if free.is_empty() {
                continue;
            }
            let den = free[index(&mut draws_of(self.world_seed ^ PACK_STREAM ^ self.clock), free.len())];
            if let Some(post) = fell {
                self.garrison.remove(post);
            }
            self.foe_sites[site] = Site { at: den, stood: false, post: None, near: 0, own: false, wild: true };
        }
    }
}
