//! What a fighter's gear trims of the fight's numbers: the Grace its blocks cost, its dodges, blows and kills mend and
//! its rest brings back, how its ranged weapon reloads, draws and aims, what its blows do to whom they strike, and how
//! blows on it land. Each is a factor of combat's own number, one where gear trims nothing, or Grace given back, none
//! where it gives none, or the least its guard covers; a foe's is always plain. The host sets a player's from the
//! traits their worn gear gives.

/// A fighter's trims. Each factor multiplies combat's own number (1 trims nothing); the Grace given back is added; the
/// guard's arc is the least it covers.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Trim {
    /// What a perfect dodge mends; again while its weapon is drawn, on top; and the Grace a guard's blow takes.
    pub dodge_grace: f64,
    pub drawn_dodge_grace: f64,
    pub guard_grace: f64,
    /// How fast Grace mends, and again below half its health.
    pub mend: f64,
    pub mend_low: f64,
    /// The share of a reload's time it takes; of a bow's draw to full power; and the pace it keeps while aiming.
    pub reload: f64,
    pub draw: f64,
    pub aim_pace: f64,
    /// Its blows' damage; an aimed shot's; a riposte's; a counter's; on a staggered foe; on a foe below half its
    /// health; a shot within 5 m; a shot past 20 m.
    pub damage: f64,
    pub aimed: f64,
    pub riposte: f64,
    pub counter: f64,
    pub on_staggered: f64,
    pub on_low: f64,
    pub point_blank: f64,
    pub long_shot: f64,
    /// The Grace its blows take as they land; what a guard lets through of them and pays for them; how long a fell it
    /// causes lasts.
    pub grace_given: f64,
    pub guard_through: f64,
    pub guard_wear: f64,
    pub stagger_given: f64,
    /// Blows on it: the Grace they take, and again while its weapon is drawn; from behind; telegraphed.
    pub grace_taken: f64,
    pub drawn_grace_taken: f64,
    pub behind_taken: f64,
    pub telegraph_taken: f64,
    /// What a perfect dodge mends while its fighter is Veiled, on top; and what a healing charge restores.
    pub veiled_dodge_grace: f64,
    pub drink_heal: f64,
    /// Blows on it while it is above three quarters of its health.
    pub hale_taken: f64,
    /// Blows on it while it is below a quarter of its health.
    pub low_taken: f64,
    /// Grace given back by a blow of its that lands, a kill, a parry and a block; and whether a kill reloads its weapon
    /// at once.
    pub hit_grace: f64,
    pub kill_grace: f64,
    pub parry_grace: f64,
    pub block_grace: f64,
    pub kill_reload: bool,
    /// The least arc either side its raised guard covers, in radians: Broad Guard's, a shield's; 0 for its loadout's
    /// own.
    pub guard_arc: f64,
}

/// How many numbers a trim crosses as.
pub const TRIM_FLOATS: usize = 34;

impl Default for Trim {
    fn default() -> Self {
        Trim::PLAIN
    }
}

impl Trim {
    /// Nothing trimmed: combat's own numbers.
    pub const PLAIN: Trim = Trim {
        dodge_grace: 1.0,
        drawn_dodge_grace: 1.0,
        guard_grace: 1.0,
        mend: 1.0,
        mend_low: 1.0,
        reload: 1.0,
        draw: 1.0,
        aim_pace: 1.0,
        damage: 1.0,
        aimed: 1.0,
        riposte: 1.0,
        counter: 1.0,
        on_staggered: 1.0,
        on_low: 1.0,
        point_blank: 1.0,
        long_shot: 1.0,
        grace_given: 1.0,
        guard_through: 1.0,
        guard_wear: 1.0,
        stagger_given: 1.0,
        grace_taken: 1.0,
        drawn_grace_taken: 1.0,
        behind_taken: 1.0,
        telegraph_taken: 1.0,
        veiled_dodge_grace: 1.0,
        drink_heal: 1.0,
        hale_taken: 1.0,
        low_taken: 1.0,
        hit_grace: 0.0,
        kill_grace: 0.0,
        parry_grace: 0.0,
        block_grace: 0.0,
        kill_reload: false,
        guard_arc: 0.0,
    };

    /// Its numbers, in order, for the wire and a browser's door.
    #[must_use]
    pub fn to_floats(&self) -> [f64; TRIM_FLOATS] {
        [
            self.dodge_grace,
            self.drawn_dodge_grace,
            self.guard_grace,
            self.mend,
            self.mend_low,
            self.reload,
            self.draw,
            self.aim_pace,
            self.damage,
            self.aimed,
            self.riposte,
            self.counter,
            self.on_staggered,
            self.on_low,
            self.point_blank,
            self.long_shot,
            self.grace_given,
            self.guard_through,
            self.guard_wear,
            self.stagger_given,
            self.grace_taken,
            self.drawn_grace_taken,
            self.behind_taken,
            self.telegraph_taken,
            self.veiled_dodge_grace,
            self.drink_heal,
            self.hale_taken,
            self.low_taken,
            self.hit_grace,
            self.kill_grace,
            self.parry_grace,
            self.block_grace,
            if self.kill_reload { 1.0 } else { 0.0 },
            self.guard_arc,
        ]
    }

    /// A trim from its numbers; a factor that is not a positive number reads as none, Grace given back that is not a
    /// number as nothing, and a guard's arc that is not a positive number as its loadout's own.
    #[must_use]
    pub fn from_floats(numbers: &[f64; TRIM_FLOATS]) -> Trim {
        let factor = |at: usize| Some(numbers[at]).filter(|number| number.is_finite() && *number > 0.0).unwrap_or(1.0);
        let given = |at: usize| Some(numbers[at]).filter(|number| number.is_finite()).unwrap_or(0.0);
        Trim {
            dodge_grace: factor(0),
            drawn_dodge_grace: factor(1),
            guard_grace: factor(2),
            mend: factor(3),
            mend_low: factor(4),
            reload: factor(5),
            draw: factor(6),
            aim_pace: factor(7),
            damage: factor(8),
            aimed: factor(9),
            riposte: factor(10),
            counter: factor(11),
            on_staggered: factor(12),
            on_low: factor(13),
            point_blank: factor(14),
            long_shot: factor(15),
            grace_given: factor(16),
            guard_through: factor(17),
            guard_wear: factor(18),
            stagger_given: factor(19),
            grace_taken: factor(20),
            drawn_grace_taken: factor(21),
            behind_taken: factor(22),
            telegraph_taken: factor(23),
            veiled_dodge_grace: factor(24),
            drink_heal: factor(25),
            hale_taken: factor(26),
            low_taken: factor(27),
            hit_grace: given(28),
            kill_grace: given(29),
            parry_grace: given(30),
            block_grace: given(31),
            kill_reload: numbers[32] == 1.0,
            guard_arc: Some(numbers[33]).filter(|arc| arc.is_finite() && *arc > 0.0).unwrap_or(0.0),
        }
    }
}
