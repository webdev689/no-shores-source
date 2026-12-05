//! The Arts in the room: each player's Anima charging over its recharge and 2% more a kill, and their two Tenets
//! recharging over theirs, kept while they are in the room; a cast their input asks for, taken only when it is ready,
//! of the Art worn, with the caster able to act, and released 18 ticks later; the kills and crits that give charge
//! back; and the asks that wear an Art and set its Core. What each spell does is `spells.rs`'s.

use crate::players::Player;
use crate::{PlayerId, Room, Standing};
use combat::judge::Blow;
use combat::status::crits;
use combat::{Fighter, Status, Verdict, ticks};
use gear::arts::{ArtAsk, arts};
use gear::{Character, Element, Slot};

/// A share within this of full is full: a share added up tick by tick never quite reaches 1.
const FULL: f64 = 1.0 - 1e-9;
/// A kill takes this share off the Tenets' cooldowns with the weapons' perk Spellfeed.
const SPELLFEED_SHARE: f64 = 0.03;
/// How long the room keeps an account's Arts after it leaves: ten minutes.
const KEPT_TICKS: u64 = 60 * 600;

/// A cast as an input asks for it: the spell by its number among the Arts' (its Art's number less one, times three,
/// plus its ability, 0 the Anima and 1 or 2 a Tenet, plus one: 1 Tempest to 9 Vanish), and where it is aimed, if it is.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cast {
    pub spell: u8,
    pub aim: Option<[f64; 3]>,
}

/// The Art whose spell a blow is, by its number; none for a blow of no spell.
pub(crate) fn art_of(kind: combat::judge::BlowKind) -> Option<u8> {
    let combat::judge::BlowKind::Spell(spell) = kind else { return None };
    Some(Cast { spell, aim: None }.art())
}

impl Cast {
    /// The Art it is of, and its ability (0 the Anima, 1 and 2 the Tenets).
    #[must_use]
    pub fn art(self) -> u8 {
        self.spell.saturating_sub(1) / 3 + 1
    }

    #[must_use]
    pub fn ability(self) -> u8 {
        self.spell.saturating_sub(1) % 3
    }
}

/// A player's Arts in the room: how far the Anima has charged and each Tenet recharged (1 is ready), a cast waiting
/// its release with the ticks left to it, whether a crit out of Vanish may still give back its cooldown (Hunt), and
/// where their last input aimed, which a Tempest's orbs follow (`animas.rs`).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Casting {
    pub anima: f64,
    pub tenets: [f64; 2],
    pub releasing: Option<(Cast, u32)>,
    pub hunting: bool,
    pub aimed: crate::Aimed,
}

/// A new room starts the Anima empty and the Tenets ready.
impl Default for Casting {
    fn default() -> Self {
        Casting { anima: 0.0, tenets: [1.0, 1.0], releasing: None, hunting: false, aimed: crate::Aimed::default() }
    }
}

impl Casting {
    /// How far an ability has charged: 0 the Anima, 1 and 2 the Tenets.
    #[must_use]
    pub fn share(&self, ability: u8) -> f64 {
        match ability {
            0 => self.anima,
            other => self.tenets.get(usize::from(other) - 1).copied().unwrap_or(0.0),
        }
    }

    fn spend(&mut self, ability: u8) {
        match ability {
            0 => self.anima = 0.0,
            other => {
                if let Some(share) = self.tenets.get_mut(usize::from(other) - 1) {
                    *share = 0.0;
                }
            }
        }
    }

    /// The Tenets' cooldowns cut by `share` of their whole.
    pub fn cut(&mut self, share: f64) {
        self.tenets.iter_mut().for_each(|tenet| *tenet = filled(*tenet, share));
    }
}

/// A share with `more` added, held to 1.
fn filled(share: f64, more: f64) -> f64 {
    let next = share + more;
    if next >= FULL { 1.0 } else { next }
}

/// One tick's share of a recharge `seconds` long.
fn tick_of(seconds: f64) -> f64 {
    if seconds > 0.0 { movement::TICK_SECONDS / seconds } else { 1.0 }
}

