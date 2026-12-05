//! What `content/quests/missions.json` says, built into the rules so the rooms and every browser read one file: each
//! mission's run, begun through a hub town's Pathway Gate, its mouth a quest place of its own laid at the gate. A
//! mission names its node, the quest place its mouth is, the landing its tile on the island lands at, the dungeon it
//! lays (its seed, the style of every block but the last, the last one's, and each block's storeys) or the land node
//! it is laid on, its fights in the order the way meets them (each a quest place and the foes it stands, by the
//! roster's names and ranks), its boss's place and type, and the notice its boss's fall gives. A house's mission names
//! its house: only that house's pledged go into its run, and the three houses' missions of one number, each id the
//! house's key and the number, are laid alike, each dressed in its own foes, boss and words.

use serde::Deserialize;
use std::sync::OnceLock;

/// A fight under ground: the quest place it stands at in the run, and its foes, each the roster's name and a rank.
/// It is fought in stages, as Destiny's are: its `foes` stand as a player comes into its room, and each of its
/// `waves` stands as the one before it falls, coming up the way from deeper in. The page says its scene `heard` as a
/// player first comes down to its storey while their story is at it and no one there fights yet (content/story/'s
/// scenes, by name); the rules read none of it.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FightDef {
    pub place: String,
    pub foes: Vec<(String, String)>,
    #[serde(default)]
    pub waves: Vec<WaveDef>,
    #[serde(default)]
    pub heard: Option<String>,
}

/// A fight's later stage: its foes, by the roster's names and ranks, and the scene the page barks as they come in
/// (`calls`), if any.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct WaveDef {
    pub foes: Vec<(String, String)>,
    #[serde(default)]
    pub calls: Option<String>,
}

/// A mission's boss: the quest place it stands at, and its roster's name; it stands alone at Boss rank. The page
/// says its scene `wakes` as a player first sees its floor while their story is at its fight, and barks `calls` each
/// time it calls its own to it (content/story/'s scenes, by name); the rules read neither. One who `escapes` is never
/// killed: beaten, his kill is paid and he runs for the ship at the run's quay, and is gone.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BossDef {
    pub place: String,
    #[serde(rename = "type")]
    pub foe: String,
    #[serde(default)]
    pub wakes: Option<String>,
    #[serde(default)]
    pub calls: Option<String>,
    #[serde(default)]
    pub escapes: bool,
}

/// The notice a boss's fall gives the player whose story is on it: its title and its line.
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NoticeDef {
    pub title: String,
    pub line: String,
}

/// One mission's run (above).
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MissionDef {
    pub id: String,
    pub name: String,
    pub node: String,
    pub mouth: String,
    /// Whether players walk it: one not yet live is laid, entered and walked in developers' test rooms alone.
    #[serde(default)]
    pub live: bool,
    /// The house whose quest it is, by its key in `content/gear/factions.json`; none for the story's.
    #[serde(default)]
    pub house: Option<String>,
    /// Where its tile on the island lands the player: its node's landing zone of that name, or the node as its own tile
    /// lands where it has none.
    pub landing: String,
    /// The land node its run is laid on, by id, where it is not under ground: its fights stand at that node's places of
    /// their names, and it lays no dungeon (no last style or storeys); its style dresses its run.
    #[serde(default)]
    pub land: Option<String>,
    /// The kind of tract of its node's forest its run is laid on, by key, where it is out in the forest: one block
    /// laid from its kind and its `seed`, the same every week, its fights standing along its trail; it lays no
    /// dungeon and names no land.
    #[serde(default)]
    pub forest: Option<String>,
    #[serde(default)]
    pub seed: u32,
    #[serde(default)]
    pub style: String,
    #[serde(default)]
    pub last: String,
    #[serde(default)]
    pub storeys: Vec<usize>,
    pub fights: Vec<FightDef>,
    pub boss: BossDef,
    pub orders: NoticeDef,
}

impl MissionDef {
    /// The quest node its run is: its node's id, then its own, as its run's room is named before its instance.
    #[must_use]
    pub fn run_node(&self) -> String {
        format!("{}--{}", self.node, self.id)
    }

    /// Whether a quest's goal is this mission's: at its mouth in its node, or in its run.
    #[must_use]
    pub fn holds(&self, goal: &crate::quests::Goal) -> bool {
        let node = goal.node();
        node == Some(self.run_node().as_str())
            || (node == Some(self.node.as_str()) && goal.place() == Some(self.mouth.as_str()))
    }

    /// Its places under ground in the order the way meets them: each fight's, then its boss's.
    pub fn places(&self) -> impl Iterator<Item = &str> {
        self.fights.iter().map(|fight| fight.place.as_str()).chain(core::iter::once(self.boss.place.as_str()))
    }
}

