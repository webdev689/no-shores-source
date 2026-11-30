// Keeps a board current: its entries in the store, its wiki page and, for a board in the sidebar, its widget. A board
// is a view of what moderators and developers did, so a write that fails is logged and left for the next change to
// make good; it never undoes the act it follows.

import type { BoardKey, Entry } from './law/boards.ts';
import { BOARDS, boardPage, boardWidget, readEntries } from './law/boards.ts';
import type { Reddit, Store } from './port.ts';

export async function entriesOf(store: Store, key: BoardKey): Promise<Entry[]> {
  return readEntries(await store.get(`board:${key}`));
}

/** Changes a board's entries and shows the result, unless the change leaves them as they were. */
export async function changeBoard(
  reddit: Reddit,
  store: Store,
  subreddit: string,
  key: BoardKey,
  change: (entries: readonly Entry[]) => Entry[],
): Promise<void> {
  const before = await entriesOf(store, key);
  const after = change(before);
  if (JSON.stringify(after) === JSON.stringify(before)) return;
  await store.set(`board:${key}`, JSON.stringify(after));
  await showBoard(reddit, store, subreddit, key, after);
}

/** Writes a board's wiki page and its sidebar widget from its entries. */
export async function showBoard(
  reddit: Reddit,
  store: Store,
  subreddit: string,
  key: BoardKey,
  entries: readonly Entry[],
): Promise<void> {
  const board = BOARDS[key];
  try {
    const found = await reddit.wikiPage(board.page);
    await reddit.writeWikiPage(board.page, boardPage(key, entries), !found, true);
  } catch (error) {
    console.error(`No Shores: the ${board.page} page was not written`, error);
  }
  const widgetId = board.widget && (await store.get(`part:widget:${key}`));
  if (!board.widget || !widgetId) return;
  try {
    await reddit.updateTextWidget(widgetId, board.widget, boardWidget(key, entries, subreddit));
  } catch (error) {
    console.error(`No Shores: the ${board.widget} widget was not updated`, error);
  }
}
