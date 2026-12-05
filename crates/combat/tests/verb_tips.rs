//! The verbs' tips the page shows (content/arts/verbs.json) say the numbers the statuses deal in.

use combat::status::{CHARGE_IMMUNE, CRIT_TIMES, EXPOSE_TIMES, HASTE_TIMES, LINKED_HEAL, LINKED_TIMES};
use combat::tuning::STAGGER_TAKEN;
use movement::body::TICK_SECONDS;

const TIPS: &str = include_str!("../../../content/arts/verbs.json");

/// A multiplier as a tip says it: "15%" for 1.15.
fn more(times: f64) -> String {
    format!("{}%", ((times - 1.0) * 100.0).round())
}

#[test]
fn each_tip_says_its_status_numbers() {
    let seconds = (f64::from(CHARGE_IMMUNE) * TICK_SECONDS).round();
    for said in [
        format!("dealing {CRIT_TIMES} times damage"),
        format!("takes {} more damage from everyone", more(EXPOSE_TIMES)),
        format!(
            "takes {} more damage then, except from a riposte. It cannot be Charged again for {seconds} seconds",
            more(STAGGER_TAKEN)
        ),
        format!("reload {} faster", more(HASTE_TIMES)),
        format!("heal up to {LINKED_HEAL} health a second and deal {} more damage", more(LINKED_TIMES)),
    ] {
        assert!(TIPS.contains(&said), "content/arts/verbs.json should say \"{said}\"");
    }
}
