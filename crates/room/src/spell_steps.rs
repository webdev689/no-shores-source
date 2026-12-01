//! Each tick of the spells that last or move (`spells.rs`): the Animas going with their casters (`animas.rs`), the
//! Sunwell's ring riding at its caster's feet and Linking those inside, Tempest's orbs, the lashes' cracks, Dusk
//! Daggers' ring and the Dawnflare's passes.

use super::{CRACK, ORB, SPELL_HEIGHT, Spell, feet_of, moved};
use crate::{PlayerId, Room};
use combat::Fighter;
use combat::Status;
use combat::ticks;

impl Room {
    /// Lengthens a player's Shadow Lashes for a kill (Dread), once this tick's spells have stepped: a kill may come
    /// while they do.
    pub(crate) fn keep_lashes(&mut self, player: PlayerId) {
        self.spells.kept_longer.push(player);
    }

    /// A tick of every spell; one whose caster has left goes with them. What a spell sets off this tick (an orb, a
    /// crack) steps from the next.
    pub(crate) fn step_spells(&mut self) {
        self.spells.out = super::animas::animas_of(&self.spells.list).collect();
        let mut kept = Vec::new();
        for spell in std::mem::take(&mut self.spells.list) {
            let Some((caster, living)) = self.players.get(&spell.caster).map(|found| (found.fighter, found.living()))
            else {
                continue;
            };
            if let Some(next) = self.step_spell(spell, &caster, living) {
                kept.push(next);
            }
        }
        kept.append(&mut self.spells.list);
        for player in std::mem::take(&mut self.spells.kept_longer) {
            self.keep_lashes_longer(player, &mut kept);
        }
        self.spells.list = kept;
        self.spells.out.clear();
    }

    /// A tick of one spell; `living`, whether its caster stands alive (neither fallen in a fight nor killed by the
    /// section), which each Anima goes on only while they do.
    fn step_spell(&mut self, mut spell: Spell, caster: &Fighter, living: bool) -> Option<Spell> {
        let def = spell.def;
        match spell.kind {
            ORB => return self.step_orb(spell, caster),
            CRACK => {
                spell.age += 1;
                return (spell.age < spell.life).then_some(spell);
            }
            _ => {}
        }
        match def.key.as_str() {
            "tempest" => return self.step_tempest(spell, caster, living),
            "shadowLashes" => return self.step_lashes(spell, caster, living),
            "sunwell" => {
                // The ring goes with its caster, and with their fall, in a fight or to the section.
                spell.at = feet_of(caster);
                if !living {
                    return None;
                }
                // Linked heals by the share kept from the cast, so it heals alike whether its caster stays or goes.
                let lingers = Some(spell.last(Status::Linked.ticks()));
                for player in self.players_near(spell.at, spell.radius) {
                    if self.give(player, Status::Linked, lingers, Some(spell.caster)) {
                        self.spells.linked.insert(player, spell.shares.0);
                    }
                }
            }
            "dawnflare" => self.step_flare(&mut spell),
            "duskDaggers" if spell.age.is_multiple_of(ticks(def.every_s).max(1)) => {
                self.break_near(spell.caster, spell.at, (spell.radius, SPELL_HEIGHT), None);
                for foe in self.foes_near(spell.at, spell.radius, SPELL_HEIGHT) {
                    if self.spell_strikes(&spell, foe, spell.at, def.damage).is_some() {
                        self.give(foe, Status::Expose, Some(spell.last(Status::Expose.ticks())), Some(spell.caster));
                    }
                }
            }
            _ => {}
        }
        spell.age += 1;
        (spell.age < spell.life).then_some(spell)
    }

    /// The Dawnflare: flying its line, burning each foe near it once a pass (Exposing it with Searing), and turning
    /// back at its end for a second pass with Wings.
    fn step_flare(&mut self, flare: &mut Spell) {
        let def = flare.def;
        flare.at = moved(flare.at, flare.velocity);
        self.break_near(flare.caster, flare.at, (def.width, SPELL_HEIGHT), None);
        for foe in self.foes_near(flare.at, def.width, SPELL_HEIGHT) {
            if flare.struck.contains(&foe) {
                continue;
            }
            flare.struck.push(foe);
            let landed = self.spell_strikes(flare, foe, flare.at, def.damage).is_some();
            if landed && flare.fragment("searing").is_some() {
                self.give(foe, Status::Expose, Some(flare.last(Status::Expose.ticks())), Some(flare.caster));
            }
        }
        let pass = ticks(def.flight_s);
        if flare.age + 1 == pass && flare.life > pass {
            flare.velocity = flare.velocity.map(|part| -part);
            flare.heads = Some(flare.from);
            flare.struck.clear();
        }
    }
}
