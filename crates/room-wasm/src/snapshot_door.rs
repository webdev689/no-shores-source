//! The room's snapshot after its tick: every player and foe on land, every ship at sea, a fleet's ships. Taken once
//! a tick (`prepare`), then sent to each player as theirs (`snapshot_for`): on land what changed since the snapshot
//! their screen last showed (`sent.rs`); at sea what floats, each ship's kept hurts, what the sea tells and each deck
//! boarded go only to the player they are for, and a deck's own snapshot only to its boarders; and each player is
//! sent only the ships near them: the hostile ships their ship keeps (within `KEEP_SHARE` times its sight), the other
//! players' and the ships parked within `PLAYERS_SEEN_M`, and every player in their fight; and only those walking the
//! decks of the ships they are sent; and about once a second, every ship on the sea's chart, and every hostile ship
//! and standing island in the water their own ship lies in, for the held map.

use crate::{Opened, with_open};
use combat::shots::Line;
use room::{FoeSeen, PlayerId, Room, Seen};
use std::cell::{Cell, RefCell};

/// A snapshot taken: a room on land's, cut for each player by what their screen showed; a fleet's bytes for
/// everyone; or the sea's parts, to be cut for each player.
enum Prepared {
    Land,
    Everyone(Vec<u8>),
    Sea(Box<SeaParts>),
}

/// How far off a player is sent the other players' ships, metres: the page's farthest view at sea
/// (`client/src/game/sea.ts`, its horizon's `farM`).
pub const PLAYERS_SEEN_M: f64 = 60_000.0;

/// How often the sea's chart is sent, ticks: a second of them (`movement::TICK_SECONDS`).
pub const CHART_EVERY_TICKS: u64 = 60;

/// Whether the sea's chart is sent with the snapshot of `tick`, the chart last sent with the snapshot of tick `charted`
/// (none since the room opened): once its clock has crossed into another second, however many ticks the room was
/// stepped at once, and to everyone the snapshot of that tick is prepared for.
fn charting(charted: Option<u64>, tick: u64) -> bool {
    charted.is_none_or(|at| at == tick || at / CHART_EVERY_TICKS != tick / CHART_EVERY_TICKS)
}

/// Forgets the snapshot prepared and the chart sent: the room they were of is closed, another opened in its place.
pub fn forget() {
    PREPARED.with(|kept| *kept.borrow_mut() = None);
    CHARTED.set(None);
}

/// A mark on the held map: where it lies, and what it is (`protocol::SeaHarbour::chart_marks`).
type ChartMark = ([f64; 2], u8);

struct SeaParts {
    tick: u64,
    ships: Vec<(PlayerId, room::sea::Ship)>,
    /// Each parked ship seen, by the number it is sent under (`room::sea::parked`).
    parked: Vec<(PlayerId, room::sea::Ship)>,
    hostiles: Vec<room::hostiles::Hostile>,
    /// Each captain's hulk waiting at its mooring for the sailing lesson, sent to that captain alone.
    hulks: Vec<(PlayerId, room::hostiles::Hostile)>,
    fights: Vec<room::battle::FightSeen>,
    /// The players in each fight.
    crews: Vec<Vec<PlayerId>>,
    aboard: Vec<(PlayerId, u32, movement::Body)>,
    /// Its decks boarded, each with no snapshot of its own: each boarder's is in `deck_views`.
    harbour: protocol::SeaHarbour,
    /// Each deck's own snapshot as each of its boarders is sent it, by their number at sea, in `harbour`'s order.
    deck_views: Vec<Vec<(PlayerId, Vec<u8>)>>,
    /// Every standing island, and every standing derelict, each with the players who have found it.
    islands: Vec<(protocol::IsleSeen, Vec<PlayerId>)>,
    derelicts: Vec<(protocol::IsleSeen, Vec<PlayerId>)>,
    /// How much farther each player's Lookout sights ships, 1 for none.
    lookouts: Vec<(PlayerId, f64)>,
    /// With the chart, each player's marks: every hostile ship and standing island in their ship's water.
    chart_marks: Vec<(PlayerId, Vec<ChartMark>)>,
    /// Each passenger and the captain whose ship they travel aboard (`room::sea::passengers`).
    captains: Vec<(PlayerId, PlayerId)>,
    /// The schools each player's ship is told of (`room::sea::angling`).
    schools: Vec<(PlayerId, Vec<[f64; 2]>)>,
    /// Each player a Tithe ship hails, and the hail as they are shown it (`room::sea::tithe`).
    hails: Vec<(PlayerId, room::sea::tithe::HailSeen)>,
}

