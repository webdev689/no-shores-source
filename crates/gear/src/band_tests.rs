//! Every activity's hour kept in the band against an hour of open-land fighting at the same level, and the table
//! printed by hand: `cargo test -p gear --release measure_the_band -- --ignored --nocapture`.

use crate::activities::Weekly;
use crate::band::forest::{depths_of, dungeon_tier, forest, forest_dungeon};
use crate::band::{Hour, LEVELS, LOOT_BAND, PAY_BAND, open_land, playlist, sea, week_dungeon};
use crate::playlist::Playlist;

/// Every activity open at `level`, by name, its hour.
fn activities(level: u8) -> Vec<(String, Hour)> {
    let mut all = vec![("Sea".to_owned(), sea(level))];
    for which in Playlist::ALL {
        all.extend(playlist(which, level).map(|hour| (which.name().to_owned(), hour)));
    }
    for (which, name) in [(Weekly::Elite, "Elite Dungeon of the week"), (Weekly::Abyss, "Abyss Dungeon of the week")] {
        all.extend(week_dungeon(which, level).map(|hour| (name.to_owned(), hour)));
    }
    all
}

/// Explore's forest at `level`, by name, its hour: its blocks at the depth a player of the level plays, and its
/// dungeons at each tier the depths nearest the level give. Printed, not held in the band: its blocks pay too little
/// XP at the lower levels and its Abyss dungeon too much at 30 (`Activities`, "The band").
fn forest_rows(level: u8) -> Vec<(String, Hour)> {
    let mut all = Vec::new();
    let depths = depths_of(level);
    all.extend(depths.first().map(|&depth| (format!("Forest, depth {depth}"), forest(level, depth))));
    let mut tiers = Vec::new();
    for depth in depths {
        let tier = dungeon_tier(depth);
        if !tiers.contains(&tier) && level >= tier.opens_at() {
            tiers.push(tier);
            all.push((format!("Forest dungeon, depth {depth}, {}", tier.name()), forest_dungeon(level, depth)));
        }
    }
    all
}

/// XP, Aurem and loot against the open land's.
fn against(hour: &Hour, floor: &Hour) -> [f64; 3] {
    [hour.xp / floor.xp, hour.aurem / floor.aurem, hour.loot() / floor.loot()]
}

#[test]
fn every_activitys_hour_falls_in_the_band_against_the_open_lands_at_its_level() {
    let mut outside = Vec::new();
    for level in LEVELS {
        let floor = open_land(level);
        for (name, hour) in activities(level) {
            let shares = against(&hour, &floor);
            let within = |share: f64, (least, most): (f64, f64)| (least..=most).contains(&share);
            if !(within(shares[0], PAY_BAND) && within(shares[1], PAY_BAND) && within(shares[2], LOOT_BAND)) {
                outside.push(format!(
                    "level {level}, {name}: XP {:.2}, Aurem {:.2}, loot {:.2}",
                    shares[0], shares[1], shares[2]
                ));
            }
        }
    }
    assert!(outside.is_empty(), "outside the band {PAY_BAND:?}, {LOOT_BAND:?}:\n{}", outside.join("\n"));
}

/// The table, for the balance's record and `Activities`'s "The band".
#[test]
#[ignore = "a measurement, printed by hand in release"]
fn measure_the_band() {
    eprintln!(
        "| Level | Activity | XP | Aurem | Vestiges N/M/R/L/A | Items N/M/R/L/A | Materials | Essence | Against the open land |"
    );
    for level in LEVELS {
        let floor = open_land(level);
        let mut rows = vec![("Patrol zone".to_owned(), floor)];
        rows.extend(activities(level));
        rows.extend(forest_rows(level));
        for (name, hour) in rows {
            let colours = |counts: [f64; 5]| counts.map(|count| format!("{count:.2}")).join("/");
            let [xp, aurem, loot] = against(&hour, &floor);
            eprintln!(
                "| {level} | {name} | {:.0} | {:.0} | {} | {} | {:.0} | {:.1} | {xp:.2}, {aurem:.2}, {loot:.2} |",
                hour.xp,
                hour.aurem,
                colours(hour.vestiges),
                colours(hour.items),
                hour.materials,
                hour.essence
            );
        }
    }
}
