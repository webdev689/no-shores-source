//! A week's web of an island's passages: three zones at the first depth, one behind each mouth, then three or four at
//! each depth to the twentieth, each lying across the island along its spine at its depth; the ways on, each zone to
//! one to three of the next depth's beside it (two at least where two lie beside it), so ways cross and meet, every
//! zone with a way in; each zone's name; and the week's public way, a zone at each depth. It is drawn from the island
//! and the week alone.

use crate::island::Island;
use crate::zone::{Current, Deal, Form, Ground, Mission, Size, Zone};
use crate::{DEPTHS, LAMP_CEILING_M, has_lamp};
use gear::activities::Modifier;
use isle::draws::{Draws, mix};

/// How far apart zones of one depth lie across the spine, metres.
pub const LANE_M: f64 = 14_000.0;
/// The share of zones laid under ground, the rest hollows above it.
const UNDER_SHARE: f64 = 0.5;
/// The deals' weights: skirmish, mission, vault, vein and reliquary.
const DEALS: [(u32, u8); 5] = [(30, 0), (35, 1), (10, 2), (12, 3), (13, 4)];
/// The forms' weights above ground.
const FORMS: [(u32, Form); 6] = [
    (22, Form::Hollow),
    (20, Form::Ravine),
    (16, Form::Shelves),
    (16, Form::Court),
    (12, Form::Strand),
    (14, Form::Grove),
];
/// The styles under ground at each five depths, the shallowest first.
const STYLES: [&[&str]; 4] = [
    &["chalk", "chalk", "caverns", "mines"],
    &["chalk", "barrow", "cells", "mines"],
    &["barrow", "crypt", "halls", "caverns"],
    &["barrow", "sanctum", "crypt", "halls"],
];

/// The web of an island's passages for a week.
#[derive(Clone, Debug, PartialEq)]
pub struct Web {
    pub island: &'static Island,
    pub week: u64,
    /// Every zone, the shallowest first, each depth's in its lanes' order.
    pub zones: Vec<Zone>,
    /// The zone behind each of the island's mouths, in the mouths' order.
    pub mouths: Vec<u16>,
}

/// A whole number of `weights`' kinds, each as likely as its weight.
fn weighted<Kind: Copy>(weights: &[(u32, Kind)], draws: &mut Draws) -> Kind {
    let total: u32 = weights.iter().map(|(weight, _)| weight).sum();
    let mut left = (draws.unit() * f64::from(total)) as u32;
    for &(weight, kind) in weights {
        if left < weight {
            return kind;
        }
        left -= weight;
    }
    weights[weights.len() - 1].1
}

/// The island's seed: its id's, as the dungeons name theirs.
fn island_seed(island: &Island) -> u64 {
    u64::from(dungeon::lane::named(&format!("passages:{}", island.id)))
}

/// A size, larger past depth 10 and at least medium where a lamp, a vault or a Hold under ground needs the room.
fn size_of(depth: u8, least: Size, draws: &mut Draws) -> Size {
    let weights = if depth > 10 {
        [(15, Size::Small), (45, Size::Medium), (40, Size::Large)]
    } else {
        [(40, Size::Small), (35, Size::Medium), (25, Size::Large)]
    };
    weighted(&weights, draws).max(least)
}

/// A zone's ground once its deal is drawn: a Hold's ring wants a great room under ground (`under::ring_clear`), which
/// the cells never lay, so a Hold drawn in them is laid in the next of its depth's styles that does.
fn held_ground(ground: Ground, deal: Deal, leg: &[&str]) -> Ground {
    let rings = |key: &str| dungeon::style_of(key).is_some_and(|style| style.lays_great_rooms());
    match ground {
        Ground::Under { style } if deal == Deal::Mission(Mission::Hold) && !rings(&style) => {
            let at = leg.iter().position(|key| *key == style).unwrap_or(0);
            let next = leg.iter().cycle().skip(at + 1).take(leg.len()).find(|key| rings(key));
            Ground::Under { style: next.map_or(style, |key| (*key).to_owned()) }
        }
        ground => ground,
    }
}

/// A deal for a zone that holds no lamp: a vault only under ground, a mission in its place above.
fn deal_of(under: bool, draws: &mut Draws) -> Deal {
    let mission = |draws: &mut Draws| Deal::Mission(*draws.pick(&Mission::ALL).unwrap_or(&Mission::Hold));
    match weighted(&DEALS, draws) {
        1 => mission(draws),
        2 if under => Deal::Vault,
        2 => mission(draws),
        3 => Deal::Vein,
        4 => Deal::Reliquary,
        _ => Deal::Skirmish,
    }
}

impl Web {
    /// The web an island's passages lay in a week.
    #[must_use]
    pub fn of(island: &'static Island, week: u64) -> Self {
        let seed = mix(island_seed(island), week);
        let modifiers = gear::passages::week_modifiers(&island.id, week);
        let mut zones: Vec<Zone> = Vec::new();
        let mut depths: Vec<Vec<u16>> = Vec::new();
        for depth in 1..=DEPTHS {
            let mut draws = Draws::of(seed, u64::from(depth));
            let width = if depth == 1 { island.mouths.len().max(1) } else { 3 + usize::from(draws.unit() < 0.5) };
            let mut row = Vec::new();
            for lane in 0..width {
                let number = u16::try_from(zones.len()).unwrap_or(u16::MAX);
                let zone_seed = mix(seed, u64::from(depth) * 64 + lane as u64);
                zones.push(Self::zone(island, (depth, lane, width), (number, &modifiers), zone_seed));
                row.push(number);
            }
            depths.push(row);
        }
        for depth in 0..depths.len().saturating_sub(1) {
            let mut draws = Draws::of(seed, 100 + depth as u64);
            Self::link(&mut zones, (&depths[depth], &depths[depth + 1]), &mut draws);
        }
        crate::names::name(island, &mut zones);
        Self::mark_public_way(&mut zones, depths.first().map_or(&[], Vec::as_slice), &mut Draws::of(seed, 300));
        let mouths = depths.first().cloned().unwrap_or_default();
        Web { island, week, zones, mouths }
    }

