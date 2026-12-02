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
                self.swings.push((id, attack));
                self.crafts_swung(id, &attack);
            }
            Some(Happening::Struck(attack)) => {
                self.break_by_swing(id, fighter, &attack);
                let further = self.agile_reach(id);
                self.sweep = struck((id, fighter), &attack, further, view, &self.blocks, &self.floor);
                // A player the foes leave be is struck by no sweep aimed at another.
                let swept: Vec<FighterId> = self.sweep.iter().copied().filter(|on| !self.spares(id, *on)).collect();
                let (reached, mut landed) = (swept.len(), false);
                for defender in swept {
                    let blow =
                        self.cleaved(self.empower(swing_blow(id, fighter, &attack, defender), defender), reached);
                    let how = how_of_swing(&attack, defender);
                    if self.players.contains_key(&defender) {
                        let check = Check::Swing { striker: Box::new(*fighter), attack };
                        self.pending.push(Pending { blow, how, defender, tick: self.clock, check });
                    } else if let Some(then) = self.as_seen(defender, view) {
                        let loadout = self.striking(id);
                        let verdict = self.judge_now(&blow, how, defender, &then, Some(loadout));
                        landed |= matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. })
                            || matches!(verdict, Verdict::GuardBroken { .. });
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