/// The Attack a player's spells strike with, and the slot of the weapon that gives it, whose kills it shares: the
/// Melee loadout's, or the Ranged one's when no Melee is worn.
pub(crate) fn spell_power(character: &Character) -> (u32, Slot) {
    [Slot::Melee, Slot::Ranged]
        .into_iter()
        .find_map(|slot| character.attack(slot).map(|attack| (attack, slot)))
        .unwrap_or((0, Slot::Melee))
}

/// Whether a player may act on a cast: neither dead (nor dead past the section's edge), staggered, Charged nor
/// drinking.
fn able(found: &Player) -> bool {
    let fighter = &found.fighter;
    let fallen = matches!(found.standing, Standing::Dead { .. });
    let drinking = matches!(fighter.action, combat::Action::Drink { .. });
    !fallen && !fighter.dead() && !fighter.staggered() && !fighter.statuses.has(Status::Charge) && !drinking
}

impl Room {
    /// Takes away every player's Art from now on, as the prologue's wreck does: no cast is taken, no Anima or Tenet
    /// charges (a kill's charge included), no fragment of a Core works (`core`), a blow in an Art's element is no more
    /// than another, and the player's gear says no Art is worn, its Anima and Tenets empty.
    pub fn forbid_arts(&mut self) {
        self.arts = false;
    }

    /// Whether players' Arts work in this room.
    #[must_use]
    pub fn arts_on(&self) -> bool {
        self.arts
    }

    /// A cast a player's input asks for, taken to release once its time comes if it is the worn Art's, earned (the
    /// Anima with the Art, each Tenet its own), charged, no other is on its way, and the player may act; else let go.
    /// The room is given none from a player on horseback.
    pub(crate) fn ask_cast(&mut self, player: PlayerId, cast: Option<Cast>) {
        let release = ticks(arts().cast.release_s);
        if !self.arts {
            return;
        }
        // The Lodestone's bearer casts no Art: their Art's key grounds it (`breach/lodestone.rs`).
        if cast.is_some() && self.bears_lodestone(player) {
            self.ground_lodestone(player);
            return;
        }
        // A horde lends the worn Art whole: a Tenet its quest has not yet given is cast too (`forest_waves.rs`).
        let lent = self.unbounded(player);
        let Some((cast, found)) = cast.zip(self.players.get_mut(&player)) else { return };
        let character = &found.character;
        let known = cast.spell >= 1
            && Some(cast.art()) == character.worn_art().map(|art| art.id)
            && (lent || character.ability_earned(cast.art(), cast.ability()));
        let ready = found.casting.releasing.is_none() && found.casting.share(cast.ability()) >= 1.0;
        if known && ready && able(found) {
            found.casting.releasing = Some((cast, release));
        }
    }

