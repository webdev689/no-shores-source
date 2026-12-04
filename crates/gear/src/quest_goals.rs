//! A road's goals, each kind with the fields it reads and no others: read from `content/quests/quests.json` with the
//! words the tracker shows, how many times it is met, the scene said and the reward given as it is, a field missing or
//! left over named as the file is read; and what of each the rooms read. What meets each is `quest_meet.rs`.

use crate::kinds::Slot;
use crate::quest_defs::RewardDef;
use crate::quest_lessons::{Ride, Sail, Use};
use crate::quests::Event;
use serde::Deserialize;
use serde::de::{Deserializer, Error as _};

/// How far past a place's reach a foe's fall there still counts for a kill goal, metres.
pub const KILL_PAST: f64 = 40.0;
/// How near a kill goal's place a player on it stands its group there, metres.
pub const SPAWN_NEAR: f64 = 150.0;

/// What meets a goal, by kind alone: as an event names a step met.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GoalKind {
    Talk,
    Pledge,
    Reach,
    Kill,
    Gather,
    Cast,
    Sea,
    Land,
    Scavenge,
    Waves,
    DeadSearched,
    Dungeon,
    Enter,
    Tail,
    Buy,
    Wear,
    Ride,
    Sail,
    Use,
    Clear,
}

impl GoalKind {
    /// Whether the room runs the goal as a step of its own, a player at a time, rather than counting what they did.
    #[must_use]
    pub fn stepped(self) -> bool {
        match self {
            Self::Tail => true,
            Self::Talk
            | Self::Pledge
            | Self::Reach
            | Self::Kill
            | Self::Gather
            | Self::Cast
            | Self::Sea
            | Self::Land
            | Self::Scavenge
            | Self::Waves
            | Self::DeadSearched
            | Self::Dungeon
            | Self::Enter
            | Self::Buy
            | Self::Wear
            | Self::Ride
            | Self::Sail
            | Self::Use
            | Self::Clear => false,
        }
    }
}

/// Foes as a goal names them: each the roster's name and a rank it comes in.
pub type Foes = Vec<(String, String)>;

/// A goal with nothing to name.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plain {}

/// A resource node gathered: of the resource named by its id, or of any where none is.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Gathered {
    pub resource: Option<String>,
}

/// Speaking with a keeper, by their counter's key.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Talk {
    pub to: String,
}

/// A smith's ware bought, or a piece worn, in a slot.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct InSlot {
    pub slot: Slot,
}

/// Standing within a place's reach in a node.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Reach {
    pub node: String,
    pub place: String,
}

/// Foes falling that the player struck: where, of which types, of what rank or higher, on what kind of island, felled
/// by the player's own Art's spell (`art`), each only where it is named; and a group stood at its place.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Slay {
    pub node: Option<String>,
    pub place: Option<String>,
    #[serde(default)]
    pub types: Vec<String>,
    pub rank: Option<String>,
    pub island: Option<String>,
    #[serde(default)]
    pub art: bool,
    #[serde(default)]
    pub spawn: Foes,
}

/// A spell cast, by its name.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Spell {
    pub spell: String,
}

/// A hostile ship beaten: its side, and how, where it is named.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Beaten {
    pub side: String,
    pub how: Option<String>,
}

/// Landing on a sea island of a kind.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Landing {
    pub island: String,
}

/// Arriving in a node.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Arrival {
    pub node: String,
}

/// A figure followed from place to place, never nearer than `far` nor past `near`: a speaker's look or a roster
/// type's, the scene said as they meet, and the line it says noticing the player. With an `alarm`, a figure that
/// notices the player raises it: those foes stand and come at the player, it waits while they stand, and then walks
/// on, noticing no more; without one, it walks back to start again.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Tail {
    pub node: String,
    pub from: String,
    pub to: String,
    pub who: Option<String>,
    pub foe: Option<String>,
    pub far: f64,
    pub near: f64,
    pub greet: Option<String>,
    pub noticed: Option<String>,
    #[serde(default)]
    pub alarm: Foes,
}

