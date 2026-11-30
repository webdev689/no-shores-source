//! A player's level and what power does in a fight, as Destiny 1 had it at launch: levels 1 to 20 from XP, then from
//! the Prestige the armour carries; a blow's damage rising with the weapon's Attack up to the foe's level and falling
//! away when the player is below the foe; a foe's blows falling short of the player's Defense. Foes' health rises
//! with their level, so a player matched in level and power fells a foe in the blows combat is tuned for.

/// The highest level XP alone reaches.
pub const XP_LEVEL_MOST: u8 = 20;
/// The highest level.
pub const LEVEL_MOST: u8 = 30;
/// The Prestige each level past 20 needs: 21, then 11 more each.
pub const PRESTIGE_FOR: [u32; 10] = [21, 32, 43, 54, 65, 76, 87, 98, 109, 120];
/// The XP a ship's or an officer's level past the first asks for, times the level reached from.
pub const XP_STEP: u64 = 1_000;
/// The XP a character's level asks for from the one before, 1 to 19: as a ship's to level 5, then more each level
/// (1,000 times the level, and 27% more for each level past 4), so the climb to 20 takes some 17.5 hours of the patrol
/// zone's XP (`band`), within the owner's 15 to 20.
const CHARACTER_STEPS: [u64; 19] = [
    1_000, 2_000, 3_000, 4_000, 6_500, 9_000, 12_500, 16_500, 21_000, 26_000, 32_000, 38_000, 44_500, 52_000, 59_500,
    68_000, 76_500, 86_000, 96_000,
];
/// How much harder each level makes a foe's health, or a weapon's blow up to its Attack's reach.
const PER_LEVEL: f64 = 1.07;
/// The Attack, or the Defense, that reaches one level.
pub const ATTACK_PER_LEVEL: f64 = 15.0;
pub const DEFENSE_PER_LEVEL: f64 = 45.0;
/// The share of a blow a player strikes with when below a foe: one, two or three levels; four or more strikes none.
const BELOW: [f64; 4] = [1.0, 0.67, 0.56, 0.47];
/// How much harder a foe's blow strikes for each level the player is below it, up to four.
const ABOVE_EACH: f64 = 0.25;
const ABOVE_MOST: u8 = 4;

/// The XP that reaches a character's level from the first: 1,000 for level 2, 10,000 for 5, 654,000 for 20.
#[must_use]
pub fn xp_for_level(level: u8) -> u64 {
    CHARACTER_STEPS[..usize::from(level.clamp(1, XP_LEVEL_MOST) - 1)].iter().sum()
}

/// The XP that reaches a ship's or an officer's level from the first: 1,000 for level 2, 3,000 for 3, 190,000 for 20.
#[must_use]
pub fn crew_xp_for_level(level: u8) -> u64 {
    let level = u64::from(level.clamp(1, XP_LEVEL_MOST));
    XP_STEP * (level - 1) * level / 2
}

/// The level a character's XP reaches, 1 to 20.
#[must_use]
pub fn xp_level(xp: u64) -> u8 {
    xp_level_on(xp_for_level, xp)
}

/// The level a ship's or an officer's XP reaches, 1 to 20.
#[must_use]
pub fn crew_xp_level(xp: u64) -> u8 {
    xp_level_on(crew_xp_for_level, xp)
}

fn xp_level_on(reach: fn(u8) -> u64, xp: u64) -> u8 {
    (1..XP_LEVEL_MOST).take_while(|level| xp >= reach(level + 1)).last().map_or(1, |level| level + 1)
}

/// The player's level: XP's to 20, then one more for each step of Prestige reached, to 30.
#[must_use]
pub fn level(xp: u64, prestige: u32) -> u8 {
    level_on(xp_for_level, xp, prestige)
}

/// A ship's level, as a player's but on the ship's own table.
#[must_use]
pub fn crew_level(xp: u64, prestige: u32) -> u8 {
    level_on(crew_xp_for_level, xp, prestige)
}

fn level_on(reach: fn(u8) -> u64, xp: u64, prestige: u32) -> u8 {
    let by_xp = xp_level_on(reach, xp);
    if by_xp < XP_LEVEL_MOST {
        return by_xp;
    }
    XP_LEVEL_MOST + PRESTIGE_FOR.iter().filter(|needed| prestige >= **needed).count() as u8
}

