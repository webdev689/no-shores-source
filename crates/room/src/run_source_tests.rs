//! Each dungeon's room gives its drops from its own content, which their looks follow: a patrol's dungeon a dungeon's,
//! an Elite Dungeon an Elite Dungeon's at Normal and Elite and an Abyss Dungeon's at Abyss, a sea island's a sea
//! dungeon's; and every other room the world's.

use super::*;
use crate::PlayerId;
use combat::Action;
use gear::Source;

/// A Friday's 09:00 UTC: day 20,778, in week 2,968, whose Abyss Dungeon is the Saltworm Warrens.
const FRIDAY_NINE: u64 = 29_919_420;

#[test]
fn each_dungeons_room_gives_from_its_own_content() {
    let run = |of: RunOf, tier| Room::dungeon_run(&of, tier, FRIDAY_NINE).expect("a run").source;
    let elite = |place: &str| RunOf::Elite { place: place.into() };
    let patrol = RunOf::Patrol { patrol: "saltgrass-downs".into(), number: 1 };
    let sea = RunOf::Sea { seed: 7, style: "crypt".into(), continent: "continent-4".into() };
    assert_eq!(run(patrol.clone(), Difficulty::Normal), Source::Dungeon);
    assert_eq!(run(patrol, Difficulty::Abyss), Source::Dungeon, "a patrol's dungeon at any tier");
    assert_eq!(run(elite("krakens-grotto"), Difficulty::Normal), Source::Elite);
    assert_eq!(run(elite("saltworm-warrens"), Difficulty::Abyss), Source::Abyss, "the week's Abyss Dungeon");
    let playlist = |foes_at| RunOf::Playlist { place: "pearl-tomb".into(), foes_at };
    assert_eq!(run(playlist(22), Difficulty::Elite), Source::Elite, "the Elite Playlist");
    assert_eq!(run(playlist(23), Difficulty::Abyss), Source::Abyss, "the Abyss Playlist");
    assert_eq!(run(sea.clone(), Difficulty::Normal), Source::Sea);
    assert_eq!(run(sea, Difficulty::Elite), Source::Sea);
    assert_eq!(Room::dungeon("saltgrass-downs", 0, None).expect("shared").source, Source::Dungeon);
}

#[test]
fn a_patrols_dungeons_foes_drop_their_zones_dyes_as_its_own_do_and_no_other_dungeons() {
    // The owner, asked whether foes inside the Saltgrass Downs' six dungeons count for Pale Gold: "Its dungeons too".
    let patrol = |number| RunOf::Patrol { patrol: "saltgrass-downs".into(), number };
    let run = |of: RunOf| Room::dungeon_run(&of, Difficulty::Normal, FRIDAY_NINE).expect("a run");
    assert_eq!(run(patrol(1)).felled_zone(), Some("saltgrass-downs"), "a run of the Downs' dungeon");
    let shared = Room::dungeon("saltgrass-downs", 0, None).expect("shared");
    assert_eq!(shared.felled_zone(), Some("saltgrass-downs"), "the Downs' dungeon's shared room");
    assert_eq!(
        run(RunOf::Elite { place: "krakens-grotto".into() }).felled_zone(),
        None,
        "an Elite Dungeon is no zone's"
    );
}

#[test]
fn an_elite_dungeons_clear_lays_its_vestiges_and_items_from_its_content() {
    let mut paid = (0, 0);
    for place in ["krakens-grotto", "pearl-tomb", "cinder-deep", "hollow-crypt", "barrow-halls", "coral-halls"] {
        let mut room =
            Room::dungeon_run(&RunOf::Elite { place: place.into() }, Difficulty::Normal, FRIDAY_NINE).expect(place);
        let mut character = gear::Character::starting();
        character.story.prologue = true;
        let player: PlayerId = room.join().expect("a room with space");
        assert!(room.restore_character(player, &character.to_json()));
        // Its Boss stands only once its seals are broken.
        for seal in &mut room.encounters.as_mut().expect("its encounters").seals {
            seal.state = crate::encounters::SealState::Broken;
        }
        room.tick();
        for id in room.garrison[0].standing.clone() {
            let found = room.foes.get_mut(&id).expect("standing");
            (found.fighter.health, found.fighter.action) = (0.0, Action::Dead { elapsed: 0 });
        }
        room.tick();
        let lying: Vec<&gear::Vestige> = room
            .drops
            .iter()
            .filter_map(|drop| match &drop.what {
                crate::Dropped::Vestige(vestige) if drop.player == player => Some(vestige),
                _ => None,
            })
            .collect();
        assert!(lying.iter().all(|vestige| vestige.source == Source::Elite), "{place}");
        let rolled: Vec<&gear::Item> = (room.drops.iter())
            .filter_map(|drop| match &drop.what {
                crate::Dropped::Item(item, _) if drop.player == player && item.named.is_none() => Some(item),
                _ => None,
            })
            .collect();
        assert!(rolled.iter().all(|item| item.source == Source::Elite), "{place}");
        paid = (paid.0 + lying.len(), paid.1 + rolled.len());
    }
    assert!(paid.0 > 0 && paid.1 > 0, "the clears laid Vestiges and items: {paid:?}");
}

#[test]
fn a_runs_cache_finds_its_contents_dyes_by_the_rooms_own_rolls() {
    use std::collections::BTreeSet;
    let dyes = |ids: &[&str]| ids.iter().map(|id| (*id).to_owned()).collect::<BTreeSet<String>>();
    // Across the room's seeds, each run's cache finds its own content's dyes and no other's.
    let found = |of: RunOf, tier| {
        let mut room = Room::dungeon_run(&of, tier, FRIDAY_NINE).expect("a run");
        let player: PlayerId = room.join().expect("a room with space");
        let mut found = BTreeSet::new();
        for seed in 0..400 {
            room.seed = seed;
            room.players.get_mut(&player).expect("joined").character = gear::Character::starting();
            found.extend(room.find_run_dyes(player));
        }
        found
    };
    let patrol = RunOf::Patrol { patrol: "saltgrass-downs".into(), number: 1 };
    assert_eq!(found(patrol, Difficulty::Normal), dyes(&["saltmere_sand"]), "a patrol's dungeon");
    let elite = |place: &str| RunOf::Elite { place: place.into() };
    let at_normal = found(elite("krakens-grotto"), Difficulty::Normal);
    assert_eq!(at_normal, dyes(&["brine_white", "saltmere_sand"]), "an Elite Dungeon at Normal");
    let week = found(elite("saltworm-warrens"), Difficulty::Abyss);
    assert_eq!(week, dyes(&["ink_black", "saltmere_sand"]), "the week's Abyss Dungeon");
}
