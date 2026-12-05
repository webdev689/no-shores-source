// The quest the player made active in the Journal, which the tracker shows: the one last clicked while it is under
// way, else the first under way. The rules walk the house's quest and the story beside it; the quest comes first, so it
// stays tracked until the player makes the story the active quest.

let made: string | null = null;

/** Makes the quest `id` the active one, while it is under way. */
export function makeActive(id: string): void {
  made = id;
}

/** The active quest's id among the quests `underWay`: the one made active, else the first; none while none is. */
export function activeOf(underWay: readonly string[], chosen: string | null = made): string | null {
  return chosen !== null && underWay.includes(chosen) ? chosen : (underWay[0] ?? null);
}
