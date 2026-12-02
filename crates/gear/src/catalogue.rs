//! The gear's content, authored in `content/gear/` and built into the rules, so the server and every browser read
//! the same: each trait and what it fits, the named Legendaries, Atherics and cloaks with their nodes' traits, each
//! island's resource, each armour and weapon kind's word and the names a ship's rolled module may take. `problems`
//! lists anything in it the rules cannot keep.

use crate::cosmetics::CosmeticKind;
use crate::grid::{Column, columns};
use crate::kinds::{Kind, Slot};
use crate::rarity::Rarity;
use crate::source::Source;
use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

/// Which kind of column a trait is offered in.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TraitColumn {
    Handling,
    Finish,
    Perk,
    Signature,
    /// An Atheric module's intrinsic: always on while it is worn, never a node.
    Intrinsic,
    /// A weapon's Craft: always on while it is worn, never a node. A weapon kind's own fits that kind, on every weapon
    /// of it, and an Atheric weapon's fits that Atheric alone, in place of its kind's.
    Craft,
}

/// A trait a node may hold: its id, name and words, the column it is offered in, and what it fits: `melee`,
/// `ranged`, `weapon` (either loadout), `armour`, `shield` (a loadout with a shield, for a shield's block perks),
/// `ship` (any of a ship's modules) or one module's own (`guns`, `hull`, `sails`, `rigging`), or for a signature the
/// one named item that carries it, an intrinsic the one Atheric module that has it, and a Craft its weapon kind or the
/// one Atheric weapon that has it.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct TraitDef {
    pub id: String,
    pub name: String,
    pub column: TraitColumn,
    pub fits: String,
    pub words: String,
    /// What a perk that gives and takes costs, apart from what it gives (`words`); none for any other.
    #[serde(default)]
    pub takes: Option<String>,
    /// A faction's own perk, by the faction's key: no shared pool offers it, and it fits only that faction's pieces.
    #[serde(default)]
    pub faction: Option<String>,
    /// A Breach's own perk: no shared pool offers it, and it fits only a Breach's pieces, whose perk columns roll from
    /// these alone (`Catalogue::breach_perks`).
    #[serde(default)]
    pub breach: bool,
    /// A Breach perk's words at its Forged grade, the stronger one a piece won at Hard gives (`Item::forges`); none for
    /// any other trait.
    #[serde(default)]
    pub forged: Option<String>,
}

/// A named item: a Legendary, an Atheric or a cloak. Its layout is the traits each of its trait columns offers, in
/// order; its resource is the island's its nodes ask for. A Breach's armour climbs further in Prestige. An Atheric
/// weapon has a Craft of its own and an Atheric module an intrinsic, a trait always on while it is worn, beside its own
/// node. Its look (`look`,
/// `make`) is the set or metal it is drawn in and the make of its shield, bow or blade, which the room checks a dress
/// by.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct NamedDef {
    pub id: String,
    pub name: String,
    pub kind: Kind,
    pub rarity: Rarity,
    #[serde(default)]
    pub resource: Option<String>,
    pub words: String,
    /// Written for every named piece but a faction's armour and weapons, which roll theirs (`vestige::made_named`).
    #[serde(default)]
    pub layout: Vec<Vec<String>>,
    #[serde(default)]
    pub breach: bool,
    /// The faction that sells it, by the faction's key: its cape, armour and weapons, which nothing else gives.
    #[serde(default)]
    pub faction: Option<String>,
    #[serde(default)]
    pub intrinsic: Option<String>,
    #[serde(default)]
    pub craft: Option<String>,
    #[serde(default)]
    pub look: Option<String>,
    #[serde(default)]
    pub make: Option<String>,
    /// The content it drops from, which its look belongs to: the world's when unwritten. A faction's piece is its
    /// faction's and a Breach's its Breach's, whatever is written (`source`).
    #[serde(default, rename = "source")]
    pub written_source: Source,
    /// How it is had when no Vestige, drop or ware gives it: an Atheric quest's, or the Hard Breach's Steward's.
    #[serde(default)]
    pub given: Option<Given>,
}

/// The one way a named piece is had that no Vestige, drop or Shape's ware ever gives, as the owner chose (Gear,
/// "Atherics"): its Atheric quest's last step, or the Steward's fall at Hard.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Given {
    Quest,
    Steward,
}

