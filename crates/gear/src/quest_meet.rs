//! What meets each of a road's goals (`quest_goals.rs`): the event a goal waits on, and for a foe's fall, which falls.

use crate::quest_goals::{Goal, GoalKind, KILL_PAST, Slay};
use crate::quests::{Event, Kill};

impl Goal {
    /// Whether an event meets it.
    #[must_use]
    pub fn met_by(&self, event: &Event<'_>) -> bool {
        let stepped = |kind: GoalKind| match event {
            Event::Stepped { kind: done, node, anchor } => {
                *done == kind && self.node() == Some(*node) && self.anchor() == Some(*anchor)
            }
            _ => false,
        };
        match self {
            Goal::Talk(talk) => matches!(event, Event::Talk(to) if *to == talk.to),
            Goal::Pledge(_) => matches!(event, Event::Pledge),
            Goal::Reach(reach) => matches!(
                event,
                Event::Reach { node, place } | Event::WentDown { node, place }
                    if *node == reach.node && *place == reach.place
            ),
            Goal::Kill(slay) => match event {
                Event::Kill(kill) => slay.killed(kill),
                Event::WentDown { node, place } => {
                    slay.node.as_deref() == Some(*node) && slay.place.as_deref() == Some(*place)
                }
                _ => false,
            },
            Goal::Gather(gather) => {
                matches!(event, Event::Gather(resource) if gather.resource.as_deref().is_none_or(|wanted| wanted == *resource))
            }
            Goal::Cast(cast) => matches!(event, Event::Cast(spell) if *spell == cast.spell),
            Goal::Sea(sea) => matches!(
                event,
                Event::Sea { side, how } if *side == sea.side && sea.how.as_deref().is_none_or(|it| it == *how)
            ),
            Goal::Land(land) => matches!(event, Event::Land(island) if *island == land.island),
            Goal::Scavenge(_) => matches!(event, Event::Scavenge),
            Goal::Waves(_) => matches!(event, Event::Waves),
            Goal::DeadSearched(_) => matches!(event, Event::DeadSearched),
            Goal::Dungeon(_) => matches!(event, Event::Finished),
            Goal::Enter(enter) => matches!(event, Event::Enter(node) if *node == enter.node),
            Goal::Escort(_) => stepped(GoalKind::Escort),
            Goal::Tail(_) => stepped(GoalKind::Tail),
            Goal::Defend(_) => stepped(GoalKind::Defend),
            Goal::Puzzle(_) => stepped(GoalKind::Puzzle),
            Goal::Unseen(_) => stepped(GoalKind::Unseen),
            Goal::Race(_) => stepped(GoalKind::Race),
            Goal::Buy(buy) => matches!(event, Event::Bought(slot) if *slot == buy.slot),
            Goal::Wear(wear) => matches!(event, Event::Worn(slot) if *slot == wear.slot),
            Goal::Ride(ride) => matches!(event, Event::Ride { act, at } if ride.met_by(*act, *at)),
            Goal::Sail(sail) => matches!(event, Event::Sail(act) if *act == sail.act),
            Goal::Use(done) => matches!(event, Event::Used(act) if *act == done.act),
            Goal::Clear(clear) => {
                matches!(event, Event::Cleared { node, place } if *node == clear.node && *place == clear.place)
            }
        }
    }
}

impl Slay {
    /// Whether a foe's fall meets it: in its node, within its place's reach and `KILL_PAST` beyond, one of its types,
    /// of its rank or higher, on its kind of island; each only where it names it.
    fn killed(&self, kill: &Kill<'_>) -> bool {
        let node = self.node.as_ref().is_none_or(|node| kill.node == Some(node.as_str()));
        let place = self
            .place
            .as_ref()
            .is_none_or(|name| kill.places.iter().any(|place| place.name == *name && place.holds(kill.at, KILL_PAST)));
        let types = self.types.is_empty() || self.types.iter().any(|name| name == kill.foe);
        let ranks = crate::quest_defs::RANKS;
        let rank = self
            .rank
            .as_deref()
            .is_none_or(|rank| ranks.iter().position(|it| *it == rank) < Some(usize::from(kill.rank)));
        let island = self.island.as_ref().is_none_or(|island| kill.island == Some(island.as_str()));
        node && place && types && rank && island && (!self.art || kill.art)
    }
}
