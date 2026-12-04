//! What in the Atheric quests the rules cannot keep.

use super::{Bounty, StepKind, bounties};
use crate::catalogue::{Given, catalogue};

/// What in the Atheric quests the rules cannot keep, each said in a line: each quest gives an Atheric the catalogue
/// says a quest gives, and each such Atheric has exactly one quest; each starts one way (a find, a keeper, or hidden);
/// and its steps each count to one or more and name what they need.
#[must_use]
pub fn problems() -> Vec<String> {
    let mut problems = Vec::new();
    for bounty in bounties() {
        let named = catalogue().named(&bounty.item);
        if named.is_none_or(|named| named.rarity != crate::Rarity::Atheric || named.given != Some(Given::Quest)) {
            problems.push(format!("quest {}: {} is no quest's Atheric of the catalogue", bounty.id, bounty.item));
        }
        problems.extend(start_problems(bounty).map(|problem| format!("quest {}: {problem}", bounty.id)));
        for (nth, step) in bounty.steps.iter().enumerate() {
            if let Some(problem) = step_problem(step) {
                problems.push(format!("quest {} step {}: {problem}", bounty.id, nth + 1));
            }
        }
    }
    for named in catalogue().items.iter().filter(|named| named.given == Some(Given::Quest)) {
        let quests = bounties().iter().filter(|bounty| bounty.item == named.id).count();
        if quests != 1 {
            problems.push(format!("{}: a quest's Atheric has {quests} quests, not one", named.id));
        }
    }
    problems
}

/// What is wrong with how a quest starts.
fn start_problems(bounty: &Bounty) -> impl Iterator<Item = &'static str> {
    let found = !bounty.drops.is_empty();
    let keeper = bounty.keeper.as_deref();
    let ways = [found, keeper.is_some(), bounty.hidden].into_iter().filter(|way| *way).count();
    let bad_drop = bounty.drops.iter().any(|drop| {
        let places = [
            drop.lamp.is_some(),
            drop.past.is_some(),
            drop.waking,
            drop.sank.is_some(),
            drop.questline.is_some(),
            drop.forest_cache.is_some(),
        ];
        places.into_iter().filter(|place| *place).count() != 1 || !(0.0..=1.0).contains(&drop.chance)
    });
    [
        (ways != 1).then_some("it starts with a find, from a keeper, or hidden, one alone"),
        (found && (bounty.find.is_empty() || bounty.words.is_empty())).then_some("a find has a name and words"),
        bad_drop.then_some("each drop names one place, and a chance"),
        // A sea's drop rolls with no week of its own (`flotsam::open`), so a weekly one would roll once ever.
        bounty
            .drops
            .iter()
            .any(|drop| drop.weekly && drop.sank.is_some())
            .then_some("a sinking's drop is never weekly"),
        keeper.is_some_and(|key| crate::quest_defs::keeper_number(key).is_none()).then_some("no such keeper"),
        (keeper.is_some() && bounty.offer.is_empty()).then_some("a keeper says what they offer"),
        (bounty.hidden != bounty.steps.is_empty()).then_some("a hidden quest has no steps, any other has steps"),
    ]
    .into_iter()
    .flatten()
}

/// What is wrong with a step, if anything.
fn step_problem(step: &super::Step) -> Option<&'static str> {
    if step.count == 0 {
        return Some("it counts to one or more");
    }
    let to_keeper = step.to.as_deref().is_some_and(|key| crate::quest_defs::keeper_number(key).is_some());
    match step.kind {
        StepKind::Talk | StepKind::Bring if !to_keeper => Some("it names a keeper"),
        StepKind::Storm
            if step.climate.is_none() || (step.forest.is_none() && (step.node.is_none() || step.place.is_none())) =>
        {
            Some("it names a forest, or a node and its place, and the land's climate")
        }
        StepKind::Search | StepKind::Waves if step.forest.is_none() => Some("it names a forest"),
        StepKind::Pieces if step.pieces.is_empty() || usize::try_from(step.count) != Ok(step.pieces.len()) => {
            Some("it counts to its pieces")
        }
        _ => None,
    }
}