impl SeaParts {
    fn bytes(
        &self,
        (ships, hostiles): (&[(PlayerId, room::sea::Ship)], &[room::hostiles::Hostile]),
        fights: &[room::battle::FightSeen],
        harbour: &protocol::SeaHarbour,
    ) -> Vec<u8> {
        // Those walking a deck are seen as their ship is: on a ship this player is sent.
        let aboard: Vec<_> = self
            .aboard
            .iter()
            .filter(|(walker, _, _)| ships.iter().any(|(owner, _)| owner == walker))
            .copied()
            .collect();
        protocol::sea_snapshot_bytes(self.tick, ships, hostiles, fights, &aboard, harbour)
    }

    /// The ships and hostile ships `player` is sent: none but their own before their ship is at sea, and their hulk
    /// while the sailing lesson waits on it.
    fn near(&self, player: PlayerId) -> (Vec<(PlayerId, room::sea::Ship)>, Vec<room::hostiles::Hostile>) {
        let own = self.own(player);
        let crew = self.crews.iter().find(|crew| crew.contains(&player));
        let seen = |(other, ship): &&(PlayerId, room::sea::Ship)| {
            *other == player
                || crew.is_some_and(|crew| crew.contains(other))
                || own.is_some_and(|[x, y]| {
                    let (east, south) = (ship.x - x, ship.y - y);
                    east * east + south * south <= PLAYERS_SEEN_M * PLAYERS_SEEN_M
                })
        };
        let ships = self.ships.iter().chain(&self.parked).filter(seen).copied().collect();
        // A Lookout sights each ship from farther off: its sight, as this player is sent it, is that much longer.
        let lookout = self.lookouts.iter().find(|(each, _)| *each == player).map_or(1.0, |(_, times)| *times);
        let sighted = self
            .hostiles
            .iter()
            .map(|hostile| room::hostiles::Hostile { sight_m: hostile.sight_m * lookout, ..*hostile });
        let kept = sighted.filter(|hostile| own.is_some_and(|at| hostile.kept_by(at)));
        let hulk = self.hulks.iter().filter(|(captain, _)| *captain == player).map(|(_, hulk)| *hulk);
        (ships, kept.chain(hulk).collect())
    }

    /// Where `player`'s ship lies, once it is at sea.
    fn own(&self, player: PlayerId) -> Option<[f64; 2]> {
        self.ships.iter().find(|(each, _)| *each == player).map(|(_, ship)| [ship.x, ship.y])
    }

    /// The islands, or the derelicts (`standing`), `player` is told of: those in sight of their ship, and those they
    /// have found, wherever they lie. Islands and derelicts are seen from as far.
    fn islands(&self, player: PlayerId, standing: &[(protocol::IsleSeen, Vec<PlayerId>)]) -> Vec<protocol::IsleSeen> {
        let own = self.own(player);
        let in_sight = |at: [f64; 2]| {
            own.is_some_and(|[x, y]| {
                let (east, south) = (at[0] - x, at[1] - y);
                east * east + south * south <= room::sea::islands::SIGHT_M * room::sea::islands::SIGHT_M
            })
        };
        let told = standing.iter().filter(|(island, finders)| finders.contains(&player) || in_sight(island.at));
        told.map(|(island, finders)| protocol::IsleSeen { found: finders.contains(&player), ..*island }).collect()
    }
}