/// How far XP and Prestige are to the next level they reach, 0 to 1, and what it still takes: XP below level 20,
/// Prestige past it; at the highest, full and nothing.
#[must_use]
pub fn to_next(xp: u64, prestige: u32) -> (f64, u32) {
    to_next_on(xp_for_level, xp, prestige)
}

/// As `to_next`, on a ship's or an officer's table.
#[must_use]
pub fn crew_to_next(xp: u64, prestige: u32) -> (f64, u32) {
    to_next_on(crew_xp_for_level, xp, prestige)
}

fn to_next_on(reach: fn(u8) -> u64, xp: u64, prestige: u32) -> (f64, u32) {
    let reached = level_on(reach, xp, prestige);
    if reached < XP_LEVEL_MOST {
        let (from, to) = (reach(reached), reach(reached + 1));
        let share = xp.saturating_sub(from) as f64 / (to - from) as f64;
        return (share.min(1.0), u32::try_from(to.saturating_sub(xp)).unwrap_or(u32::MAX));
    }
    let step = usize::from(reached - XP_LEVEL_MOST);
    let Some(&needed) = PRESTIGE_FOR.get(step) else { return (1.0, 0) };
    let from = step.checked_sub(1).and_then(|last| PRESTIGE_FOR.get(last)).copied().unwrap_or(0);
    let share = f64::from(prestige.saturating_sub(from)) / f64::from(needed - from);
    (share.min(1.0), needed.saturating_sub(prestige))
}

/// A character's XP kept before its climb slowed, moved onto the slower one: the same level and as far toward the
/// next; past level 20, as far past it, so its Fruits of Dagon grow on from where they were.
#[must_use]
pub fn slowed(xp: u64) -> u64 {
    let level = crew_xp_level(xp);
    let (from, to) = (crew_xp_for_level(level), crew_xp_for_level(level + 1));
    if level == XP_LEVEL_MOST {
        return xp_for_level(level) + (xp - from);
    }
    let (start, end) = (xp_for_level(level), xp_for_level(level + 1));
    start + (xp - from) * (end - start) / (to - from)
}

/// What a foe's health is times at its level.
#[must_use]
pub fn foe_health_times(foe_level: u8) -> f64 {
    libm::pow(PER_LEVEL, f64::from(foe_level))
}

/// What a player's blow with a weapon of this Attack is times against a foe of this level: 1.07 for each of the foe's
/// levels the Attack reaches, its reach lengthened by each level the player has past 20 by Prestige, and the share
/// the level gap leaves. So a player matched to a foe at any level fells it in the blows combat is tuned for.
#[must_use]
pub fn by_player(attack: u32, player_level: u8, foe_level: u8) -> f64 {
    by_weapon(attack, false, player_level, foe_level)
}

/// As `by_player`, by a weapon Forged or not: a Forged weapon's reach may stand one level past the foe's, the level its
/// Attack climbs past a Normal one's, so it strikes that level harder even where the foe's level caps a Normal one.
#[must_use]
pub fn by_weapon(attack: u32, forged: bool, player_level: u8, foe_level: u8) -> f64 {
    let past_xp = f64::from(player_level.saturating_sub(XP_LEVEL_MOST));
    let most = f64::from(foe_level) + if forged { 1.0 } else { 0.0 };
    let reached = (f64::from(attack) / ATTACK_PER_LEVEL + past_xp).min(most);
    libm::pow(PER_LEVEL, reached) * gap(player_level, foe_level)
}

/// The share of a blow a player strikes with against a foe: all of it level with or above the foe, less for each level
/// below, none from four below.
#[must_use]
pub fn gap(player_level: u8, foe_level: u8) -> f64 {
    BELOW.get(usize::from(foe_level.saturating_sub(player_level))).copied().unwrap_or(0.0)
}

/// What a foe's blow on a player is times: 1.07 for each of its levels the player's Defense does not reach, and a
/// quarter more for each level the player is below it.
#[must_use]
pub fn on_player(defense: u32, player_level: u8, foe_level: u8) -> f64 {
    let defended = (f64::from(defense) / DEFENSE_PER_LEVEL).min(f64::from(foe_level));
    let below = foe_level.saturating_sub(player_level).min(ABOVE_MOST);
    libm::pow(PER_LEVEL, f64::from(foe_level) - defended) * (1.0 + ABOVE_EACH * f64::from(below))
}
