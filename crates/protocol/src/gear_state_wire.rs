//! A player's own gear on the wire: written for them alone whenever it changes.

use crate::gear_wire::{NO_FRAGMENT, item_offset};
use crate::messages;
use flatbuffers::FlatBufferBuilder;
use room::{PlayerId, Room};

/// A node's picture on the gear message where it is a piece of an island's dressing, not a pile.
pub const NO_PICTURE: u8 = 255;

/// A player's own gear, as the room sends it to them alone; none for a player the room does not hold.
#[must_use]
pub fn gear_bytes(room: &Room, player: PlayerId) -> Option<Vec<u8>> {
    let found = room.player(player)?;
    let character = &found.character;
    let held = &character.materials;
    let mut builder = FlatBufferBuilder::new();
    let scavenged = builder.create_vector(&room.scavenged(player));
    let items: Vec<_> = character.items.values().map(|(item, at)| item_offset(&mut builder, item, *at, 0)).collect();
    let emblems: Vec<u16> = character.emblems.iter().filter_map(|id| gear::emblems::number_of(id)).collect();
    let emblems_sold = if room.in_social_space(player) { gear::emblems::sold_on(room.day()) } else { Vec::new() };
    let items = Some(builder.create_vector(&items));
    let vestiges: Vec<_> = character
        .vestiges
        .values()
        .map(|(vestige, vaulted)| {
            let args = messages::GearVestigeArgs {
                id: vestige.id,
                rarity: vestige.rarity as u8,
                slot: vestige.slot as u8,
                level: vestige.level,
                vaulted: *vaulted,
                source: vestige.source as u8,
            };
            messages::GearVestige::create(&mut builder, &args)
        })
        .collect();
    let vestiges = Some(builder.create_vector(&vestiges));
    let drops = Some(crate::drops_wire::drops_offset(&mut builder, room, player));
    let stocks = [held.weapon_fragments, held.armor_fragments, held.weapon_essence, held.armor_essence, held.fruit];
    let nodes: Vec<f64> = room.nodes_for(player).flat_map(|(index, node)| node_numbers(index, node)).collect();
    let (to_next, to_next_needs) = character.to_next();
    let arms: Vec<u32> = room::arms_allowed(character).into_iter().map(combat::Arms::code).collect();
    let arts = gear::arts::arts().arts.iter();
    let cores: Vec<u8> = arts.flat_map(|art| character.core_of(art.id)).map(|set| set.unwrap_or(NO_FRAGMENT)).collect();
    let casting = found.casting;
    let ship = Some(crate::ship_wire::ship_offset(&mut builder, character, room.recruiting_at(player)));
    let more = crate::standing_wire::standing_of(&mut builder, room, player, character);
    let furniture: Vec<u16> = gear::furniture::catalogue().iter().map(|piece| character.owned(&piece.id)).collect();
    let furniture = Some(builder.create_vector(&furniture));
    let unique_places = gear::furniture::uniques().iter().enumerate();
    let found_uniques = unique_places.filter(|(_, unique)| character.uniques.contains(&unique.id));
    let uniques: Vec<u16> = found_uniques.filter_map(|(place, _)| u16::try_from(place).ok()).collect();
    let uniques = Some(builder.create_vector(&uniques));
    // In a patrol, its entrances: x, y, the ground's height, the yaw and the model, each.
    let dungeons: Vec<f64> = room
        .entrances()
        .iter()
        .flat_map(|entrance| [entrance.at[0], entrance.at[1], entrance.at[2], entrance.yaw, entrance.model as f64])
        .collect();
    let dungeons = (!dungeons.is_empty()).then(|| builder.create_vector(&dungeons));
    let quests = crate::quest_wire::quests_of(&mut builder, room, player, character);
    let (today, this_week) = (&character.activity.today, &character.activity.this_week);
    let cleared: Vec<u8> = gear::Difficulty::ALL
        .into_iter()
        .enumerate()
        .filter(|(_, tier)| today.cleared.contains(tier))
        .filter_map(|(number, _)| u8::try_from(number).ok())
        .collect();
    let cleared = Some(builder.create_vector(&cleared));
    let bounties = crate::bounty_wire::bounties_of(&mut builder, character, room.day());
    let (bounty_xp, bounty_aurem) = gear::bounties::bounty_pay(character.level(), 1);
    let (dive, island_lamps) =
        crate::passage_wire::passages_of(&mut builder, character, (room.day(), gear::clock::week_of(room.minute)));
    let atheric_bounties = crate::atheric_wire::atheric_bounties_of(&mut builder, character);
    let (chests_opened, chests_total) = room.chests_counted(player);
    let titles: Vec<u8> = character.titles.iter().filter_map(|id| gear::triumphs::number_of(id)).collect();
    let titles = Some(builder.create_vector(&titles));
    let triumphs: Vec<u32> = gear::triumphs::triumphs().map(|triumph| character.progress(triumph)).collect();
    let triumphs = Some(builder.create_vector(&triumphs));
    let collected: Vec<_> = character.collected.iter().map(|key| builder.create_string(key)).collect();
    let collected = Some(builder.create_vector(&collected));
    let full = builder.create_vector(&room.full_of(player));
    let skill_xp = builder.create_vector(&character.skills);
    let catches = &character.catches;
    let (fish, fish_biggest) = (builder.create_vector(&catches.counts), builder.create_vector(&catches.biggest));
    let rod_skins: Vec<u16> = catches.skins.iter().filter_map(|id| gear::angler::skin_number(id)).collect();
    let rod_skins = builder.create_vector(&rod_skins);
    let args = messages::GearArgs {
        xp: character.xp,
        level: character.level(),
        prestige: character.prestige(),
        defense: character.defense(),
        aurem: held.aurem,
        stocks: Some(builder.create_vector(&stocks)),
        resources: Some(builder.create_vector(&held.resources)),
        items,
        vestiges,
        drops,
        spent: Some(builder.create_vector(&found.spent.iter().map(|&(node, _)| node).collect::<Vec<u8>>())),
        at_mage: room.at_mage(player),
        answer: found.answer,
        identified: found.identified,
        answered: found.answered,
        nodes: Some(builder.create_vector(&nodes)),
        wares: Some(more.wares),
        trim: Some(builder.create_vector(&found.trim.to_floats())),
        to_next,
        to_next_needs,
        fruit_growing: character.fruit_growing().unwrap_or(-1.0),
        arms: Some(builder.create_vector(&arms)),
        emblems: Some(builder.create_vector(&emblems)),
        emblem: gear::emblems::number_of(&character.emblem).unwrap_or_default(),
        emblems_sold: Some(builder.create_vector(&emblems_sold)),
        // A room without Arts, or a player with none worn, says none is worn (0 is no Art's number).
        art: if room.arts_on() { character.worn_art().map_or(0, |art| art.id) } else { 0 },
        cores: Some(builder.create_vector(&cores)),
        anima: if room.arts_on() { casting.anima } else { 0.0 },
        tenets: Some(builder.create_vector(&if room.arts_on() { casting.tenets } else { [0.0; 2] })),
        ammo: character.shots(),
        ammo_most: character.ammo_most().unwrap_or(0),
        ammo_share: f64::from(character.ammo) / f64::from(gear::ammo::AMMO_FULL),
        ship,
        pledge: character.allegiance.pledge,
        reputation: Some(more.reputation),
        packages: Some(more.packages),
        art_levels: Some(more.art_levels),
        art_xp: Some(more.art_xp),
        art_owned: Some(more.art_owned),
        cosmetics: Some(more.cosmetics),
        dye: crate::standing_wire::number_of_worn(&character.cosmetics.dye),
        coat: crate::standing_wire::number_of_worn(character.coat_worn().unwrap_or_default()),
        barding: crate::standing_wire::number_of_worn(&character.cosmetics.barding),
        cosmetics_sold: Some(more.cosmetics_sold),
        shapes: held.shapes,
        shape_place: more.shape_place,
        shape_wares: Some(more.shape_wares),
        faction_wares: Some(more.faction_wares),
        day: u32::try_from(room.day()).unwrap_or(u32::MAX),
        quest: quests.quest,
        quest_task: quests.task,
        quest_offered: quests.offered,
        quest_counts: Some(quests.counts),
        quests_done: Some(quests.done),
        arts_earned: Some(quests.earned),
        fragment_choices: Some(quests.choices),
        quest_at: Some(quests.at),
        quest_clock: quests.clock,
        quest_fails: Some(quests.fails),
        quest_points: Some(quests.points),
        quest_figures: Some(quests.figures),
        quest_ward: Some(quests.ward),
        quest_horde: Some(quests.horde),
        claimed: found.claimed,
        scavenged: Some(scavenged),
        dungeons,
        prologue_done: character.story.prologue,
        activity_day: u32::try_from(today.day).unwrap_or(u32::MAX),
        cleared,
        activity_week: u32::try_from(this_week.week).unwrap_or(u32::MAX),
        week_elite: this_week.elite,
        week_abyss: this_week.abyss,
        boon: this_week.boon,
        bounties: Some(bounties),
        bounty_xp,
        bounty_aurem,
        mail: Some(crate::mail_wire::mail_offset(&mut builder, character)),
        lore: Some(crate::lore_wire::found_of(&mut builder, room, player)),
        lore_here: Some(crate::lore_wire::here_of(&mut builder, room, player)),
        recharge: room.recharge_times(),
        next_id: character.id_to_take(),
        elite_playlist_taken: today.elite_playlist,
        abyss_playlist_taken: today.abyss_playlist,
        elite_playlist_clears: this_week.elite_playlist,
        abyss_playlist_clears: this_week.abyss_playlist,
        chests: Some(crate::finds_wire::chests_of(&mut builder, room, player)),
        searchables: Some(crate::finds_wire::searchables_of(&mut builder, room, player)),
        opened: room.last_opened(player),
        dive,
        island_lamps,
        atheric_bounties,
        chests_opened: u16::try_from(chests_opened).unwrap_or(u16::MAX),
        chests_total: u16::try_from(chests_total).unwrap_or(u16::MAX),
        titles,
        title: gear::triumphs::number_of(&character.title).map_or(0, |number| number.saturating_add(1)),
        triumphs,
        collected,
        boxes_taken: character.boxes_taken,
        furniture,
        uniques,
        full: Some(full),
        skill_xp: Some(skill_xp),
        trek: crate::forest_wire::trek_of(&mut builder, character),
        forest_quest: crate::forest_wire::forest_quest_of(&mut builder, character),
        fish: Some(fish),
        fish_biggest: Some(fish_biggest),
        rod_skin: catches.rod_skin,
        rod_skins: Some(rod_skins),
        ..Default::default()
    };
    let args = crate::field_wire::with_patrol(&mut builder, room, found.patrol, args);
    let args = crate::quest_wire::with_story(&mut builder, room, player, args);
    let gear = messages::Gear::create(&mut builder, &args);
    let message =
        messages::FromRoom::create(&mut builder, &messages::FromRoomArgs { gear: Some(gear), ..Default::default() });
    builder.finish(message, None);
    Some(builder.finished_data().to_vec())
}

#[cfg(test)]
#[path = "title_wire_tests.rs"]
mod title_wire_tests;

#[cfg(test)]
#[path = "furniture_wire_tests.rs"]
mod furniture_wire_tests;

/// A node standing for its player as the gear message carries it: its number, x, y, the resource its pile pictures
/// (`NO_PICTURE` for none), its skill's number, its placement in its island's plan (-1 for none), and its foot's height
/// (a pond's or a pool's its water's), which a reach is judged to and a float lies on.
fn node_numbers(index: u8, node: &room::gather::MaterialNode) -> [f64; 7] {
    let (picture, placement) = match node.look {
        room::gather::Look::Picture(resource) => (f64::from(resource), -1.0),
        room::gather::Look::Placement(placement) => (f64::from(NO_PICTURE), f64::from(placement)),
        room::gather::Look::Water(_) => (f64::from(NO_PICTURE), -1.0),
    };
    [f64::from(index), node.x, node.y, picture, f64::from(node.skill as u8), placement, node.z]
}
