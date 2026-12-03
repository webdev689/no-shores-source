//! What a fighter's tick sets off in its room: a swing heard, a blow landing on whoever it reaches, a shot leaving, a
//! feint, a drink's heal; and what a player's Craft counts of each (`crafts.rs`).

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
        self.crafts_held(id, fighter);
        match happening {
            Some(Happening::Swung(attack)) => {
                self.swung(id, fighter);
                self.swings.push((id, attack));
                // The weapon's crafts count its own swings: a crack is the lashes', the weapon put away.
                if !combat::anima::lashing(fighter) {
                    self.crafts_swung(id, &attack);
                }
            }
            // A lash's crack is the Shadow Lashes' own blow, judged as the spell it began under; a swing begun before
            // they took hold lands as one too, the weapon being put away (`animas.rs`).
            Some(Happening::Struck(attack)) if self.cracking(id) || combat::anima::lashing(fighter) => {
                self.crack(id, fighter, &attack);
            }
            Some(Happening::Struck(attack)) => {
                self.break_by_swing(id, fighter, &attack);
                let further = self.agile_reach(id);
                self.sweep = struck((id, fighter), &attack, further, view, &self.blocks, &self.floor);
                // A player the foes leave be is struck by no sweep aimed at another.
                let swept: Vec<FighterId> = self.sweep.iter().copied().filter(|on| !self.spares(id, *on)).collect();
                // Cleave counts the foes the swing can touch: none still arriving, nor one fallen since.
                let reached = swept.iter().filter(|on| !self.sets_aside(id, **on)).count();
                let mut landed = false;
                for defender in swept {
                    let seen = self.as_seen(defender, view);
                    let blow = self.empower(swing_blow(id, fighter, &attack, defender), defender);
                    let blow = self.swept_harder(blow, fighter, seen.as_ref(), reached);
                    let how = how_of_swing(&attack, defender);
                    if self.players.contains_key(&defender) {
                        let check = Check::Swing { striker: Box::new(*fighter), attack };
                        self.pending.push(Pending { blow, how, defender, tick: self.clock, check, scripted: false });
                    } else if let Some(then) = seen {
                        let loadout = self.striking(id);
                        // Only a blow the room settled counts toward Agile's row, never one set aside.
                        let verdict = self.judge_now(&blow, how, defender, &then, Some(loadout));
                        landed |= verdict.is_some_and(|verdict| {
                            matches!(
                                verdict,
                                Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. }
                            )
                        });
                    }
                }
                self.sweep.clear();
                self.agile_counted(id, landed);
            }
            Some(Happening::Loosed(shot)) => {
                let shot = self.quickdrawn(id, Shot { owner: id, ..shot });
                self.loosed.push(id);
                self.spent_shot(id);
                // A player's ball reaches its mark at once: judged among the foes as the player's screen showed them.
                if self.players.contains_key(&id) && combat::shots::shot_numbers(shot.ranged).0 <= 0.0 {
                    let stop = self.shoot_seen(&shot, view);
                    self.lines.push(combat::shots::stopped_line(&shot, stop));
                } else {
                    let crit = self.full_draw(id, fighter, &shot);
                    let loosed = self.held(id, gear::Slot::Ranged).map(|held| power::Loosed {
                        aimed: power::aimed(&shot),
                        crit,
                        ..held
                    });
                    self.shots.push((shot, loosed));
                }
            }
            Some(Happening::Feinted(_)) => self.tell(EventKind::Feinted, None, id, id, 0.0),
            Some(Happening::Drank(healed)) => self.tell(EventKind::Healed, None, id, id, healed),
            _ => {}
        }
    }
}
