//! Each tick of the spells that last or move (`spells.rs`): the Sunwell's Link, the Duskraven riding its caster and
//! loosing bolts, Dusk Daggers' ring, Tempest's orbs, the Dawnflare's passes and each bolt's flight.

use super::{
    BOLT, BOLT_REACHES, SPELL_HEIGHT, STRIKE_REACH, Spell, distance, enemy, moved, shoulder_of, touches, toward, turned,
};
use crate::{PlayerId, Room};
use combat::Fighter;
use combat::Status;
use combat::fighter::FighterId;
use combat::ticks;
use combat::tuning::BODY_RADIUS;
use movement::TICK_SECONDS;

impl Room {
    /// Lengthens a player's Duskravens for a kill (Dread), once this tick's spells have stepped: a kill may come
    /// while they do.
    pub(crate) fn keep_ravens(&mut self, player: PlayerId) {
        self.spells.kept_longer.push(player);
    }

    /// A tick of every spell; one whose caster has left goes with them. Bolts a raven looses this tick fly from the
    /// next.
    pub(crate) fn step_spells(&mut self) {
        let mut kept = Vec::new();
        for spell in std::mem::take(&mut self.spells.list) {
            let Some(caster) = self.players.get(&spell.caster).map(|found| found.fighter) else { continue };
            if let Some(next) = self.step_spell(spell, &caster) {
                kept.push(next);
            }
        }
        kept.append(&mut self.spells.list);
        for player in std::mem::take(&mut self.spells.kept_longer) {
            let ravens = kept.iter_mut().filter(|spell| spell.caster == player && spell.kind != BOLT);
            // Dread's seconds by the Core and the lasting each raven was cast with.
            for raven in ravens.filter(|spell| spell.def.key == "duskraven") {
                raven.life += raven.fragment("dread").map_or(0, |dread| raven.last(ticks(dread.more_s)));
            }
        }
        self.spells.list = kept;
    }

    fn step_spell(&mut self, mut spell: Spell, caster: &Fighter) -> Option<Spell> {
        let def = spell.def;
        if spell.kind == BOLT {
            return self.step_bolt(spell);
        }
        match def.key.as_str() {
            "tempest" => return self.step_orb(spell, caster),
            "sunwell" => {
                // Linked heals by the share kept from the cast, so it heals alike whether its caster stays or goes.
                let lingers = Some(spell.last(Status::Linked.ticks()));
                for player in self.players_near(spell.at, spell.radius) {
                    if self.give(player, Status::Linked, lingers, Some(spell.caster)) {
                        self.spells.linked.insert(player, spell.shares.0);
                    }
                }
            }
            "dawnflare" => self.step_flare(&mut spell),
            "duskraven" => {
                spell.at = shoulder_of(caster);
                if caster.dead() {
                    return None;
                }
                if spell.age.is_multiple_of(ticks(def.every_s).max(1)) {
                    spell.seeks = self.nearest_foe(spell.at, def.reach);
                    let life = ticks(BOLT_REACHES * def.reach / def.speed.max(1.0));
                    let bolt = Spell { kind: BOLT, age: 0, life, radius: 0.0, ..spell.clone() };
                    if spell.seeks.is_some() {
                        self.add_spell(bolt);
                    }
                }
            }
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

    /// An orb: riding its caster until its turn to leave; then seeking the nearest foe within its reach, keeping it
    /// while it lives and stays in reach, turning toward it as fast as it may, and spent on the first foe it strikes.
    fn step_orb(&mut self, mut orb: Spell, caster: &Fighter) -> Option<Spell> {
        if orb.wait > 0 {
            orb.wait -= 1;
            orb.at = caster.chest();
            return Some(orb);
        }
        let def = orb.def;
        let chest_of = |room: &Room, id: FighterId| {
            room.foes.get(&id).filter(|foe| !foe.fighter.dead()).map(|foe| foe.fighter.chest())
        };
        let kept = orb.seeks.filter(|id| chest_of(self, *id).is_some_and(|chest| distance(orb.at, chest) <= def.reach));
        orb.seeks = kept.or_else(|| self.nearest_foe(orb.at, def.reach));
        if let Some(chest) = orb.seeks.and_then(|id| chest_of(self, id)) {
            let way = turned(toward([0.0; 3], orb.velocity), toward(orb.at, chest), def.turn_per_s * TICK_SECONDS);
            orb.velocity = way.map(|part| part * def.speed);
        }
        orb.at = moved(orb.at, orb.velocity);
        if self.break_at(orb.caster, orb.at, STRIKE_REACH) {
            return None;
        }
        let struck = self
            .foes
            .iter()
            .find(|(id, foe)| enemy(&foe.fighter) && !self.untouched(**id) && touches(orb.at, &foe.fighter));
        if let Some(foe) = struck.map(|(id, _)| *id) {
            self.spell_strikes(&orb, foe, orb.at, def.damage);
            return None;
        }
        orb.age += 1;
        (orb.age < orb.life).then_some(orb)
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

    /// A Duskraven's bolt: flying at its foe, spent if the foe falls first; striking it, Exposing it and healing its
    /// caster half what it took (all with Hunger).
    fn step_bolt(&mut self, mut bolt: Spell) -> Option<Spell> {
        let def = bolt.def;
        let foe = bolt.seeks?;
        let chest = self.foes.get(&foe).filter(|found| !found.fighter.dead())?.fighter.chest();
        let step = def.speed * TICK_SECONDS;
        if distance(bolt.at, chest) <= step + BODY_RADIUS + STRIKE_REACH {
            let took = self.spell_strikes(&bolt, foe, bolt.at, def.damage)?;
            self.give(foe, Status::Expose, Some(bolt.last(Status::Expose.ticks())), Some(bolt.caster));
            let share = bolt.fragment("hunger").map_or(def.heal_share, |hunger| hunger.heal_share);
            self.heal(bolt.caster, took * share);
            return None;
        }
        bolt.velocity = toward(bolt.at, chest).map(|part| part * def.speed);
        bolt.at = moved(bolt.at, bolt.velocity);
        if self.break_at(bolt.caster, bolt.at, STRIKE_REACH) {
            return None;
        }
        bolt.age += 1;
        (bolt.age < bolt.life).then_some(bolt)
    }
}
