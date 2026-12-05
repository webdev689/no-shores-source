// A name as a sentence carries it past its start: the page writes a place's, a region's, a water's, a block's, a
// dungeon's, a mission's or a keeper's name inside a line with it.

/** A name inside a sentence: one beginning "The" reads "the" there ("Back to the Greatpine Stand", "Begin the
 *  Reckoner's Vault"); at a line's start and as a title it keeps its "The". */
export const inSentence = (name: string): string => name.replace(/^The /, 'the ');