    /// One tick of every player's Arts: each worn charges, a cast whose time has come is released (cut short, it costs
    /// nothing) and its player's quest log told, the veil Hunt watches ending lets it go, and every spell steps.
    pub(crate) fn step_arts(&mut self) {
        if !self.arts {
            return;
        }
        let mut due = Vec::new();
        let slower = self.recharge_times();
        let unbounded: Vec<PlayerId> = self.players.keys().copied().filter(|id| self.unbounded(*id)).collect();
        // An Anima out charges no other until it ends, as a Super drains in Destiny.
        let out: Vec<PlayerId> = self.players.keys().copied().filter(|id| self.anima_out(*id)).collect();
        let lent = std::mem::replace(&mut self.spells.lent, unbounded.iter().copied().collect());
        for (id, found) in &mut self.players {
            let Some(art) = found.character.worn_art() else { continue };
            let casting = &mut found.casting;
            // A horde lent the Anima whole: ending with one out, it leaves the share empty, as that cast left it.
            if lent.contains(id) && !unbounded.contains(id) && out.contains(id) {
                casting.anima = 0.0;
                (found.gear_changed, found.gear_urgent) = (true, true);
            }
            // Unbounded, what a cast spent last tick is full again, its word sent at once (`forest_waves.rs`).
            if unbounded.contains(id) && (casting.anima < 1.0 || casting.tenets.iter().any(|tenet| *tenet < 1.0)) {
                (casting.anima, casting.tenets) = (1.0, [1.0; 2]);
                (found.gear_changed, found.gear_urgent) = (true, true);
            }
            if !out.contains(id) {
                casting.anima = filled(casting.anima, tick_of(art.anima.recharge_s * slower));
            }
            // The story's Storm, given while an Anima was out, charges it full once it has ended (`story.rs`).
            if !out.contains(id) && self.spells.owed.remove(id) {
                casting.anima = 1.0;
                (found.gear_changed, found.gear_urgent) = (true, true);
            }
            for (share, tenet) in casting.tenets.iter_mut().zip(&art.tenets) {
                *share = filled(*share, tick_of(tenet.recharge_s * slower));
            }
            casting.hunting &= found.fighter.statuses.has(Status::Veiled);
            casting.releasing = match casting.releasing {
                Some((cast, 0)) => {
                    due.push((*id, cast));
                    None
                }
                Some((cast, left)) => Some((cast, left - 1)),
                None => None,
            };
        }
        for (id, cast) in due {
            // Let go for a rider or the Lodestone's bearer, a cast that takes the hands costs nothing (`animas.rs`).
            if !self.hands_free_for(id, cast.spell) {
                continue;
            }
            let Some(found) = self.players.get_mut(&id).filter(|found| able(found)) else { continue };
            found.casting.spend(cast.ability());
            found.gear_changed = true;
            found.gear_urgent = true;
            self.cast_spell(id, cast);
            if cast.ability() > 0 {
                let abyss_playlist =
                    matches!(self.place, Some(gear::gate::Place::Playlist(gear::playlist::Playlist::Abyss, _)));
                self.toward_quests(id, gear::atheric_bounty::Toward::Tenet { abyss_playlist });
            }
            if let Some(spell) = arts().art(cast.art()).and_then(|art| art.spell(cast.ability())) {
                self.tell_quest(id, &gear::quests::Event::Cast(&spell.name));
            }
        }
        self.step_spells();
    }

