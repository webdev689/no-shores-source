//! Where a layout's activities will stand, marked as it is laid out so the systems that come later find their places
//! ready: where players come ashore or in, the gates into other nodes, and where foes hold ground.

use crate::areas::Area;
use crate::brief::AreaKind;
use serde::Serialize;

/// What a site is for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SiteKind {
    /// Where players come ashore.
    Landing,
    /// A way into an instance; the site names it.
    Gate,
    /// Where foes hold ground.
    Foes,
}

/// A site: what it is for, where, how much ground it takes, and what it holds or leads to.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Site {
    pub kind: SiteKind,
    pub at: [f64; 2],
    pub radius: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub holds: Option<String>,
}

/// Marks a layout's sites: a landing at each place players arrive at, a gate at each way into an instance, and foes
/// holding every other area but a hamlet, a farm or a mill, a Breach's hollow and a guild's plot.
#[must_use]
pub fn mark(areas: &[Area]) -> Vec<Site> {
    let mut sites = Vec::new();
    let site = |kind: SiteKind, at: [f64; 2], radius: f64, holds: Option<String>| Site { kind, at, radius, holds };
    for area in areas {
        match area.kind {
            AreaKind::Landing | AreaKind::Entrance => sites.push(site(SiteKind::Landing, area.at, area.radius, None)),
            AreaKind::Gate => sites.push(site(SiteKind::Gate, area.at, area.radius, area.leads_to.clone())),
            _ => {}
        }
        let held = !matches!(
            area.kind,
            AreaKind::Hamlet
                | AreaKind::Farm
                | AreaKind::Mill
                | AreaKind::Landing
                | AreaKind::Entrance
                | AreaKind::Gate
                | AreaKind::Wilds
                | AreaKind::Breach
                | AreaKind::Plot
        );
        if held {
            sites.push(site(SiteKind::Foes, area.at, area.radius * 0.8, Some(area.name.clone())));
        }
    }
    sites
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hamlets_farms_and_mills_hold_no_foes() {
        let area = |kind: AreaKind, x: f64| Area {
            kind,
            name: format!("{kind:?}"),
            at: [x, 0.0],
            radius: 40.0,
            leads_to: None,
        };
        let homes = [area(AreaKind::Hamlet, -200.0), area(AreaKind::Farm, -100.0), area(AreaKind::Mill, 0.0)];
        let held = [area(AreaKind::Camp, 100.0), area(AreaKind::Tower, 200.0)];
        let sites = mark(&[&homes[..], &held[..]].concat());
        let holds =
            |name: &str| sites.iter().any(|site| site.kind == SiteKind::Foes && site.holds.as_deref() == Some(name));
        for area in &homes {
            assert!(!holds(&area.name), "{} holds no foes", area.name);
        }
        for area in &held {
            assert!(holds(&area.name), "{} holds foes", area.name);
        }
    }
}