/// Whether players walk a quest: none of its goals is a mission's not yet live (`MissionDef::live`).
#[must_use]
pub fn live_for(quest: &crate::quests::QuestDef) -> bool {
    live_among(&missions().missions, quest)
}

/// Whether players walk a quest among `missions`: none of its goals is one's not yet live.
pub(crate) fn live_among(missions: &[MissionDef], quest: &crate::quests::QuestDef) -> bool {
    let unshipped = || missions.iter().filter(|mission| !mission.live);
    let goals = || quest.tasks.iter().flat_map(|task| &task.goals);
    !goals().any(|goal| unshipped().any(|mission| mission.holds(&goal.goal)))
}

/// A house's mission's number: its id past its house's key and a dash, from 1, spelled one way.
fn numbered(mission: &MissionDef) -> Option<u8> {
    let spelled = mission.id.strip_prefix(mission.house.as_deref()?)?.strip_prefix('-')?;
    spelled.parse::<u8>().ok().filter(|number| *number > 0 && number.to_string() == spelled)
}

/// What keeps a house's mission from the rules: a house of none, an id not the house's key and a number, or a run
/// laid otherwise than an earlier house's mission of that number.
fn house_problem(mission: &MissionDef, house: &str, before: &[MissionDef]) -> Option<String> {
    let id = &mission.id;
    if crate::factions::factions().factions.iter().all(|faction| faction.key != house) || numbered(mission).is_none() {
        return Some(format!("{id}: its house is none, or its id is not the house's key and a number"));
    }
    let laid = |other: &MissionDef| {
        (other.seed, other.style.clone(), other.last.clone(), other.storeys.clone(), other.forest.clone())
    };
    let unlike = before
        .iter()
        .find(|other| other.house.is_some() && numbered(other) == numbered(mission))
        .is_some_and(|other| laid(other) != laid(mission));
    unlike.then(|| format!("{id}: laid otherwise than another house's mission of its number"))
}

/// The file as it reads.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MissionsDef {
    pub missions: Vec<MissionDef>,
}

impl MissionsDef {
    /// What in the file the rules cannot keep, each said in a line; none when all is well. A mission under ground lays
    /// a block for each fight and one for its boss, each of one storey or more; one on land names its land and its
    /// mouth's style, and lays none; one out in the forest names its tract's kind, and lays none, names no land and no
    /// style.
    #[must_use]
    pub fn problems(&self) -> Vec<String> {
        let mut problems = Vec::new();
        for (at, mission) in self.missions.iter().enumerate() {
            let id = &mission.id;
            if id.is_empty() || self.missions[..at].iter().any(|other| other.id == *id) {
                problems.push(format!("mission {at}'s id is empty or another's"));
            }
            let under_ground = mission.land.is_none() && mission.forest.is_none();
            if under_ground && (mission.storeys.len() != mission.fights.len() + 1 || mission.storeys.contains(&0)) {
                problems.push(format!("{id}: a block for each fight and the boss, each a storey or more"));
            }
            let unlaid = |land: &String| land.is_empty() || !mission.storeys.is_empty() || mission.style.is_empty();
            if mission.land.as_ref().is_some_and(unlaid) {
                problems.push(format!("{id}: its land is unnamed, its mouth has no style, or it lays storeys too"));
            }
            let astray = |kind: &String| {
                kind.is_empty()
                    || mission.land.is_some()
                    || !mission.storeys.is_empty()
                    || !(mission.style.is_empty() && mission.last.is_empty())
            };
            if mission.forest.as_ref().is_some_and(astray) {
                problems.push(format!("{id}: its tract is unnamed, or it names land, storeys or a style too"));
            }
            let places: Vec<&str> = mission.places().collect();
            if places.iter().enumerate().any(|(at, place)| place.is_empty() || places[..at].contains(place)) {
                problems.push(format!("{id}: a place is empty or another's"));
            }
            let empty = |fight: &FightDef| fight.foes.is_empty() || fight.waves.iter().any(|wave| wave.foes.is_empty());
            if mission.mouth.is_empty() || mission.fights.iter().any(empty) {
                problems.push(format!("{id}: its mouth is unnamed, or a fight or a stage of one stands no one"));
            }
            // Mouths laid at one gate are told apart by name alone, so entering one run meets no goal of another's.
            let mouthed = |other: &MissionDef| other.node == mission.node && other.mouth == mission.mouth;
            if self.missions[..at].iter().any(mouthed) {
                problems.push(format!("{id}: its mouth is another mission's of its node"));
            }
            if let Some(house) = &mission.house {
                problems.extend(house_problem(mission, house, &self.missions[..at]));
            }
        }
        problems
    }
}

/// The file's missions, read once.
///
/// # Panics
///
/// When the file does not read: its test says it does.
#[must_use]
pub fn missions() -> &'static MissionsDef {
    static READ: OnceLock<MissionsDef> = OnceLock::new();
    READ.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/quests/missions.json"))
            .expect("content/quests/missions.json reads: its test says so")
    })
}