    /// What a player's blow that landed on `defender` (as it stood before it) gives back of their Arts: a crit out of
    /// Vanish half its cooldown (Hunt); and, a kill, the Anima its share (none while one is out), 3% of the Tenets for
    /// a weapon's kill with Spellfeed on its loadout (`perk_on`), a Volt kill 4% of the Tenets (Recharge), a Blaze kill
    /// while Linked 5% (Zeal), and a Cosmic kill on an Exposed foe 2 s more of the Shadow Lashes (Dread).
    pub(crate) fn arts_after(&mut self, blow: &Blow, defender: &Fighter, verdict: &Verdict, killed: bool) {
        if !self.arts {
            return;
        }
        let landed = matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. });
        let spellfeed = self.perk_on(blow, "spellfeed");
        let Some(striker) = self.players.get(&blow.striker).map(|found| found.fighter) else { return };
        let element = Element::from_number(blow.element);
        let out = self.anima_out(blow.striker);
        let mut dread = false;
        if let Some(found) = self.players.get_mut(&blow.striker) {
            let (character, casting) = (&found.character, &mut found.casting);
            let veiled = striker.statuses.has(Status::Veiled);
            if landed && casting.hunting && veiled && crits(blow, Some(&striker), defender) {
                casting.hunting = false;
                let back = character.fragment("hunt").map_or(0.0, |hunt| hunt.cooldown_share);
                casting.tenets[1] = filled(casting.tenets[1], back);
                found.gear_changed = true;
            }
            if !killed {
                return;
            }
            if !out {
                casting.anima = filled(casting.anima, arts().cast.anima_kill_share);
            }
            if spellfeed {
                casting.cut(SPELLFEED_SHARE);
            }
            let cut = |key: &str| character.fragment(key).map_or(0.0, |fragment| fragment.cooldown_share);
            match element {
                Some(Element::Volt) => casting.cut(cut("recharge")),
                Some(Element::Blaze) if striker.statuses.has(Status::Linked) => casting.cut(cut("zeal")),
                Some(Element::Cosmic) => dread = defender.statuses.has(Status::Expose),
                _ => {}
            }
            found.gear_changed = true;
        }
        if dread {
            self.keep_lashes(blow.striker);
        }
    }

    /// Answers a player's ask of their Arts: 0 done, else the refusal's number.
    pub(crate) fn ask_art(&mut self, player: PlayerId, ask: ArtAsk) -> u8 {
        let Some(found) = self.players.get_mut(&player) else { return 0 };
        let worn = found.character.arts.worn;
        if let Err(refusal) = found.character.ask_art(ask) {
            return refusal as u8;
        }
        // A new Art starts empty, as a new subclass does in Destiny: else its charge would fill at another Art's pace.
        if found.character.arts.worn != worn {
            found.casting =
                Casting { anima: 0.0, tenets: [0.0, 0.0], releasing: None, hunting: false, ..found.casting };
            // The story's Storm owed the Art it was given to, not the one worn now.
            self.spells.owed.remove(&player);
        }
        0
    }

    /// A player leaving: an account's Anima and Tenets kept as they left them, with the Art it wore, so a rejoin does
    /// not ready the Tenets afresh; an Anima the story's Storm owes them, theirs ending as they go, kept full. The room
    /// keeps as many as it holds players, the oldest let go first, and forgets one gone `KEPT_TICKS`.
    pub(crate) fn keep_casting(&mut self, player: PlayerId, gone: &Player) {
        let owed = self.spells.owed.remove(&player);
        let casting = if owed { Casting { anima: 1.0, ..gone.casting } } else { gone.casting };
        let Some(owner) = gone.owner.clone() else { return };
        let (clock, kept) = (self.clock, &mut self.spells.kept);
        kept.retain(|_, (_, _, left)| clock < left.saturating_add(KEPT_TICKS));
        kept.remove(&owner);
        if kept.len() >= crate::PLAYERS_MOST
            && let Some(oldest) = kept.iter().min_by_key(|(_, (_, _, left))| *left).map(|(key, _)| key.clone())
        {
            kept.remove(&oldest);
        }
        kept.insert(owner, (casting, gone.character.arts.worn, clock));
    }

    /// An account's Anima and Tenets given back as it rejoins within `KEPT_TICKS`: as it left them, or empty if it
    /// now wears another Art, as wearing another empties them.
    pub(crate) fn give_casting_back(&mut self, player: PlayerId, owner: &str) {
        let clock = self.clock;
        let Some((casting, art, left)) = self.spells.kept.remove(owner) else { return };
        let Some(found) = self.players.get_mut(&player).filter(|_| clock < left.saturating_add(KEPT_TICKS)) else {
            return;
        };
        let same = found.character.arts.worn == art;
        found.casting.anima = if same { casting.anima } else { 0.0 };
        found.casting.tenets = if same { casting.tenets } else { [0.0; 2] };
        found.gear_changed = true;
    }

    /// The Test Ground's grant: the player's Anima full and both Tenets ready; the Anima left as it is while one is
    /// out, as no charge is given then.
    pub(crate) fn ready_arts(&mut self, player: PlayerId) {
        let out = self.anima_out(player);
        if let Some(found) = self.players.get_mut(&player) {
            let anima = if out { found.casting.anima } else { 1.0 };
            found.casting = Casting { anima, tenets: [1.0, 1.0], ..found.casting };
        }
    }
}

#[cfg(test)]
#[path = "animas_limits_tests.rs"]
mod animas_limits_tests;
#[cfg(test)]
#[path = "animas_rules_tests.rs"]
mod animas_rules_tests;
#[cfg(test)]
#[path = "animas_tests.rs"]
mod animas_tests;
#[cfg(test)]
#[path = "arts_tests.rs"]
pub(crate) mod arts_tests;
#[cfg(test)]
#[path = "spells_tests.rs"]
mod spells_tests;