thread_local! {
    static PREPARED: RefCell<Option<Prepared>> = const { RefCell::new(None) };
    /// The tick of the sea's clock its chart was last sent with.
    static CHARTED: Cell<Option<u64>> = const { Cell::new(None) };
}

/// Takes the room's snapshot after its last tick: what happened since the last is taken with it.
pub fn prepare() {
    // One that fails to take leaves none, never the last tick's again.
    PREPARED.with(|kept| *kept.borrow_mut() = None);
    let prepared = with_open(|opened| match opened {
        Opened::Land { room, sent, .. } => {
            sent.take(room);
            Prepared::Land
        }
        Opened::Sea(sea) => {
            let fights = sea.fight_views();
            sea.fights_sent();
            let aboard = sea.aboard().map(|(player, walking)| (player, walking.acknowledged, walking.body)).collect();
            let kind = |piece: naval::fight::Piece| piece as u8;
            let flotsam = sea.flotsam().iter().map(|piece| (piece.player, piece.id, piece.at, kind(piece.kind)));
            let kept = sea.ships().filter_map(|(player, _)| sea.kept(player).map(|(kept, left)| (player, kept, left)));
            let (flotsam, kept, told) = (flotsam.collect(), kept.collect(), sea.take_told());
            let holds: Vec<Option<u64>> = sea.decks().iter().map(|deck| sea.hold_left(deck)).collect();
            let (decks, deck_views) = sea
                .decks_mut()
                .iter_mut()
                .zip(holds)
                .map(|(deck, hold)| {
                    let aboard: Vec<_> = deck.aboard.iter().map(|(player, boarder)| (*player, *boarder)).collect();
                    let views = whole_for_each(&mut deck.room, &aboard);
                    let goals = protocol::DeckGoalsSeen::of(&deck.room);
                    ((aboard, deck.hostile.commission.hull().number(), Vec::new(), hold, goals), views)
                })
                .unzip();
            let crews = sea.fights().map(|(_, fought)| fought.crews.keys().copied().collect()).collect();
            let players: Vec<PlayerId> = sea.ships().map(|(player, _)| player).collect();
            let islands = sea
                .islands()
                .standing()
                .map(|island| {
                    let seen = protocol::IsleSeen {
                        id: island.id,
                        seed: island.seed,
                        at: island.at,
                        kind: island.kind.number(),
                        continent: u8::try_from(island.continent).unwrap_or(u8::MAX),
                        found: false,
                    };
                    let finders = players.iter().copied().filter(|&player| sea.islands().found(player, island.id));
                    (seen, finders.collect())
                })
                .collect();
            let derelicts = sea
                .derelicts()
                .standing()
                .map(|derelict| {
                    let seen = protocol::IsleSeen {
                        id: derelict.id,
                        seed: derelict.seed,
                        at: derelict.at,
                        kind: 0,
                        continent: u8::try_from(derelict.continent).unwrap_or(u8::MAX),
                        found: false,
                    };
                    let finders = players.iter().copied().filter(|&player| sea.derelicts().found(player, derelict.id));
                    (seen, finders.collect())
                })
                .collect();
            let mut plates: Vec<_> = sea.ships().filter_map(|(player, _)| Some((player, sea.plate(player)?))).collect();
            plates.extend(sea.parked().map(|parked| (parked.number, parked.plate.clone())));
            let mut looks: Vec<_> = sea.ships().filter_map(|(player, _)| Some((player, sea.look(player)?))).collect();
            looks.extend(sea.parked().map(|parked| (parked.number, parked.look)));
            let chart = charting(CHARTED.get(), sea.clock());
            if chart {
                CHARTED.set(Some(sea.clock()));
            }
            let name = |player| plates.iter().find(|(each, _)| *each == player).map(|(_, plate)| plate.name.clone());
            let charted = sea.ships().filter(|_| chart);
            let charted = charted.map(|(player, ship)| (player, [ship.x, ship.y], name(player).unwrap_or_default()));
            let chart_marks = if chart { marks_by_water(sea) } else { Vec::new() };
            Prepared::Sea(Box::new(SeaParts {
                tick: sea.clock(),
                ships: sea.ships().collect(),
                parked: sea.parked().map(|parked| (parked.number, parked.ship)).collect(),
                hostiles: sea.hostiles(),
                hulks: sea.hulks_waiting(),
                fights,
                crews,
                aboard,
                harbour: protocol::SeaHarbour {
                    flotsam,
                    kept,
                    told,
                    decks,
                    islands: Vec::new(),
                    taken: sea.taken(),
                    friendlies: sea.friendlies(),
                    charted: charted.collect(),
                    chart_marks: Vec::new(),
                    plates,
                    looks,
                    anglers: sea.deck_anglers(),
                    schools: Vec::new(),
                    event: sea.event_seen(),
                    strike: sea.strike_seen(),
                    derelicts: Vec::new(),
                    hail: None,
                },
                deck_views,
                islands,
                derelicts,
                lookouts: sea.ships().map(|(player, _)| (player, sea.lookout(player))).collect(),
                chart_marks,
                captains: sea.passengers().collect(),
                schools: sea.ships().map(|(player, ship)| (player, schools_of(sea, &ship))).collect(),
                hails: sea.ships().filter_map(|(player, _)| Some((player, sea.hail_seen(player)?))).collect(),
            }))
        }
        Opened::Fleet(fleet) => {
            let happened = fleet.take_events();
            let acknowledged = |ship| fleet.acknowledged(ship);
            let at = (fleet.clock(), fleet.world_start());
            Prepared::Everyone(protocol::fleet::fleet_snapshot_bytes(at, fleet.fight(), &acknowledged, &happened))
        }
    });
    PREPARED.with(|kept| *kept.borrow_mut() = prepared);
}

