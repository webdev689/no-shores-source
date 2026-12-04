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
}

/// Where something a quest wants dropped: the Spire filled in the Waking; a ship the player sank (its rank, and
/// whether in the Lattice's waters); an Elite Dungeon's Boss downed (its roster type, and whether at Elite); Marrow
/// downed; a reliquary opened in an island's passages at a depth.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum At<'a> {
    Waking,
    Sank { rank: u8, lattice: bool },
    Boss { foe: u8, elite: bool },
    Marrow,
    Reliquary { island: &'a str, depth: u8 },
}

/// A find or a piece a drop gave a character, to be taken (`Character::take_found`): the quest's id, and the piece's.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Found {
    pub quest: String,
    pub piece: Option<String>,
}
