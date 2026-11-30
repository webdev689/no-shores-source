//! The Breach's hidden chests: where they stand in its plan, when each is open, and how a player standing at one is
//! paid its find.

use super::{Breach, CHOIR, Phase};
use crate::{EventKind, PlayerId, Room};
use gear::breach::DROWNED_VALE;

/// How near a hidden chest a body opens it, metres.
pub const CHEST_REACH_M: f64 = 2.0;

/// The lore chapter's key a find of the Drowned Vale gives.
fn chapter_of(find: usize) -> &'static str {
    const CHAPTERS: [&str; 10] = [
        "mooring-stones",
        "the-green",
        "the-chapel",
        "the-unlit-ways",
        "what-was-and-what-is",
        "the-steward",
        "the-line",
        "the-unwritten-page",
        "the-heart-of-the-ways",
        "the-broken-stair",
    ];
    CHAPTERS.get(find).copied().unwrap_or_default()
}

impl Room {
    /// The hidden chests: each player standing at one open to them, on its level with nothing solid between, is paid
    /// its find, once a week at each tier.
    pub(crate) fn keep_chests(&mut self, breach: &mut Breach) {
        let sockets =
            [("descent", "chest-descent"), ("choir", "chest-page"), ("ways", "heart"), ("stair", "chest-stair")];
        for (nth, (space, socket)) in sockets.into_iter().enumerate() {
            let open = match nth {
                1 => breach.phases[CHOIR] == Phase::Won && breach.chests.contains(&1),
                2 => breach.chests.contains(&2),
                _ => true,
            };
            let Some((at, _)) = breach.plan.socket(space, socket).filter(|_| open) else { continue };
            let find = DROWNED_VALE.encounters.len() + nth;
            let near: Vec<PlayerId> = self
                .players
                .iter()
                .filter(|(_, found)| {
                    let body = found.fighter.body;
                    found.living()
                        && found.owner.is_some()
                        && combat::sight::apart([body.x, body.y], [at[0], at[1]]) <= CHEST_REACH_M
                        && (body.z - at[2]).abs() < 1.5
                        && self.within_reach(&body, at)
                })
                .map(|(id, _)| *id)
                .collect();
            let week = gear::clock::week_of(self.minute);
            for id in near {
                // A character whose week is past the room's is paid nothing more this week, as `breach_cleared` says.
                let paid = self.players.get(&id).is_some_and(|found| {
                    let character = &found.character;
                    let behind = week < character.activity.this_week.week;
                    (behind || character.breach_paid(&DROWNED_VALE, breach.tier, week, find))
                        && character.finds_lore(&format!("{}/{}", DROWNED_VALE.id, chapter_of(find)))
                });
                if paid {
                    continue;
                }
                let dice = self.dice(id);
                if let Some(found) = self.players.get_mut(&id) {
                    found.character.breach_cleared(&DROWNED_VALE, breach.tier, week, find, &dice);
                    found.gear_changed = true;
                }
                self.tell(EventKind::ChestOpened, None, id, id, find as f64);
            }
        }
    }
}
