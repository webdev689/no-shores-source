//! Who rides: a player with a horse worn in the Mount slot, never on a ship's deck, and only onto their own horse (the
//! one they came riding, or one standing within reach: `horses.rs`), whatever their page says; and a player on foot
//! shows others no horse, so a page cannot show one the character does not ride. A player whistling shows the whistle.

use crate::horses::WHISTLE_TICKS;
use crate::players::{Input, Shown};
use crate::{Floor, PlayerId, Room};

/// The whistle's frames, played over its ticks.
const WHISTLE_FRAMES: u32 = 4;

impl Room {
    /// Takes a page's mounted input only from a player who may ride it, standing their horse beside them as they get
    /// down; while they are on foot shows its horse move as the body's own (walking while it moves, else standing);
    /// and while they whistle, the whistle, and never a whistle once it ends.
    pub(crate) fn ride(&mut self, player: PlayerId, input: &mut Input) {
        let on_deck = matches!(self.floor, Floor::Deck(_));
        let Some(found) = self.players.get(&player) else { return };
        let body = found.fighter.body;
        // Tempest and the Shadow Lashes hold the hands: no mounting while either is out.
        let held = combat::anima::holds_hands(&found.fighter);
        let lets = found.character.may_ride() && !on_deck && !held && found.steed.lets_ride(&body);
        let riding = input.intent.controls.mounted && lets;
        let aside = if found.mounted && !riding { self.aside(&body) } else { [body.x, body.y, body.z] };
        let Some(found) = self.players.get_mut(&player) else { return };
        found.steed.rode(riding, aside, body.facing, found.claimed);
        found.steed.look = input.intent.controls.yaw;
        input.intent.controls.mounted = riding;
        found.mounted = riding;
        let facing = input.shown.facing;
        if let Some(ticks) = found.steed.whistle {
            let frame = u16::try_from(ticks * WHISTLE_FRAMES / WHISTLE_TICKS).unwrap_or(0);
            input.shown = Shown { anim: "whistle".to_owned(), frame, facing };
        } else if (!found.mounted && input.shown.anim.starts_with("horse")) || input.shown.anim == "whistle" {
            let anim = if found.fighter.body.moving { "walk" } else { "idle" };
            input.shown = Shown { anim: anim.to_owned(), frame: 0, facing };
        }
    }
}