/// What meets a goal, and the fields its kind reads.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Goal {
    Talk(Talk),
    Pledge(Plain),
    Reach(Reach),
    Kill(Slay),
    Gather(Gathered),
    Cast(Spell),
    Sea(Beaten),
    Land(Landing),
    Scavenge(Plain),
    /// A forest block's waves cleared, any block's.
    Waves(Plain),
    /// A dead body searched in a block of a hub town's forest.
    #[serde(rename = "dead_searched")]
    DeadSearched(Plain),
    Dungeon(Plain),
    Enter(Arrival),
    Tail(Tail),
    Buy(InSlot),
    Wear(InSlot),
    Ride(Ride),
    Sail(Sail),
    Use(Use),
    /// A mission's fight cleared in its run: its run's node (`MissionDef::run_node`) and its place.
    Clear(Reach),
}

/// One goal: the tracker's words, how many times it is met (1 when left out), the scene said as it is met, what it
/// gives as it is met (Aurem or the first horse; nothing when left out), and what meets it.
#[derive(Clone, Debug, PartialEq)]
pub struct GoalDef {
    pub text: String,
    pub count: u16,
    pub scene: Option<String>,
    pub reward: RewardDef,
    pub goal: Goal,
}

impl<'de> Deserialize<'de> for GoalDef {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        fn take<T: serde::de::DeserializeOwned, E: serde::de::Error>(
            fields: &mut serde_json::Map<String, serde_json::Value>,
            key: &str,
        ) -> Result<Option<T>, E> {
            let value = fields.remove(key).map(serde_json::from_value).transpose();
            value.map_err(|error| E::custom(format!("{key}: {error}")))
        }
        let mut fields = serde_json::Map::deserialize(deserializer)?;
        let text: String = take(&mut fields, "text")?.ok_or_else(|| D::Error::missing_field("text"))?;
        let named = |error: D::Error| D::Error::custom(format!("{text}: {error}"));
        let count: u16 = take(&mut fields, "count").map_err(named)?.unwrap_or(1);
        let scene = take(&mut fields, "scene").map_err(named)?;
        let reward = take(&mut fields, "reward").map_err(named)?.unwrap_or_default();
        let goal = Goal::deserialize(serde_json::Value::Object(fields))
            .map_err(|error| D::Error::custom(format!("{text}: {error}")))?;
        Ok(GoalDef { text, count, scene, reward, goal })
    }
}

impl Goal {
    /// The kind it is.
    #[must_use]
    pub fn kind(&self) -> GoalKind {
        match self {
            Goal::Talk(_) => GoalKind::Talk,
            Goal::Pledge(_) => GoalKind::Pledge,
            Goal::Reach(_) => GoalKind::Reach,
            Goal::Kill(_) => GoalKind::Kill,
            Goal::Gather(_) => GoalKind::Gather,
            Goal::Cast(_) => GoalKind::Cast,
            Goal::Sea(_) => GoalKind::Sea,
            Goal::Land(_) => GoalKind::Land,
            Goal::Scavenge(_) => GoalKind::Scavenge,
            Goal::Waves(_) => GoalKind::Waves,
            Goal::DeadSearched(_) => GoalKind::DeadSearched,
            Goal::Dungeon(_) => GoalKind::Dungeon,
            Goal::Enter(_) => GoalKind::Enter,
            Goal::Tail(_) => GoalKind::Tail,
            Goal::Buy(_) => GoalKind::Buy,
            Goal::Wear(_) => GoalKind::Wear,
            Goal::Ride(_) => GoalKind::Ride,
            Goal::Sail(_) => GoalKind::Sail,
            Goal::Use(_) => GoalKind::Use,
            Goal::Clear(_) => GoalKind::Clear,
        }
    }

    /// The node it is met in, where it names one.
    #[must_use]
    pub fn node(&self) -> Option<&str> {
        match self {
            Goal::Reach(Reach { node, .. })
            | Goal::Clear(Reach { node, .. })
            | Goal::Enter(Arrival { node })
            | Goal::Tail(Tail { node, .. }) => Some(node),
            Goal::Kill(slay) => slay.node.as_deref(),
            Goal::Talk(_)
            | Goal::Pledge(_)
            | Goal::Gather(_)
            | Goal::Cast(_)
            | Goal::Sea(_)
            | Goal::Land(_)
            | Goal::Scavenge(_)
            | Goal::Waves(_)
            | Goal::DeadSearched(_)
            | Goal::Dungeon(_)
            | Goal::Buy(_)
            | Goal::Wear(_)
            | Goal::Ride(_)
            | Goal::Sail(_)
            | Goal::Use(_) => None,
        }
    }