/// The prepared snapshot as `player` is sent it; empty with none prepared.
#[must_use]
pub fn snapshot_for(player: PlayerId) -> Vec<u8> {
    PREPARED.with(|kept| match kept.borrow().as_ref() {
        None => Vec::new(),
        Some(Prepared::Land) => with_open(|opened| match opened {
            Opened::Land { room, sent, .. } => sent.snapshot_for(room, player),
            Opened::Sea(_) | Opened::Fleet(_) => Vec::new(),
        })
        .unwrap_or_default(),
        Some(Prepared::Everyone(bytes)) => bytes.clone(),
        Some(Prepared::Sea(parts)) => {
            let all = &parts.harbour;
            // A passenger sees what their captain sees, the captain's ship sent as their own, so their page sails it.
            let captain = parts.captains.iter().find(|(each, _)| *each == player).map(|(_, captain)| *captain);
            let viewer = captain.unwrap_or(player);
            let (mut ships, hostiles) = parts.near(viewer);
            ships.iter_mut().filter(|(each, _)| Some(*each) == captain).for_each(|(each, _)| *each = player);
            let mut looks = all.looks.clone();
            let carried =
                captain.and_then(|captain| looks.iter().find(|(each, _)| *each == captain).map(|(_, look)| *look));
            looks.extend(carried.map(|look| (player, look)));
            // The plate over each other ship this player is sent: their own is never drawn.
            let sent = |other: &PlayerId| *other != player && ships.iter().any(|(each, _)| each == other);
            let harbour = protocol::SeaHarbour {
                flotsam: all.flotsam.iter().filter(|piece| piece.0 == player).copied().collect(),
                kept: all.kept.iter().filter(|kept| kept.0 == player).copied().collect(),
                told: all.told.iter().filter(|told| told.0 == player).cloned().collect(),
                decks: all
                    .decks
                    .iter()
                    .zip(&parts.deck_views)
                    .filter_map(|((aboard, hull, _, hold, goals), views)| {
                        let (_, bytes) = views.iter().find(|(at_sea, _)| *at_sea == player)?;
                        Some((aboard.clone(), *hull, bytes.clone(), *hold, *goals))
                    })
                    .collect(),
                islands: parts.islands(viewer, &parts.islands),
                derelicts: parts.islands(viewer, &parts.derelicts),
                taken: all.taken.clone(),
                friendlies: friendlies_seen(parts.own(viewer), &all.friendlies),
                plates: all.plates.iter().filter(|(other, _)| sent(other)).cloned().collect(),
                looks,
                charted: all.charted.clone(),
                chart_marks: parts
                    .chart_marks
                    .iter()
                    .find(|(each, _)| *each == viewer)
                    .map(|(_, marks)| marks.clone())
                    .unwrap_or_default(),
                anglers: lines_seen(&all.anglers, player, captain, sent),
                schools: parts
                    .schools
                    .iter()
                    .find(|(each, _)| *each == viewer)
                    .map(|(_, at)| at.clone())
                    .unwrap_or_default(),
                event: all.event.clone(),
                strike: all.strike,
                hail: parts.hails.iter().find(|(each, _)| *each == player).map(|(_, hail)| hail.clone()),
            };
            // Each player's fight view is theirs alone too.
            let fights: Vec<_> = parts.fights.iter().filter(|fight| fight.player == player).cloned().collect();
            parts.bytes((&ships, &hostiles), &fights, &harbour)
        }
    })
}