/// A mission by its id.
#[must_use]
pub fn mission(id: &str) -> Option<&'static MissionDef> {
    missions().missions.iter().find(|mission| mission.id == id)
}

/// The missions begun from a node, in the file's order, which numbers their mouths.
pub fn of_node(node: &str) -> impl Iterator<Item = &'static MissionDef> + '_ {
    missions().missions.iter().filter(move |mission| mission.node == node)
}

#[cfg(test)]
mod tests {
    use super::{mission, missions, of_node};

    #[test]
    fn the_missions_file_reads_and_keeps_to_what_the_rules_lay() {
        assert_eq!(missions().problems(), Vec::<String>::new());
        let first = mission("mission-1").expect("the first mission");
        assert_eq!(first.run_node(), "underbough--mission-1");
        assert_eq!((first.fights.len(), first.storeys.len()), (4, 5), "four fights before the boss, a block each");
        let second = mission("mission-2").expect("the second mission");
        assert_eq!((second.land.as_deref(), second.fights.len()), (Some("tollhaven"), 4), "four fights in a harbour");
        assert!(second.storeys.is_empty(), "laid on land, it lays no storeys");
        assert!(first.live && second.live, "every player walks the story's first two");
        assert_eq!(of_node("saltgrass-downs").count(), 0);
        assert_eq!(of_node("underbough").count(), 11, "the story's two and the houses' nine, all begun at its gate");
        assert_eq!(of_node("underbough").filter(|mission| mission.house.is_some()).count(), 9, "three a house");
    }

    #[test]
    fn a_houses_mission_names_a_house_its_id_is_the_houses_and_one_of_its_number_is_laid_alike() {
        let file = |missions: Vec<super::MissionDef>| super::MissionsDef { missions }.problems().len();
        let (storm, lamp) = (mission("stormcallers-1").unwrap().clone(), mission("lamplighters-1").unwrap().clone());
        assert_eq!(file(vec![storm.clone(), lamp.clone()]), 0);
        let mut unlaid = lamp.clone();
        unlaid.seed += 1;
        assert_eq!(file(vec![storm.clone(), unlaid]), 1, "laid otherwise than the Stormcallers' first");
        let mut second = lamp.clone();
        (second.id, second.seed) = ("lamplighters-2".to_owned(), lamp.seed + 1);
        assert_eq!(file(vec![storm.clone(), second]), 0, "a mission of another number is laid its own way");
        let mut nobody = storm.clone();
        (nobody.id, nobody.house) = ("tithe-1".to_owned(), Some("tithe".to_owned()));
        assert_eq!(file(vec![nobody]), 1, "a house of none");
        for id in ["lamplighters-1", "stormcallers-first", "stormcallers-01", "stormcallers-+1", "stormcallers-0"] {
            let mut misnamed = storm.clone();
            misnamed.id = id.to_owned();
            assert_eq!(file(vec![misnamed]), 1, "{id} is not the house's key and a number");
        }
    }

    #[test]
    fn a_goal_at_underboughs_own_pathway_gate_is_no_missions_and_a_mouth_twice_is_refused() {
        use crate::quest_goals::{Goal, Reach};
        let at = |place: &str| Goal::Reach(Reach { node: "underbough".to_owned(), place: place.to_owned() });
        let town = at("Pathway Gate");
        assert!(missions().missions.iter().all(|mission| !mission.holds(&town)), "the town's gate is the town's alone");
        let mouth = at("The cave mouth");
        let holding: Vec<&str> =
            missions().missions.iter().filter(|it| it.holds(&mouth)).map(|it| it.id.as_str()).collect();
        assert_eq!(holding, ["mission-1"], "a mouth is its own mission's alone");
        let (storm, mut lamp) =
            (mission("stormcallers-1").unwrap().clone(), mission("lamplighters-1").unwrap().clone());
        lamp.mouth.clone_from(&storm.mouth);
        assert_eq!(
            super::MissionsDef { missions: vec![storm, lamp] }.problems().len(),
            1,
            "one gate, two mouths alike"
        );
    }

    #[test]
    fn a_mission_with_a_block_short_or_a_place_twice_is_refused() {
        let mut file = super::MissionsDef { missions: vec![mission("mission-1").unwrap().clone()] };
        file.missions[0].storeys.pop();
        file.missions[0].boss.place = file.missions[0].fights[0].place.clone();
        assert_eq!(file.problems().len(), 2, "{:?}", file.problems());
    }

    #[test]
    fn a_mission_on_land_with_no_style_for_its_mouth_is_refused() {
        let mut file = super::MissionsDef { missions: vec![mission("mission-2").unwrap().clone()] };
        assert!(file.problems().is_empty(), "{:?}", file.problems());
        file.missions[0].style.clear();
        assert_eq!(file.problems().len(), 1, "{:?}", file.problems());
    }
}
