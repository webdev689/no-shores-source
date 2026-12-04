//! The Test Ground's life skills: its course's nodes, each worked by the skill it names, a skill set at any level by a
//! grant, and the nodes worked stood again.

use crate::asks::Asked;
use crate::gather::MaterialNode;
use crate::gather::act_tests::{stand, work, xp};
use crate::{Grant, Room};
use gear::skills::{LEVEL_MOST, Skill, level, xp_for};

#[test]
fn the_courses_nodes_are_a_tree_a_rock_a_patch_and_a_pond_each_worked_by_the_skill_it_names() {
    let course: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/testground/course.json")).expect("the course reads");
    let nodes = course["resources"].as_array().expect("its nodes");
    let named: Vec<&str> = nodes.iter().map(|node| node["skill"].as_str().expect("a skill named")).collect();
    assert_eq!(named, ["forestry", "quarrying", "gathering", "fishing"]);
    for node in nodes {
        let resource = u8::try_from(node["resource"].as_u64().expect("a resource")).expect("a resource's number");
        let skill = MaterialNode::of_resource([0.0; 3], resource).skill;
        assert_eq!(skill.name().to_lowercase(), node["skill"].as_str().unwrap_or_default(), "{node}");
    }
}

#[test]
fn a_skill_is_set_at_any_level_its_xp_the_least_that_level_takes() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    for (skill, wanted) in Skill::ALL.into_iter().zip([0, 37, 100, 250]) {
        room.answer(player, Asked::Grant(Grant::SkillLevel { skill, level: wanted }));
        assert_eq!(room.player(player).expect("in").answer, 0);
        let shown = wanted.min(LEVEL_MOST);
        assert_eq!(xp(&room, player, skill), xp_for(shown), "{skill:?}");
        assert_eq!(level(xp(&room, player, skill)), shown, "{skill:?} at {wanted}, no higher than the most");
    }
    room.answer(player, Asked::Grant(Grant::SkillLevel { skill: Skill::Gathering, level: 3 }));
    assert_eq!(xp(&room, player, Skill::Gathering), xp_for(3), "and set lower again");
}

#[test]
fn the_nodes_worked_stand_again_to_work_once_more() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.furnish(None, vec![MaterialNode::of_resource([0.0, 1.5, 0.0], 1)]);
    let player = room.join().expect("a room with space");
    stand(&mut room, player, [0.0, 0.0]);
    assert_eq!(work(&mut room, player, 0, true), 0, "the rock quarried");
    assert_ne!(work(&mut room, player, 0, true), 0, "and spent");
    room.answer(player, Asked::Grant(Grant::NodesBack));
    assert_eq!(room.player(player).expect("in").answer, 0);
    assert_eq!(work(&mut room, player, 0, true), 0, "stood again, quarried once more");
}