/// The schools a ship's player is told of, where each stands.
fn schools_of(sea: &room::sea::Sea, ship: &room::sea::Ship) -> Vec<[f64; 2]> {
    sea.schools_near([ship.x, ship.y]).iter().map(|school| [school.x, school.y]).collect()
}

/// Each ship's marks for the held map: every hostile ship (0), sailing or fighting, and standing island (its kind's
/// number and 1) in the water the ship lies in.
fn marks_by_water(sea: &room::sea::Sea) -> Vec<(PlayerId, Vec<ChartMark>)> {
    let hostiles = sea.hostiles_marked().into_iter().map(|at| (sea.water_index(at), at, 0));
    let islands = sea.islands().standing().map(|island| (Some(island.continent), island.at, island.kind.number() + 1));
    let marks: Vec<_> = hostiles.chain(islands).collect();
    sea.ships()
        .map(|(player, ship)| {
            let water = sea.water_index([ship.x, ship.y]);
            let own = marks.iter().filter(|(there, ..)| water.is_some() && *there == water);
            (player, own.map(|&(_, at, kind)| (at, kind)).collect())
        })
        .collect()
}

/// The snapshot after the room's last tick as `player` is sent it (`prepare`, then `snapshot_for`). Empty with no
/// room open.
#[must_use]
pub fn snapshot(player: PlayerId) -> Vec<u8> {
    prepare();
    snapshot_for(player)
}

/// A room on land's snapshot after its last tick for each boarder, by their number at sea, each whole (built on none)
/// with their own fighter whole and the rest packed, taking the dresses changed, what happened and its lines since the
/// last: a deck boarded at sea, whose snapshot rides in the sea's own, so each goes once.
fn whole_for_each(room: &mut Room, aboard: &[(PlayerId, PlayerId)]) -> Vec<(PlayerId, Vec<u8>)> {
    let changed = room.take_dress_changes();
    let dressed: Vec<(PlayerId, &str)> = changed.iter().map(|(player, dress)| (*player, dress.as_str())).collect();
    let (tick, events) = (room.clock(), room.take_events());
    let lines: Vec<(u64, Line)> = room.take_lines().into_iter().map(|line| (tick, line)).collect();
    let players: Vec<Seen> = room.seen().collect();
    let foes: Vec<FoeSeen> = room.foes_seen().collect();
    let shots: Vec<combat::Shot> = room.shots().copied().collect();
    let spells: Vec<room::SpellSeen> = room.spells_seen().collect();
    let public = room.public_seen();
    let reviving = room.reviving_seen();
    aboard
        .iter()
        .map(|&(at_sea, viewer)| {
            let snapshot = protocol::Snapshot {
                tick,
                viewer,
                middle: [0.0, 0.0],
                base: 0,
                gone_players: &[],
                gone_foes: &[],
                own_base: None,
                base_players: None,
                base_foes: None,
                players: &players,
                dressed: &dressed,
                // A deck draws no plates.
                plates: &[],
                foes: &foes,
                events: &events,
                shots: &shots,
                lines: &lines,
                spells: &spells,
                cache: &[],
                revives: None,
                public: public.as_ref(),
                encounter: None,
                outpost: 0,
                breach: None,
                darkness: room.darkness_for(viewer),
                reviving: &reviving,
                // A deck's boarders are its own: none arrives.
                arrivals: &[],
                ships: &[],
                taken: &[],
                passage: None,
                boss_ring: None,
                horses: &[],
                hollow: None,
                broken: &[],
                anglers: &[],
            };
            (at_sea, protocol::snapshot_bytes(&snapshot))
        })
        .collect()
}

