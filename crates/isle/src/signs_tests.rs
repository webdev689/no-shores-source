//! What an island shows from the sea and keeps for a raider: the Grey Tithe's flag and camp smoke over an isle, a
//! storehouse's walled yard with its beacon and hoard, a cove's reef wreck, and the place a chart's cache is buried.

use super::{CLIMATES, plan, seed_of};
use crate::catalog::{Role, catalog};
use crate::yard::{self, YARD_HALF_M, YARD_PAD_M};
use crate::{Kind, Plan};
use movement::Terrain;

fn named(plan: &Plan, name: &str) -> Vec<[f64; 3]> {
    let module = catalog().number(name).unwrap_or_else(|| panic!("{name} is no module"));
    plan.placements.iter().filter(|placement| placement.module == module).map(|placement| placement.at).collect()
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

#[test]
fn an_isle_flies_the_tithes_flag_by_its_camps_fire_and_a_cove_shows_neither() {
    for seed in [seed_of(Kind::Ruin, 0), seed_of(Kind::Quarry, 0), seed_of(Kind::Cove, 0)] {
        let plan = plan(seed, "woodland");
        let (flags, fires) = (named(&plan, "common.sign.flagpole"), named(&plan, "common.camp.fire"));
        if plan.kind == Kind::Cove {
            assert!(flags.is_empty() && fires.is_empty(), "{seed}: a cove is nobody's");
            continue;
        }
        let camp = plan.sites.camp.expect("an isle's camp");
        assert_eq!(flags.len(), 1, "{seed}");
        assert_eq!(fires.len(), 1, "{seed}");
        assert!(apart([fires[0][0], fires[0][1]], camp) < 1e-9, "{seed}: the smoke rises from the camp");
        let pole = [flags[0][0], flags[0][1]];
        assert!((8.0..11.0).contains(&apart(pole, camp)), "{seed}: the flag stands by the camp's palisade");
        assert!(plan.ground.height_at(pole[0], pole[1]) > 0.5, "{seed}: the flag stands on land");
    }
}

#[test]
fn a_storehouse_is_a_walled_yard_on_its_hill_its_gate_facing_the_landing() {
    for climate in CLIMATES {
        for seed in [seed_of(Kind::Storehouse, 0), seed_of(Kind::Storehouse, 900)] {
            let plan = plan(seed, climate);
            let yard = plan.sites.yard.expect("a storehouse's yard");
            assert_eq!(
                named(&plan, "common.storehouse.wall").len(),
                19,
                "{seed} {climate}: five runs a side, but the gate"
            );
            for name in ["gate", "hall", "hoard", "tower"] {
                assert_eq!(named(&plan, &format!("common.storehouse.{name}")).len(), 1, "{seed} {climate}: {name}");
            }
            assert_eq!(named(&plan, "common.sign.flagpole").len(), 1, "{seed} {climate}: its flag");
            assert_eq!(named(&plan, "common.storehouse.crates").len(), yard::CRATES.len());
            assert_eq!(named(&plan, "common.storehouse.barrels").len(), yard::BARRELS.len());
            // The gate looks down to the strand the ship lands at.
            let beach = crate::shape::way(plan.shape.landing);
            let beach =
                [beach[0] * plan.shape.edge(plan.shape.landing), beach[1] * plan.shape.edge(plan.shape.landing)];
            let toward = crate::shape::bearing_of([beach[0] - yard.at[0], beach[1] - yard.at[1]]);
            assert!(crate::shape::apart(toward, yard.facing) < 1e-9, "{seed} {climate}");
            assert!(apart(plan.sites.door.at, yard.gate()) < 1e-9, "{seed} {climate}: its way in is the gate");
            // Levelled: every corner of the walls stands on the pad's one level.
            let level = plan.ground.height_at(yard.at[0], yard.at[1]);
            for corner in [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]] {
                let [x, y] = yard.point([corner[0] * YARD_HALF_M, corner[1] * YARD_HALF_M]);
                assert!((plan.ground.height_at(x, y) - level).abs() < 0.6, "{seed} {climate}: a corner off the pad");
            }
            assert!(level > 3.0, "{seed} {climate}: the yard stands {level} m up");
            let hoard = plan.sites.hoard.expect("its hoard");
            assert!(apart(hoard, yard.point(yard::HALL.0)) < 4.0, "{seed} {climate}: the hoard is in the storehouse");
            assert_eq!(plan.sites.guards, yard.posts(), "{seed} {climate}: the gate, the yard and the beacon");
            assert_eq!(plan.sites.camp, Some(yard.point(yard::FIRE)), "{seed} {climate}: its fire in the yard");
        }
    }
}