impl NamedDef {
    /// The content it belongs to: a faction's ware the faction's, a Breach's piece the Breach's, any other its own.
    #[must_use]
    pub fn source(&self) -> Source {
        if self.faction.is_some() {
            Source::Faction
        } else if self.breach {
            Source::Breach
        } else {
            self.written_source
        }
    }
}

/// An island's resource, gathered in its patrol areas.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
pub struct Resource {
    pub id: String,
    pub name: String,
    pub continent: String,
    pub words: String,
}

/// The names a ship's rolled module of a kind may take, by rarity.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
pub struct Names {
    pub normal: Vec<String>,
    pub magic: Vec<String>,
    pub rare: Vec<String>,
}

/// Everything in `content/gear/`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Catalogue {
    pub traits: Vec<TraitDef>,
    pub items: Vec<NamedDef>,
    pub resources: Vec<Resource>,
    pub names: BTreeMap<Kind, Names>,
    /// Each armour and weapon kind's word, said after its set's name ("Portwatch Helm").
    pub kinds: BTreeMap<Kind, String>,
    /// Each weapon kind's own Craft, by its place in `traits`, read once as the catalogue is.
    crafts: BTreeMap<Kind, usize>,
}

#[derive(Deserialize)]
struct TraitsFile {
    traits: Vec<TraitDef>,
}

#[derive(Deserialize)]
struct ItemsFile {
    items: Vec<NamedDef>,
}

#[derive(Deserialize)]
struct ResourcesFile {
    resources: Vec<Resource>,
}

#[derive(Deserialize)]
struct RolledFile {
    names: BTreeMap<Kind, Names>,
    #[serde(default)]
    kinds: BTreeMap<Kind, String>,
}

/// The catalogue built into the rules, read once.
///
/// # Panics
///
/// Never for the content in the repository, which `the_catalogue_reads_and_keeps_every_rule` reads.
#[must_use]
pub fn catalogue() -> &'static Catalogue {
    static READ: OnceLock<Catalogue> = OnceLock::new();
    READ.get_or_init(|| {
        Catalogue::parse(
            include_str!("../../../content/gear/traits.json"),
            include_str!("../../../content/gear/items.json"),
            include_str!("../../../content/gear/resources.json"),
            include_str!("../../../content/gear/rolled.json"),
        )
        .expect("content/gear reads: its test says so")
    })
}

impl Catalogue {
    /// The catalogue from its four files' text.
    ///
    /// # Errors
    ///
    /// The first file that is not the shape the rules read, and why.
    pub fn parse(traits: &str, items: &str, resources: &str, rolled: &str) -> Result<Self, String> {
        let read = |file: &str, error: serde_json::Error| format!("content/gear/{file}: {error}");
        let rolled = serde_json::from_str::<RolledFile>(rolled).map_err(|error| read("rolled.json", error))?;
        let traits = serde_json::from_str::<TraitsFile>(traits).map_err(|error| read("traits.json", error))?.traits;
        let crafted = traits.iter().enumerate().filter(|(_, found)| found.column == TraitColumn::Craft);
        let crafts = crafted.filter_map(|(at, found)| kind_named(&found.fits).map(|kind| (kind, at))).collect();
        Ok(Self {
            traits,
            items: serde_json::from_str::<ItemsFile>(items).map_err(|error| read("items.json", error))?.items,
            resources: serde_json::from_str::<ResourcesFile>(resources)
                .map_err(|error| read("resources.json", error))?
                .resources,
            names: rolled.names,
            kinds: rolled.kinds,
            crafts,
        })
    }

    #[must_use]
    pub fn trait_def(&self, id: &str) -> Option<&TraitDef> {
        self.traits.iter().find(|found| found.id == id)
    }

    /// Whether a trait fits an item of this kind, the named one it is if any, and a Breach's piece or not (`breach`):
    /// what a roll offers it and what a worn piece gives by the same rule.
    #[must_use]
    pub fn trait_fits(&self, id: &str, kind: Kind, named: Option<&str>, breach: bool) -> bool {
        let faction = named.and_then(|named| self.named(named)).and_then(|entry| entry.faction.as_deref());
        self.trait_def(id).is_some_and(|found| fits(found, kind, named, faction, breach))
    }

    #[must_use]
    pub fn named(&self, id: &str) -> Option<&NamedDef> {
        self.items.iter().find(|found| found.id == id)
    }