/// The friendly ships the room keeps that a player's ship at `own` keeps in sight, as a hostile ship is kept; none
/// before it is at sea.
fn friendlies_seen(own: Option<[f64; 2]>, all: &[room::friendlies::Friendly]) -> Vec<room::friendlies::Friendly> {
    all.iter().filter(|friend| own.is_some_and(|at| friend.kept_by(at))).copied().collect()
}

/// The room's word on how many messages it has taken from a player's socket (`protocol::taken_bytes`), packed as
/// `hand_over` packs: its host counts them, and tells the page every so many.
#[unsafe(no_mangle)]
pub extern "C" fn room_taken(messages: u32) -> u64 {
    crate::hand_over(protocol::taken_bytes(messages))
}

/// The lines off the decks a viewer is sent, as their plates are: their own, their captain's, and each one off a ship
/// `sent` them.
fn lines_seen(
    all: &[room::angling::AnglerSeen],
    player: PlayerId,
    captain: Option<PlayerId>,
    sent: impl Fn(&PlayerId) -> bool,
) -> Vec<room::angling::AnglerSeen> {
    let seen =
        |line: &&room::angling::AnglerSeen| line.player == player || Some(line.player) == captain || sent(&line.player);
    all.iter().filter(seen).cloned().collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_player_is_sent_only_the_friendly_ships_their_ship_keeps_in_sight() {
        let friend = |traffic, x| room::friendlies::Friendly {
            traffic,
            hull: sailing::HullKind::Sloop,
            seed: 0,
            level: 0,
            sight_m: 5_000.0,
            x,
            y: 0.0,
            heading: 0.0,
            to: [0.0; 2],
            lane: None,
            dark: false,
        };
        let all = [friend(1, 4_000.0), friend(2, 40_000.0)];
        let seen = |own| friendlies_seen(own, &all).iter().map(|ship| ship.traffic).collect::<Vec<_>>();
        assert_eq!(seen(Some([0.0, 0.0])), [1], "within 1.1 times its sight");
        assert!(seen(None).is_empty(), "none before their ship is at sea");
    }

    #[test]
    fn a_player_is_sent_only_the_lines_off_their_own_their_captains_and_the_ships_near() {
        let line = |player| room::angling::AnglerSeen {
            player,
            act: Vec::new(),
            from: [0.0; 3],
            caught: -1,
            size_cm: 0,
            trophy: false,
            record: false,
            skin: 0,
        };
        let all = [line(1), line(2), line(3), line(4)];
        let near = |other: &PlayerId| *other == 3;
        let seen = |player, captain| {
            lines_seen(&all, player, captain, near).iter().map(|seen| seen.player).collect::<Vec<_>>()
        };
        assert_eq!(seen(1, None), [1, 3], "their own and the ship near");
        assert_eq!(seen(5, Some(2)), [2, 3], "a passenger's captain's, as their own ship");
    }
}