    /// The week's public way: a zone at the first depth, then at each depth one of the ways on from the last, so
    /// players in public rooms meet along it.
    fn mark_public_way(zones: &mut [Zone], first: &[u16], draws: &mut Draws) {
        let mut at = draws.pick(first).copied();
        while let Some(number) = at {
            let Some(zone) = zones.get_mut(usize::from(number)) else { break };
            zone.public = true;
            at = draws.pick(&zone.onward).copied();
        }
    }

    /// One zone at a lane of a depth `width` zones wide: its ground drawn, laid along the spine, its currents clear of
    /// the week's `modifiers`; named once the web is whole.
    fn zone(
        island: &Island,
        (depth, lane, width): (u8, usize, usize),
        (number, modifiers): (u16, &[Modifier]),
        seed: u64,
    ) -> Zone {
        let mut draws = Draws::of(seed, 1);
        let lamp = has_lamp(depth);
        let (spine_at, way) = island.along(f64::from(depth));
        let across = (lane as f64 - (width as f64 - 1.0) / 2.0) * LANE_M;
        // Across the spine is the way turned a quarter: x east, y south.
        let at = [spine_at[0] - way[1] * across, spine_at[1] + way[0] * across];
        let leg = STYLES[usize::from((depth - 1) / 5).min(STYLES.len() - 1)];
        let ground = if draws.unit() < UNDER_SHARE {
            // A lamp's zone is laid only in a style with rooms tall enough to stand the lamp in.
            let fits =
                |key: &&&str| !lamp || dungeon::style_of(key).is_some_and(|style| style.heights.1 >= LAMP_CEILING_M);
            let styles: Vec<&str> = leg.iter().filter(fits).copied().collect();
            Ground::Under { style: (*draws.pick(&styles).unwrap_or(&"caverns")).to_owned() }
        } else {
            Ground::Open { form: weighted(&FORMS, &mut draws) }
        };
        let under = matches!(ground, Ground::Under { .. });
        let deal = if lamp { Deal::Lamp } else { deal_of(under, &mut draws) };
        let ground = held_ground(ground, deal, leg);
        // A Hold under ground wants a great room for its ring, which one block seldom lays.
        let held = under && deal == Deal::Mission(Mission::Hold);
        let least = if lamp || deal == Deal::Vault || held { Size::Medium } else { Size::Small };
        let size = size_of(depth, least, &mut draws);
        let currents = Current::draw(depth, deal, modifiers, &mut draws);
        let lane = u8::try_from(lane).unwrap_or(u8::MAX);
        let (name, onward, public) = (String::new(), Vec::new(), false);
        Zone { number, depth, lane, at, ground, size, deal, currents, seed, name, onward, public }
    }

    /// The ways on from one depth's zones to the next's: each to one to three of those beside it across the spine,
    /// the nearest always and two at least where two lie beside it, so a way is chosen; then every zone of the next
    /// depth left without a way in given one from the nearest.
    fn link(zones: &mut [Zone], (from, to): (&[u16], &[u16]), draws: &mut Draws) {
        let place = |row: &[u16], at: usize| if row.len() < 2 { 0.5 } else { at as f64 / (row.len() - 1) as f64 };
        let reach = 1.0 / (from.len().min(to.len()).max(2) - 1) as f64 + 1e-9;
        let mut reached = vec![false; to.len()];
        for (at, &number) in from.iter().enumerate() {
            let here = place(from, at);
            let mut near: Vec<(f64, usize)> = (0..to.len())
                .map(|next| ((place(to, next) - here).abs(), next))
                .filter(|(gap, _)| *gap <= reach)
                .collect();
            near.sort_by(|one, other| one.0.total_cmp(&other.0).then(one.1.cmp(&other.1)));
            let count = (1 + draws.index(3)).max(2).min(near.len()).max(1);
            let mut chosen: Vec<usize> = near.iter().take(count).map(|(_, next)| *next).collect();
            if chosen.is_empty() {
                chosen.push(((here * (to.len() - 1) as f64).round() as usize).min(to.len() - 1));
            }
            chosen.sort_unstable();
            for next in chosen {
                reached[next] = true;
                zones[usize::from(number)].onward.push(to[next]);
            }
        }
        for (next, _) in reached.iter().enumerate().filter(|(_, reached)| !**reached) {
            let there = place(to, next);
            let nearest = (0..from.len())
                .min_by(|one, other| (place(from, *one) - there).abs().total_cmp(&(place(from, *other) - there).abs()))
                .unwrap_or(0);
            let onward = &mut zones[usize::from(from[nearest])].onward;
            onward.push(to[next]);
            onward.sort_unstable();
        }
    }

    /// A zone by its number.
    #[must_use]
    pub fn zone_of(&self, number: u16) -> Option<&Zone> {
        self.zones.get(usize::from(number))
    }

    /// The zones at a depth, in their lanes' order.
    pub fn at_depth(&self, depth: u8) -> impl Iterator<Item = &Zone> {
        self.zones.iter().filter(move |zone| zone.depth == depth)
    }

    /// The zones a zone is reached from.
    pub fn ways_in(&self, number: u16) -> impl Iterator<Item = &Zone> {
        self.zones.iter().filter(move |zone| zone.onward.contains(&number))
    }
}