    /// The place of its node it stands at, where it names one; a figure's are its own.
    #[must_use]
    pub fn place(&self) -> Option<&str> {
        match self {
            Goal::Reach(Reach { place, .. }) | Goal::Clear(Reach { place, .. }) => Some(place),
            Goal::Kill(slay) => slay.place.as_deref(),
            Goal::Talk(_)
            | Goal::Pledge(_)
            | Goal::Gather(_)
            | Goal::Cast(_)
            | Goal::Sea(_)
            | Goal::Land(_)
            | Goal::Scavenge(_)
            | Goal::Waves(_)
            | Goal::DeadSearched(_)
            | Goal::Dungeon(_)
            | Goal::Enter(_)
            | Goal::Tail(_)
            | Goal::Buy(_)
            | Goal::Wear(_)
            | Goal::Ride(_)
            | Goal::Sail(_)
            | Goal::Use(_) => None,
        }
    }

    /// The place a step's goal is met at: a tail's end.
    #[must_use]
    pub fn anchor(&self) -> Option<&str> {
        match self {
            Goal::Tail(Tail { to, .. }) => Some(to),
            Goal::Talk(_)
            | Goal::Pledge(_)
            | Goal::Reach(_)
            | Goal::Kill(_)
            | Goal::Gather(_)
            | Goal::Cast(_)
            | Goal::Sea(_)
            | Goal::Land(_)
            | Goal::Scavenge(_)
            | Goal::Waves(_)
            | Goal::DeadSearched(_)
            | Goal::Dungeon(_)
            | Goal::Enter(_)
            | Goal::Buy(_)
            | Goal::Wear(_)
            | Goal::Ride(_)
            | Goal::Sail(_)
            | Goal::Use(_)
            | Goal::Clear(_) => None,
        }
    }

    /// Every group of foes it stands, each by the roster's name and a rank.
    pub fn foes(&self) -> Box<dyn Iterator<Item = &(String, String)> + '_> {
        match self {
            Goal::Kill(Slay { spawn, .. }) => Box::new(spawn.iter()),
            Goal::Talk(_)
            | Goal::Pledge(_)
            | Goal::Reach(_)
            | Goal::Gather(_)
            | Goal::Cast(_)
            | Goal::Sea(_)
            | Goal::Land(_)
            | Goal::Scavenge(_)
            | Goal::Waves(_)
            | Goal::DeadSearched(_)
            | Goal::Dungeon(_)
            | Goal::Enter(_)
            | Goal::Tail(_)
            | Goal::Buy(_)
            | Goal::Wear(_)
            | Goal::Ride(_)
            | Goal::Sail(_)
            | Goal::Use(_)
            | Goal::Clear(_) => Box::new(core::iter::empty()),
        }
    }

    /// The scenes it says beside its goal's own: a figure's greeting and its line.
    #[must_use]
    pub fn lines(&self) -> Vec<&str> {
        let lines: Vec<&Option<String>> = match self {
            Goal::Tail(tail) => vec![&tail.greet, &tail.noticed],
            Goal::Talk(_)
            | Goal::Pledge(_)
            | Goal::Reach(_)
            | Goal::Kill(_)
            | Goal::Gather(_)
            | Goal::Cast(_)
            | Goal::Sea(_)
            | Goal::Land(_)
            | Goal::Scavenge(_)
            | Goal::Waves(_)
            | Goal::DeadSearched(_)
            | Goal::Dungeon(_)
            | Goal::Enter(_)
            | Goal::Buy(_)
            | Goal::Wear(_)
            | Goal::Ride(_)
            | Goal::Sail(_)
            | Goal::Use(_)
            | Goal::Clear(_) => Vec::new(),
        };
        lines.into_iter().filter_map(Option::as_deref).collect()
    }
}

impl GoalDef {
    /// The kind it is.
    #[must_use]
    pub fn kind(&self) -> GoalKind {
        self.goal.kind()
    }

    /// Whether an event meets it.
    #[must_use]
    pub fn met_by(&self, event: &Event<'_>) -> bool {
        self.goal.met_by(event)
    }
}