    /// A weapon kind's own Craft, which every weapon of it has but an Atheric with a Craft of its own; none for any
    /// other kind.
    #[must_use]
    pub fn craft_of(&self, kind: Kind) -> Option<&TraitDef> {
        self.crafts.get(&kind).and_then(|at| self.traits.get(*at))
    }

    /// A resource's place in the list, which is how a player's stock of it is kept.
    #[must_use]
    pub fn resource_index(&self, id: &str) -> Option<usize> {
        self.resources.iter().position(|found| found.id == id)
    }

    /// The word an armour or weapon kind is said by after its set's name; none for a cloak or a module.
    #[must_use]
    pub fn kind_word(&self, kind: Kind) -> Option<&str> {
        self.kinds.get(&kind).map(String::as_str)
    }

    /// The names a ship's rolled module of this kind and rarity may take; none for any other kind, or a rarity a
    /// module is named at.
    #[must_use]
    pub fn names_of(&self, kind: Kind, rarity: Rarity) -> &[String] {
        let Some(names) = self.names.get(&kind) else { return &[] };
        match rarity {
            Rarity::Normal => &names.normal,
            Rarity::Magic => &names.magic,
            Rarity::Rare => &names.rare,
            Rarity::Legendary | Rarity::Atheric => &[],
        }
    }

    /// The traits a rolled item of this kind may be offered in a column: those of the column's kind that fit it.
    #[must_use]
    pub fn pool(&self, column: Column, kind: Kind) -> Vec<&TraitDef> {
        let wanted = match column {
            Column::Handling(_) => TraitColumn::Handling,
            Column::Finish(_) => TraitColumn::Finish,
            Column::Perk(_) => TraitColumn::Perk,
            Column::Upgrade | Column::Signature => return Vec::new(),
        };
        self.traits.iter().filter(|found| found.column == wanted && fits(found, kind, None, None, false)).collect()
    }

    /// A faction's own perks, by its key, that fit a piece of this kind.
    #[must_use]
    pub fn faction_perks(&self, faction: &str, kind: Kind) -> Vec<&TraitDef> {
        let own = |found: &&TraitDef| found.faction.as_deref() == Some(faction);
        self.traits.iter().filter(own).filter(|found| fits(found, kind, None, Some(faction), false)).collect()
    }

    /// The Breaches' own perks that fit a piece of this kind, which every node of a Breach piece's perk columns is
    /// drawn among.
    #[must_use]
    pub fn breach_perks(&self, kind: Kind) -> Vec<&TraitDef> {
        self.traits.iter().filter(|found| found.breach && fits(found, kind, None, None, true)).collect()
    }

    /// The named items of this rarity and slot that a Vestige's Atheric or ship's module, or Shape's ware, is drawn
    /// among: Breach items come from Breaches alone, a faction's from its counter alone, and one given its own way
    /// (an Atheric quest's, the Steward's) from that way alone.
    pub fn vestige_pool(&self, rarity: Rarity, slot: Slot) -> impl Iterator<Item = &NamedDef> {
        self.items.iter().filter(move |found| {
            found.rarity == rarity
                && !found.breach
                && found.faction.is_none()
                && found.given.is_none()
                && found.kind.fits(slot)
        })
    }

