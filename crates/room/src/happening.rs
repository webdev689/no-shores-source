//! What a fighter's tick sets off in its room: a swing heard, a blow landing on whoever it reaches, a shot leaving, a
//! feint, a drink's heal.

use super::*;

impl Room {
    /// What a fighter's tick set off, among `view`, everyone as it saw them: a blow landing on whoever it reaches, a
    /// shot leaving, a feint, a drink's heal.
    pub(crate) fn happened(
        &mut self,
        id: FighterId,
        fighter: &Fighter,
        happening: Option<Happening>,
        view: &[(FighterId, Fighter)],
    ) {
        self.struck(id, happening.as_ref());
        match happening {
            Some(Happening::Swung(attack)) => {
                self.swung(id, fighter);
                self.swings.push((id, attack));
            }
            // A lash's crack is the Shadow Lashes' own blow, judged as the spell it began under; a swing begun before
            // they took hold lands as one too, the weapon being put away (`animas.rs`).
            Some(Happening::Struck(attack)) if self.cracking(id) || combat::anima::lashing(fighter) => {
                self.crack(id, fighter, &attack);
            }
            Some(Happening::Struck(attack)) => {
                self.break_by_swing(id, fighter, &attack);
                self.sweep = struck(id, fighter, &attack, view, &self.blocks, &self.floor);
                // A player the foes leave be is struck by no sweep aimed at another.
                let swept: Vec<FighterId> = self.sweep.iter().copied().filter(|on| !self.spares(id, *on)).collect();
                for defender in swept {
                    let blow = self.empower(swing_blow(id, fighter, &attack, defender), defender);
                    let how = how_of_swing(&attack, defender);
                    if self.players.contains_key(&defender) {
                        let check = Check::Swing { striker: Box::new(*fighter), attack };
                        self.pending.push(Pending { blow, how, defender, tick: self.clock, check, scripted: false });
                    } else if let Some(then) = self.as_seen(defender, view) {
                        let loadout = self.striking(id);
                        self.judge_now(&blow, how, defender, &then, Some(loadout));
                    }
                }
                self.sweep.clear();
            }
            Some(Happening::Loosed(shot)) => {
                let shot = Shot { owner: id, ..shot };
                self.loosed.push(id);
                self.spent_shot(id);
                // A player's ball reaches its mark at once: judged among the foes as the player's screen showed them.
                if self.players.contains_key(&id) && combat::shots::shot_numbers(shot.ranged).0 <= 0.0 {
                    let stop = self.shoot_seen(&shot, view);
                    self.lines.push(combat::shots::stopped_line(&shot, stop));
                } else {
                    let loosed = self
                        .held(id, gear::Slot::Ranged)
                        .map(|held| power::Loosed { aimed: power::aimed(&shot), ..held });
                    self.shots.push((shot, loosed));
                }
            }
            Some(Happening::Feinted(_)) => self.tell(EventKind::Feinted, None, id, id, 0.0),
            Some(Happening::Drank(healed)) => self.tell(EventKind::Healed, None, id, id, healed),
            _ => {}
        }
    }
}
