// A development page's picture hooks' way into the room it plays alone (`qaViews.ts`): one of the story's asks
// (`StoryAsk`), made in the rooms' worker (`RoomThread`), or in the game's own thread for a page whose address asked
// for its room there (`LocalRoom`: `&hour=`, `&bots=` and the like). A live room's link takes none.
import { LocalRoom } from '../network/localRoom.ts';
import { RoomThread } from '../network/roomThread.ts';
import { type StoryAsk, storyOn } from '../network/roomServe.ts';

/** `ask` made of the room behind `link`, answered as `storyOn` answers it; null for a link to no room played alone. */
export async function askRoom(link: unknown, ask: StoryAsk): Promise<number | null> {
  if (link instanceof RoomThread) return link.story(ask);
  if (link instanceof LocalRoom) return storyOn(link, ask);
  return null;
}