    /// What in the catalogue the rules cannot keep, each said in a line; none when all is well.
    #[must_use]
    pub fn problems(&self) -> Vec<String> {
        let mut problems = Vec::new();
        duplicates("trait", self.traits.iter().map(|found| found.id.as_str()), &mut problems);
        duplicates("item", self.items.iter().map(|found| found.id.as_str()), &mut problems);
        duplicates("resource", self.resources.iter().map(|found| found.id.as_str()), &mut problems);
        let classes = ["melee", "ranged", "weapon", "armour", "shield", "ship", "guns", "hull", "sails", "rigging"];
        // An officer's perks fit every post (`officer`) or one post's own key (`crew::recruit::pool`).
        let posts = crate::crew::Post::ALL.map(crate::crew::Post::key);
        let classes: Vec<&str> = classes.into_iter().chain(["officer"]).chain(posts).collect();
        for found in &self.traits {
            let named = matches!(found.column, TraitColumn::Signature | TraitColumn::Intrinsic);
            let known = if found.column == TraitColumn::Craft {
                self.named(&found.fits).is_some() || kind_named(&found.fits).is_some_and(Kind::weapon)
            } else if named {
                self.named(&found.fits).is_some()
            } else {
                classes.contains(&found.fits.as_str())
            };
            if !known {
                problems.push(format!("trait {} fits {}, which is nothing it may fit", found.id, found.fits));
            }
            let faction_known = |key: &str| crate::factions::factions().factions.iter().any(|each| each.key == key);
            if found.faction.as_deref().is_some_and(|key| !faction_known(key) || found.column != TraitColumn::Perk) {
                problems.push(format!("trait {} names no faction the factions' file holds, or is no perk", found.id));
            }
            if found.breach && (found.faction.is_some() || found.column != TraitColumn::Perk) {
                problems.push(format!("trait {} is a Breach's, so it is a perk and no faction's", found.id));
            }
            if found.breach == found.forged.is_none() {
                problems
                    .push(format!("trait {}: a Breach's perk, and it alone, has its Forged grade's words", found.id));
            }
        }
        // A Breach piece's perk columns roll from the Breaches' pool alone, never one perk twice on the piece, so the
        // pool must hold every perk node of the widest piece of each kind.
        for kind in Kind::ALL.into_iter().filter(|kind| kind.armour() || kind.weapon()) {
            let perk_nodes = |rarity: &Rarity| -> usize {
                let perks =
                    columns(*rarity, kind.weapon_grid()).iter().filter(|column| matches!(column, Column::Perk(_)));
                perks.map(|column| usize::from(column.nodes())).sum()
            };
            let widest = Rarity::ALL.iter().map(perk_nodes).max().unwrap_or(0);
            if self.breach_perks(kind).len() < widest {
                problems.push(format!("a Breach {kind:?} needs {widest} Breach perks to fill its perk nodes"));
            }
        }
        for item in &self.items {
            self.item_problems(item, &mut problems);
        }
        for signature in self.traits.iter().filter(|found| found.column == TraitColumn::Signature) {
            let carried = self.items.iter().filter(|item| item.layout.iter().flatten().any(|id| *id == signature.id));
            if carried.map(|item| item.id.as_str()).ne([signature.fits.as_str()]) {
                problems.push(format!("signature {} must be carried by {} alone", signature.id, signature.fits));
            }
        }
        for intrinsic in self.traits.iter().filter(|found| found.column == TraitColumn::Intrinsic) {
            let carried = self.items.iter().filter(|item| item.intrinsic.as_deref() == Some(intrinsic.id.as_str()));
            if carried.map(|item| item.id.as_str()).ne([intrinsic.fits.as_str()]) {
                problems.push(format!("intrinsic {} must be carried by {} alone", intrinsic.id, intrinsic.fits));
            }
        }
        // An Atheric's own Craft is carried by that Atheric alone; a kind's is carried by none, every weapon of the
        // kind having it, and each weapon kind has one.
        for craft in self.traits.iter().filter(|found| found.column == TraitColumn::Craft) {
            let carried = self.items.iter().filter(|item| item.craft.as_deref() == Some(craft.id.as_str()));
            let own = kind_named(&craft.fits).is_none();
            if carried.map(|item| item.id.as_str()).ne(own.then_some(craft.fits.as_str())) {
                problems.push(format!("Craft {} must be carried by {} alone", craft.id, craft.fits));
            }
        }
        for kind in Kind::ALL.into_iter().filter(|kind| kind.weapon()) {
            let crafts = self
                .traits
                .iter()
                .filter(|found| found.column == TraitColumn::Craft && kind_named(&found.fits) == Some(kind));
            if crafts.count() != 1 {
                problems.push(format!("a {kind:?} has one Craft of its kind's own"));
            }
        }
        for kind in Kind::ALL.into_iter().filter(|kind| !matches!(kind, Kind::Cloak | Kind::Horse)) {
            self.kind_problems(kind, &mut problems);
        }
        // A horse's name is its coat's place among the coats (`horses.rs`): one name to each, in their order.
        let coats = crate::cosmetics::cosmetics().iter().filter(|found| found.kind == CosmeticKind::Coat);
        let wanted: Vec<String> = coats.map(|found| format!("{} Horse", found.name)).collect();
        if self.names_of(Kind::Horse, Rarity::Normal) != wanted.as_slice() {
            problems.push(format!("a horse's names are its coats', in their order: {}", wanted.join(", ")));
        }
        for kind in Kind::ALL.into_iter().filter(|kind| kind.weapon()) {
            // A faction's piece is sold at its counter alone, so it is no Legendary a Vestige, Shape or package gives.
            let found =
                |item: &&NamedDef| item.kind == kind && item.rarity == Rarity::Legendary && item.faction.is_none();
            if !self.items.iter().any(|item| found(&item)) {
                problems.push(format!("no Legendary {kind:?}"));
            }
        }
        problems.extend(crate::atheric_bounty::problems());
        // An Atheric drop where its place has none of its slot comes as a Legendary (`vestige::make`), so only the
        // Legendaries must stand for every slot.
        for slot in Slot::VESTIGE.into_iter().chain(Slot::SHIP) {
            if self.vestige_pool(Rarity::Legendary, slot).next().is_none() {
                problems.push(format!("no Legendary item found for {slot:?}"));
            }
        }
        for found in self.items.iter().filter(|found| found.given.is_some()) {
            if found.rarity != Rarity::Atheric {
                problems.push(format!("{}: only an Atheric is given its own way", found.id));
            }
        }
        problems
    }

