//! A test room: a developer's test run, or the zone copy whose Breach's gate opens one (the host's `testRuns.ts`).
//! Every player joining it plays the test character (`gear::Character::max_test`), and in it alone the tester deals
//! TEST_HARM times the harm and never falls, the gate lets them in whatever it would ask, one player counts as the
//! whole company, and what one player cannot do alone in the Breach is let be.

use crate::{PlayerId, Room};
use combat::fighter::Fighter;

/// What a player's blow on a foe strikes times in a test room, beyond every other room's weighing.
pub const TEST_HARM: f64 = 10.0;

impl Room {
    /// Makes this room a test room, before anyone joins it: the mouths of missions not yet live laid in it.
    pub fn make_test(&mut self) {
        self.test = true;
        for (mouth, place) in std::mem::take(&mut self.unshipped) {
            self.entrances.push(mouth);
            self.quests.places.push(place);
        }
    }

    /// Has each test character joining this test room begin at task `task` of the file's story, counted along every
    /// story quest's tasks one after another (those before done), pledged to a house if not yet, so one place of a
    /// mission can be tested without walking the story to it.
    pub fn set_test_story(&mut self, task: usize) {
        self.test_story = Some(task);
    }

    /// The test character, put at the test room's story task if it has one (`set_test_story`).
    pub(crate) fn on_test_story(&self, mut character: gear::Character) -> gear::Character {
        let Some(task) = self.test_story else { return character };
        let defs = self.quest_defs();
        let (mut left, mut before) = (task, Vec::new());
        let mut stories = defs.quests.iter().filter(|quest| quest.story);
        let Some(story) = stories.find(|story| {
            let here = left < story.tasks.len();
            if !here {
                left -= story.tasks.len();
                before.push(story.id.as_str());
            }
            here
        }) else {
            return character;
        };
        let at = &story.tasks[left];
        if character.allegiance.pledge == 0 {
            character.allegiance.pledge = 1;
        }
        character.quests = std::mem::take(&mut character.quests).kept_in(defs);
        for id in before {
            if let Some(place) = character.quests.places.get_mut(id) {
                place.done = true;
            }
        }
        if let Some(place) = character.quests.places.get_mut(&story.id) {
            (place.task, place.counts, place.done) = (at.id.clone(), vec![0; at.goals.len()], false);
        }
        character
    }

    /// Whether this is a test room.
    #[must_use]
    pub fn is_test(&self) -> bool {
        self.test
    }

    /// A player's blows' weight beyond every other room's: TEST_HARM in a test room, else 1.
    pub(crate) fn test_harm(&self) -> f64 {
        if self.test { TEST_HARM } else { 1.0 }
    }

    /// A fighter as a blow left it, its health never below 1 for a player in a test room, so they never fall.
    pub(crate) fn floored(&self, id: PlayerId, after: Fighter) -> Fighter {
        if self.test && self.players.contains_key(&id) {
            return Fighter { health: after.health.max(1.0), ..after.held_from_death() };
        }
        after
    }
}
