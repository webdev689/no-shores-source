//! A ranged weapon raised to aim and a shot leaving it: the draw a bow charges through, the aimed shot's bearing and
//! power, and the reload after.

use crate::arms::Ranged;
use crate::fighter::{Action, Fighter, Intent};
use crate::shots::{BRACE_GAP, DRAW_FULL, Shot, by_foe, drawn_power, loose, shot_numbers, toward};
use crate::sight::{apart, bearing};
use crate::step::Happening;
use crate::tuning::BODY_RADIUS;

/// The bearing an aimed shot flies along: at the aim's mark, or along the look without one or with one inside the
/// fighter's own round across the ground (straight below or above, it has no bearing of its own).
fn aimed_bearing(next: &Fighter, intent: &Intent) -> f64 {
    let at = [next.body.x, next.body.y];
    let mark = intent.combat.mark.map(|mark| [mark[0], mark[1]]).filter(|mark| apart(at, *mark) >= BODY_RADIUS);
    mark.map_or(intent.controls.yaw, |mark| bearing(at, mark))
}

/// A ranged weapon held up to aim while the aim is held, a bow charging: a pull of the trigger fires the aimed shot
/// onto the aim's mark (an arrow laid high enough for its fall) or along the look, at the power its aiming has
/// reached (a foe's at a quick shot's); letting the aim go lowers it unfired.
pub(crate) fn draw(next: &mut Fighter, elapsed: u32, intent: &Intent, pulled: bool) -> Option<Happening> {
    let input = &intent.combat;
    let Some(ranged) = next.arms.ranged.filter(|_| input.aim) else {
        next.action = Action::Idle;
        return None;
    };
    if pulled && next.loaded() {
        let (chest, heading) = (next.chest(), aimed_bearing(next, intent));
        let pitch = input.mark.map_or(input.pitch, |mark| toward(ranged, chest, mark).1);
        // A foe's drawn shot strikes as a quick one: the aimed shot's power is a player's alone. A quicker draw, or a
        // Hasted one, reaches its power sooner.
        let player = next.is_player();
        let pace = crate::status::quickened(next) / next.trim.draw;
        let drawn = (f64::from(elapsed) * pace).round().min(f64::from(DRAW_FULL)) as u32;
        let power = if player { drawn_power(ranged, drawn, &next.trim, next.might) } else { next.might };
        let shot = loose(0, ranged, chest, heading, pitch, power);
        return Some(shoot(next, if player { shot } else { by_foe(&shot) }));
    }
    next.action = Action::Draw { elapsed: (elapsed + 1).min(DRAW_FULL) };
    None
}

/// A shot leaving: one of its ammunition spent, the weapon reloads, its arms pointing the way the shot flies (an aimed
/// one's turned back to the look by `aim`). A double pistolet's right shot waits only for its firing frames, the
/// left's for the reload of both.
pub(crate) fn shoot(next: &mut Fighter, shot: Shot) -> Happening {
    next.ammo = next.ammo.map(|left| left.saturating_sub(1));
    next.kept.shoot = 0;
    let right = shot.ranged == Ranged::DoublePistolet && !next.fired_right;
    next.fired_right = right;
    let reloads = if next.is_player() {
        crate::tiers::ranged_tiers(shot.ranged).reload.of(crate::tiers::RELOAD)
    } else {
        shot_numbers(shot.ranged).3
    };
    let reload = if right {
        f64::from(BRACE_GAP)
    } else {
        f64::from(reloads) * next.trim.reload / crate::status::quickened(next)
    };
    next.action = Action::Reload { left: reload.round().max(1.0) as u32 };
    next.aim = crate::sight::bearing([0.0, 0.0], [shot.velocity[0], shot.velocity[1]]);
    Happening::Loosed(shot)
}