    fn item_problems(&self, item: &NamedDef, problems: &mut Vec<String>) {
        let id = &item.id;
        let known = |key: &str| crate::factions::factions().factions.iter().any(|faction| faction.key == key);
        if item.faction.as_deref().is_some_and(|key| !known(key)) {
            problems.push(format!("{id}: its faction is none the factions' file holds"));
        }
        // A faction's or a Breach's own is said by its `faction` or `breach`, never written as its source; but the
        // Steward's Atheric, which is no Breach piece's make, is written the Breach's.
        let steward = item.given == Some(Given::Steward);
        if item.written_source == Source::Faction || (item.written_source == Source::Breach && !steward) {
            problems.push(format!("{id}: a faction's or a Breach's piece is said by its faction or breach"));
        }
        if steward && item.written_source != Source::Breach {
            problems.push(format!("{id}: the Steward's Atheric is the Breach's"));
        }
        if item.kind == Kind::Cloak {
            if !item.layout.is_empty() || item.resource.is_some() || item.intrinsic.is_some() || item.craft.is_some() {
                problems.push(format!("cloak {id} has no nodes, no intrinsic or Craft and asks for no resource"));
            }
            return;
        }
        if item.rarity < Rarity::Legendary {
            problems.push(format!("{id}: only Legendaries, Atherics and cloaks are named"));
        }
        if item.breach && !(item.kind.armour() && item.rarity == Rarity::Legendary) {
            problems.push(format!("{id}: only a Legendary's armour comes from a Breach"));
        }
        // A module's nodes ask for ship materials, never an island's resource.
        let resource = item.resource.as_deref().map(|resource| self.resource_index(resource).is_some());
        if item.kind.module() && resource.is_some() {
            problems.push(format!("{id}: a module asks for ship materials, not a resource"));
        } else if !item.kind.module() && resource != Some(true) {
            problems.push(format!("{id}: its resource is none the catalogue holds"));
        }
        let atheric = item.rarity == Rarity::Atheric;
        // An Atheric module's intrinsic and an Atheric weapon's own Craft: one each, fitting it alone.
        let owns = [
            (&item.intrinsic, TraitColumn::Intrinsic, atheric && item.kind.module(), "module", "an intrinsic"),
            (&item.craft, TraitColumn::Craft, atheric && item.kind.weapon(), "weapon", "a Craft"),
        ];
        for (own, column, wants, what, named) in owns {
            match own.as_deref().map(|found| self.trait_def(found)) {
                Some(_) if !wants => problems.push(format!("{id}: only an Atheric {what} has {named}")),
                Some(None) => problems.push(format!("{id}: no trait {}", own.as_deref().unwrap_or(""))),
                Some(Some(found)) if found.column != column || found.fits != *id => {
                    problems.push(format!("{id}: {} is not {named} of its own", found.id));
                }
                None if wants => problems.push(format!("{id}: an Atheric {what} has {named}")),
                _ => {}
            }
        }
        // A faction's armour and weapons roll their traits as they are made (`vestige::made_named`), one of them always
        // the faction's own.
        if let Some(faction) = item.faction.as_deref() {
            if !item.layout.is_empty() {
                problems.push(format!("{id}: a faction's piece rolls its traits, so it writes none"));
            }
            if self.faction_perks(faction, item.kind).is_empty() {
                problems.push(format!("{id}: none of its faction's perks fits it"));
            }
            return;
        }
        let wanted: Vec<Column> =
            columns(item.rarity, item.kind.weapon_grid()).iter().copied().filter(|column| column.traits()).collect();
        if wanted.len() != item.layout.len() {
            problems.push(format!("{id}: {} trait columns, its rarity has {}", item.layout.len(), wanted.len()));
            return;
        }
        let mut seen = BTreeSet::new();
        for (column, offered) in wanted.into_iter().zip(&item.layout) {
            if offered.len() != usize::from(column.nodes()) {
                problems.push(format!("{id}: a {column:?} column offers {} traits", offered.len()));
            }
            for trait_id in offered {
                if !seen.insert(trait_id.as_str()) {
                    problems.push(format!("{id}: {trait_id} is offered twice"));
                }
                match self.trait_def(trait_id) {
                    Some(found)
                        if column_kind(column) == Some(found.column)
                            && fits(found, item.kind, Some(id), None, false) => {}
                    Some(_) => problems.push(format!("{id}: {trait_id} does not belong in a {column:?} column")),
                    None => problems.push(format!("{id}: no trait {trait_id}")),
                }
            }
        }
    }

