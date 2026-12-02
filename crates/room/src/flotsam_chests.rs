//! The sea's own chests, laid in what floats for each player owed one: the sea strike's, from the Grey Tithe's
//! flagship (`gear::sea_strike`), and a won public event's at sea, of the tier it earned, paid by the land's chest
//! rules (`gear::chests`, as `Room::pay_chest` pays one on land). Gathered, or left to lie its time, each is opened
//! into its player's character and told in a line of its own.

use super::{Floating, Held};
use gear::character::{Character, Vestige};
use gear::dice::Dice;
use gear::furniture::{EVENT_UNIQUE, UniqueSource};
use gear::mail::Source;
use gear::ship::materials::ShipMaterial;

/// The sea's told lines for a chest opened: the strike's and an event's.
pub const STRIKE_CHEST: f64 = 44.0;
pub const EVENT_CHEST: f64 = 45.0;

/// Which of the sea's chests a piece is: the strike's, of the day and week it was won on, or a won event's of its tier
/// in its water (a continent's id).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SeaChest {
    Strike { day: u64, week: u64 },
    Event { tier: u8, water: &'static str },
}

/// The best of the Vestiges taken, the rest carried or posted.
fn kept_best(character: &mut Character, vestiges: Vec<Vestige>) -> (usize, Option<Vestige>) {
    let count = vestiges.len();
    let mut taken = vestiges;
    taken.retain(|vestige| character.carry_or_post(vestige.clone(), Source::Flotsam));
    (count, taken.into_iter().max_by_key(|vestige| vestige.rarity))
}

/// A Vestige's rarity as a told line says it: 0 for none, its rarity's number and one.
fn rarity_told(vestige: Option<&Vestige>) -> f64 {
    vestige.map_or(0.0, |vestige| f64::from(vestige.rarity as u8) + 1.0)
}

/// Opens a sea chest into its player's character at the Unix `minute` and the sea's `clock`.
pub(super) fn open_sea_chest(
    piece: &Floating,
    chest: SeaChest,
    (dice, difficulty, minute, clock): (&Dice, gear::Difficulty, u64, u64),
    character: &mut Character,
) -> Held {
    let day = gear::clock::day_of(minute);
    let (tick, id) = (clock as f64, f64::from(piece.id));
    match chest {
        SeaChest::Strike { day, week } => {
            // Opened once a day: a second chest the same day (laid before the first was opened) holds nothing.
            let Some(paid) = character.open_strike_chest((piece.level, difficulty), (day, week), dice) else {
                return Held {
                    told: Some(vec![STRIKE_CHEST, tick, id, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]),
                    ..Held::default()
                };
            };
            let (count, best) = kept_best(character, paid.vestiges);
            let mut salvage = gear::ship::found::Taken::default();
            for taken in &paid.salvage {
                for material in ShipMaterial::ALL {
                    salvage.materials.add(material, taken.materials.of(material));
                }
            }
            salvage.module = paid.salvage.iter().find_map(|taken| taken.module);
            let modules = paid.salvage.iter().filter(|taken| taken.module.is_some()).count();
            let materials: u16 = ShipMaterial::ALL.iter().map(|material| salvage.materials.of(*material)).sum();
            let told = vec![
                STRIKE_CHEST,
                tick,
                id,
                count as f64,
                rarity_told(best.as_ref()),
                modules as f64,
                f64::from(materials),
                f64::from(u8::from(paid.unique.is_some())),
                f64::from(u8::from(paid.week_first)),
            ];
            Held { vestige: best, ammo_box: false, salvage, told: Some(told) }
        }
        SeaChest::Event { tier, water } => {
            character.event_won(water, dice);
            let mut fields = vec![("zone", water)];
            fields.extend((tier >= 3).then_some(("heroic", "met")));
            character.count(&gear::triumphs::Moment::new("event", &fields));
            let paid = character.open_chest(tier, (piece.level, difficulty, day), None, dice);
            let unique = character.earn_unique(UniqueSource::Public, EVENT_UNIQUE, dice).is_some();
            let (xp, aurem) = paid.as_ref().map_or((0, 0), |paid| (paid.xp, paid.aurem));
            let (_, best) = kept_best(character, paid.and_then(|paid| paid.vestige).into_iter().collect());
            let told = vec![
                EVENT_CHEST,
                tick,
                id,
                f64::from(tier),
                f64::from(xp),
                f64::from(aurem),
                rarity_told(best.as_ref()),
                f64::from(u8::from(unique)),
            ];
            Held { vestige: best, told: Some(told), ..Held::default() }
        }
    }
}
