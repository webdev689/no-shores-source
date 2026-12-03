//! The engagement course, as DFO's: far off it steers to intercept; a quarry running from it the captain runs down
//! astern and then sheers out to its beam; else it brings the side that costs least to bear on where its balls will
//! meet it, bent off the beam to open or close its range, and once presented keeps station with sail.

use super::*;

impl Captain {
    pub(super) fn engage(
        &mut self,
        vessel: &Own,
        enemy: &Sighting,
        apart: f64,
        is_water: &impl Fn(f64, f64) -> bool,
    ) -> Plan {
        let ship = vessel.ship;
        let range = self.build.range_m.max(self.dead_zone);
        let [beam, depth] = aim::hull_span(
            [ship.x, ship.y],
            [enemy.ship.x, enemy.ship.y],
            Some(enemy.ship.heading),
            vessel.arms,
            arms_of(enemy.hull),
        );
        let reach =
            lay(ship, vessel.pose, vessel.arms, Side::Starboard, vessel.guns.load, 0.0, None).reach + beam + depth;
        let enemy_velocity = self.enemy_velocity.unwrap_or_else(|| velocity_of(&enemy.ship));
        let own = pace(vessel.hull, vessel.wind, self.way_share(vessel));
        let (me, them) = ([ship.x, ship.y], [enemy.ship.x, enemy.ship.y]);
        let my = velocity_of(ship);
        let rate = swing_rate(ship, vessel.hull).max(1.0).to_radians();
        // Its own way toward the enemy, and the range a turn of `turn` (radians) closes: its turning circle's advance
        // and its helm's ease, so it comes round to its broadside as the range comes to its reach, not after it.
        let toward = ((my[0] * (them[0] - me[0]) + my[1] * (them[1] - me[1])) / apart.max(1e-6)).max(0.0);
        let closes = |turn: f64| toward * (libm::sin(turn.abs().min(90.0_f64.to_radians())) / rate + 4.0 * TURN_TAU);
        if apart - closes(90.0_f64.to_radians()) > (range * CLOSE_FROM).max(reach) {
            self.present = None;
            return Plan { want: intercept(me, own, them, enemy_velocity).1, sails: 1.0, track: false };
        }
        let relative = [enemy_velocity[0] - my[0], enemy_velocity[1] - my[1]];
        let away = (enemy_velocity[0] * (them[0] - me[0]) + enemy_velocity[1] * (them[1] - me[1])) / apart.max(1e-6);
        if length(enemy_velocity[0], enemy_velocity[1]) > 0.3 {
            let running = heading_to([0.0, 0.0], enemy_velocity);
            let off_bow = wrap(heading_to(them, me) - running).abs();
            if away > CHASE_AWAY * own && off_bow > ABAFT_DEG.to_radians() {
                let (_, starboard) = frame(running);
                let side =
                    if (me[0] - them[0]) * starboard[0] + (me[1] - them[1]) * starboard[1] >= 0.0 { 1.0 } else { -1.0 };
                let out = if apart > range * CHASE_SHEER { 0.0 } else { range };
                self.present = None;
                // Run down with its bow guns loaded, it steers for their lead, not its own intercept: a runner a few
                // degrees off that line never comes under them.
                if let Some(chasers) = self.chaser_lead(vessel, me, them, relative).filter(|_| out == 0.0) {
                    return Plan { want: heading_to(me, chasers), sails: 1.0, track: false };
                }
                let berth = [them[0] + starboard[0] * side * out, them[1] + starboard[1] * side * out];
                return Plan { want: intercept(me, own, berth, enemy_velocity).1, sails: 1.0, track: false };
            }
        }
        let lead = lead_point(me, them, relative, vessel.guns.gun().speed);
        let reach_held = reach * aim::RUN_OUT_REACH;
        let abeam_of = |side: Side| wrap(heading_to(me, lead) - (side.sign() * 90.0).to_radians());
        let holds_lead = |present: Option<Present>, side: Side| {
            let to_lead = distance(me, lead);
            if present.is_some_and(|held| held.side == side && held.lays) {
                return to_lead <= reach_held;
            }
            let turn = wrap(abeam_of(side) - ship.heading);
            let round = turn.abs() / rate + 4.0 * TURN_TAU + aim::RUN_OUT_S;
            to_lead - closes(turn) + away.max(0.0) * round <= reach_held
        };
        let close_in = if away > 0.0 {
            libm::asin(((away + CHASE_MARGIN * own) / length_of(ship).max(0.5)).clamp(0.0, 1.0))
        } else {
            0.0
        };
        let dead = self.dead_zone;
        let bend = |present: Option<Present>, side: Side| {
            let coming = apart - closes(wrap(abeam_of(side) - ship.heading));
            let in_reach = coming <= reach && apart >= (range * POINT_BLANK).max(dead);
            if vessel.guns.ready(side) && in_reach && holds_lead(present, side) {
                return 0.0;
            }
            if apart < dead {
                return (-2.0 * RANGE_BEND_DEG).to_radians();
            }
            let bent = (((apart - range) / range).clamp(-1.0, 1.0) * RANGE_BEND_DEG).to_radians();
            if apart > range { bent.max(close_in) } else { bent }
        };
        let heading_for = |present: Option<Present>, side: Side| {
            wrap(heading_to(me, lead) - side.sign() * (90.0_f64.to_radians() - bend(present, side)))
        };
        if self.present.is_none_or(|held| self.clock - held.at >= NAV_EVERY_S) {
            let look = self.lookout(vessel);
            let near = land::Lookout { near: f64::INFINITY, ..look };
            let cost = |side: Side| {
                let heading = heading_for(self.present, side);
                let turn = wrap(heading - ship.heading).abs() / rate;
                let foul = if course_clear(me, heading, look.near, is_water, &near) { 0.0 } else { 1e4 };
                turn.max(vessel.guns.left(side)) + foul
            };
            let held = self.present.map(|present| present.side);
            let weighed =
                |side: Side| cost(side) + if held.is_some_and(|kept| kept != side) { SIDE_HOLD_S } else { 0.0 };
            let best = [Side::Starboard, Side::Port].into_iter().fold(held.unwrap_or(Side::Starboard), |best, side| {
                if weighed(side) < weighed(best) { side } else { best }
            });
            let lays = held == Some(best) && self.present.is_some_and(|present| present.lays);
            self.present = Some(Present { side: best, at: self.clock, lays });
        }
        let Some(present) = self.present else {
            return Plan { want: heading_to(me, them), sails: 1.0, track: false };
        };
        let want = heading_for(Some(present), present.side);
        self.present = Some(Present { lays: bend(Some(present), present.side) == 0.0, ..present });
        let presented = vessel.guns.ready(present.side)
            && apart <= reach * PRESENT_WITHIN
            && wrap(want - ship.heading).abs() < 30.0_f64.to_radians();
        if !presented {
            return Plan { want, sails: 1.0, track: true };
        }
        let (forward, _) = frame(ship.heading);
        let wanted = enemy_velocity[0] * forward[0]
            + enemy_velocity[1] * forward[1]
            + PRESENT_GAIN * ((lead[0] - me[0]) * forward[0] + (lead[1] - me[1]) * forward[1]);
        let best = (own * point_of_sail(off_run_deg(forward, vessel.wind))).max(0.5);
        Plan { want, sails: (wanted / best).clamp(PRESENT_SAILS, 1.0), track: true }
    }

    /// Where its bow guns lay for the enemy at `them` coming on at `relative` to it, while they are loaded and that
    /// lead lies within their reach as they run out and outside their dead zone.
    fn chaser_lead(&self, vessel: &Own, me: [f64; 2], them: [f64; 2], relative: [f64; 2]) -> Option<[f64; 2]> {
        if !vessel.guns.ready(Side::Bow) {
            return None;
        }
        let lead = lead_point(me, them, relative, vessel.guns.gun().speed);
        let reach = lay(vessel.ship, vessel.pose, vessel.arms, Side::Bow, vessel.guns.load, 0.0, None).reach;
        let out = distance(me, lead);
        (out <= reach * aim::RUN_OUT_REACH && out >= self.bow_dead_zone).then_some(lead)
    }
}