#[test]
fn nothing_but_the_yards_own_stands_in_it_and_no_node_or_cache_lies_within() {
    for seed in (0..4_000).filter(|&seed| Kind::of(seed) == Kind::Storehouse).take(12) {
        let plan = plan(seed, "rainforest");
        let yard = plan.sites.yard.expect("a yard");
        let own = |role: Role| matches!(role, Role::Storehouse | Role::Sign | Role::Camp);
        for placement in &plan.placements {
            let role = catalog().module(placement.module).role;
            let off = apart([placement.at[0], placement.at[1]], yard.at);
            assert!(own(role) || off > YARD_PAD_M - 1e-9, "{seed}: a {role:?} in the yard, {off} m in");
        }
        assert!(plan.sites.nodes.iter().all(|&node| apart(node, yard.at) > YARD_PAD_M), "{seed}: a node in the yard");
        assert!(apart(plan.sites.cache, yard.at) > YARD_PAD_M, "{seed}: a cache in the yard");
    }
}

#[test]
fn one_cove_in_four_has_a_wreck_on_its_reef_waded_to_in_the_shallows() {
    let coves: Vec<u64> = (0..200).filter(|&seed| Kind::of(seed) == Kind::Cove).take(64).collect();
    let mut reefed = 0;
    for &seed in &coves {
        let plan = plan(seed, "savanna");
        let reefs: Vec<_> = plan.sites.wrecks.iter().filter(|wreck| wreck.reef).collect();
        assert!(reefs.len() <= 1, "{seed}");
        let Some(reef) = reefs.first() else { continue };
        reefed += 1;
        assert!(plan.sites.wrecks.last().is_some_and(|last| last.reef), "{seed}: the reef's comes after the strand's");
        let ground = plan.ground.height_at(reef.at[0], reef.at[1]);
        assert!((-1.6..-0.3).contains(&ground), "{seed}: the reef lies under {ground} m of water");
        assert!(reach::inside(&plan.ring, reef.at[0], reef.at[1]), "{seed}: out of wading reach");
        assert_eq!(
            named(&plan, "common.wreck.reef"),
            vec![[reef.at[0], reef.at[1], named(&plan, "common.wreck.reef")[0][2]]]
        );
    }
    assert!((7..26).contains(&reefed), "{reefed} reefs in {} coves", coves.len());
    let isles = (0..2_000).filter(|&seed| Kind::of(seed).is_isle()).take(20);
    assert!(isles.into_iter().all(|seed| plan(seed, "savanna").sites.wrecks.iter().all(|wreck| !wreck.reef)));
}

#[test]
fn every_island_keeps_a_place_for_a_cache_on_its_land_and_its_mound_stands_there() {
    for climate in ["woodland", "desert", "rainforest", "tundra"] {
        for seed in [0, 1, 2, 3, seed_of(Kind::Ruin, 0), seed_of(Kind::Quarry, 0), seed_of(Kind::Storehouse, 0)] {
            let plan = plan(seed, climate);
            let cache = plan.sites.cache;
            assert!(plan.ground.height_at(cache[0], cache[1]) > 0.5, "{seed} {climate}: a cache in the sea");
            assert!(reach::inside(&plan.ring, cache[0], cache[1]), "{seed} {climate}");
            let sites = &plan.sites;
            let places = sites.spawns.iter().chain([&sites.door.at]).chain(&sites.nodes).chain(sites.camp.iter());
            assert!(places.chain(sites.wrecks.iter().map(|wreck| &wreck.at)).all(|&place| apart(place, cache) > 15.0));
            let blocked = plan.blocks.iter().any(|block| {
                cache[0] > block.min_x - 1.0
                    && cache[0] < block.max_x + 1.0
                    && cache[1] > block.min_y - 1.0
                    && cache[1] < block.max_y + 1.0
            });
            assert!(!blocked, "{seed} {climate}: something solid on the cache");
            let mound = plan.mound().expect("the mound's module");
            assert_eq!([mound.at[0], mound.at[1]], cache);
            assert!(mound.at[2] <= plan.ground.height_at(cache[0], cache[1]), "{seed} {climate}: a floating mound");
            assert!(named(&plan, "common.cache.mound").is_empty(), "{seed} {climate}: unmarked, no mound stands");
            let chest = plan.chest().expect("the dug chest's module");
            assert_eq!([chest.at[0], chest.at[1]], cache, "the chest comes up where the mound stood");
        }
    }
}
