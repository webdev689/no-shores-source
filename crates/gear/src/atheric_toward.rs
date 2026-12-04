//! What a room saw that an Atheric quest's step may count, where something a quest wants dropped, and what a drop
//! gave (`super::Character::finds_at`).

use crate::kinds::Kind;

/// What a room saw that a step may count.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Toward<'a> {
    /// A lamp lit, a Kindle finished, a foe brought down in an island's passages (the kind of the weapon whose blow
    /// last landed).
    Lamp {
        island: &'a str,
        lamp: u8,
    },
    Kindled {
        island: &'a str,
    },
    Felled {
        island: &'a str,
        weapon: Option<Kind>,
    },
    /// A foe brought down in a patrol node: the killing blow's weapon kind, and whether it was an aimed shot.
    Downed {
        node: &'a str,
        weapon: Option<Kind>,
        aimed: bool,
    },
    /// A word with a keeper or a house's leader at their counter, by key.
    Talk {
        to: &'a str,
    },
    Waking,
    /// A player standing in a node's place while a thunderstorm stands over them.
    Storm {
        node: &'a str,
        place: &'a str,
    },
    /// Wreckage scavenged on a sea island, by its seed.
    Scavenged {
        isle: u64,
    },
    Counter,
    /// A boarding won, the colours cut, by a player who never fell aboard.
    Boarded,
    Blocked {
        weapon: Option<Kind>,
    },
    Riposted {
        weapon: Option<Kind>,
    },
    /// A Tenet cast, and whether in an Abyss Playlist's room.
    Tenet {
        abyss_playlist: bool,
    },
    /// In a hub town's forest, by the hub town's node id: one of its dead searched; a barren block's waves beaten, at
    /// its depth; a foe brought down in a block or its dungeon (the killing blow's weapon kind, and whether it was an
    /// aimed shot); a player standing in it while a thunderstorm stands over it.
    Searched {
        forest: &'a str,
    },
    Waves {
        forest: &'a str,
        depth: u32,
    },
    ForestDowned {
        forest: &'a str,
        weapon: Option<Kind>,
        aimed: bool,
    },
    ForestStorm {
        forest: &'a str,
    },
}

/// Where something a quest wants dropped: the Spire filled in the Waking; a ship the player sank (its rank, and
/// whether in the Lattice's waters); an Elite Dungeon's Boss downed (its roster type, and whether at Elite); an
/// airship's waves beaten in a hub town's forest, by the hub town's node id, at a block's depth; a reliquary opened in
/// an island's passages at a depth; a cache opened in a hub town's forest.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum At<'a> {
    Waking,
    Sank {
        rank: u8,
        lattice: bool,
    },
    Boss {
        foe: u8,
        elite: bool,
    },
    Waves {
        forest: &'a str,
        depth: u32,
    },
    Reliquary {
        island: &'a str,
        depth: u8,
    },
    /// A cache opened in a hub town's forest, by the hub town's node id, at a block's depth: a questline's, or a
    /// block's dungeon's.
    ForestCache {
        forest: &'a str,
        depth: u32,
        questline: bool,
    },
}

/// A find or a piece a drop gave a character, to be taken (`Character::take_found`): the quest's id, and the piece's.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Found {
    pub quest: String,
    pub piece: Option<String>,
}