    fn kind_problems(&self, kind: Kind, problems: &mut Vec<String>) {
        // A module is rolled up to Rare and named past it; an armour piece or a weapon is rolled up to Legendary.
        let rolled: &[Rarity] = if kind.module() {
            &[Rarity::Normal, Rarity::Magic, Rarity::Rare]
        } else {
            &[Rarity::Normal, Rarity::Magic, Rarity::Rare, Rarity::Legendary]
        };
        if !kind.module() && self.kind_word(kind).is_none() {
            problems.push(format!("no word for a {kind:?}"));
        }
        for &rarity in rolled {
            if kind.module() && self.names_of(kind, rarity).is_empty() {
                problems.push(format!("no names for a {rarity:?} {kind:?}"));
            }
            // A rolled item never offers one trait twice, so each pool must hold its rarity's trait nodes.
            let mut needed: BTreeMap<TraitColumn, usize> = BTreeMap::new();
            for column in columns(rarity, kind.weapon_grid()) {
                if let Some(found) = column_kind(*column) {
                    *needed.entry(found).or_default() += usize::from(column.nodes());
                }
            }
            for (found, count) in needed {
                let pooled = self
                    .traits
                    .iter()
                    .filter(|each| each.column == found && fits(each, kind, None, None, false))
                    .count();
                if pooled < count {
                    problems.push(format!("a {rarity:?} {kind:?} needs {count} {found:?} traits, there are {pooled}"));
                }
            }
        }
    }
}

fn column_kind(column: Column) -> Option<TraitColumn> {
    match column {
        Column::Upgrade => None,
        Column::Handling(_) => Some(TraitColumn::Handling),
        Column::Finish(_) => Some(TraitColumn::Finish),
        Column::Perk(_) => Some(TraitColumn::Perk),
        Column::Signature => Some(TraitColumn::Signature),
    }
}

/// Whether a trait fits an item of this kind; a signature, an intrinsic or an Atheric's Craft fits only the named item
/// it belongs to, a kind's Craft only that kind, a faction's perk only a piece of that faction (`faction`, the piece's
/// entry's), and a Breach's perk only a Breach's piece (`breach`).
fn fits(found: &TraitDef, kind: Kind, named: Option<&str>, faction: Option<&str>, breach: bool) -> bool {
    if (found.faction.is_some() && found.faction.as_deref() != faction) || (found.breach && !breach) {
        return false;
    }
    match found.fits.as_str() {
        "melee" => kind.weapon() && !kind.ranged(),
        "ranged" => kind.ranged(),
        "weapon" => kind.weapon(),
        "armour" => kind.armour(),
        "shield" => kind.shielded(),
        "ship" => kind.module(),
        "guns" => kind == Kind::Guns,
        "hull" => kind == Kind::Hull,
        "sails" => kind == Kind::Sails,
        "rigging" => kind == Kind::Rigging,
        other if found.column == TraitColumn::Craft && kind_named(other).is_some() => kind_named(other) == Some(kind),
        item => named == Some(item),
    }
}

/// The kind its catalogue key names (`sword_and_shield`), if any.
fn kind_named(key: &str) -> Option<Kind> {
    serde_json::from_value(serde_json::Value::String(key.to_owned())).ok()
}

fn duplicates<'ids>(what: &str, ids: impl Iterator<Item = &'ids str>, problems: &mut Vec<String>) {
    let mut seen = BTreeSet::new();
    for id in ids {
        if !seen.insert(id) {
            problems.push(format!("{what} {id} is listed twice"));
        }
    }
}
