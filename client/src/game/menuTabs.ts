// The menu's tabs turned by the player: a tab pressed, the arrows on a focused tab, and the pad's bumpers. They are
// heard before the frame's page is built, so a tab pressed is laid in the frame it was pressed in.
import type { Interface } from '../ui/ui.ts';
import { TABS, type Tab, type View } from './gearScreen.ts';
import { tabId } from './gearShell.ts';

/** Opens the tabs this frame's presses lead to (`open`), the view shown read as each opens (`shown`); an arrow that
 *  reaches the tab shown moves the focus there (`focus`), as opening it again would shut the menu. */
export function turnTabs(
  frame: Interface,
  shown: () => View | null,
  open: (tab: Tab) => void,
  focus: (tab: Tab) => void,
): void {
  const now = shown();
  const turning = (TABS as readonly (View | null)[]).indexOf(now);
  if (frame.turned !== 0 && turning >= 0) {
    const next = TABS[(turning + frame.turned + TABS.length) % TABS.length];
    if (next) open(next);
  }
  for (const tab of TABS) {
    const id = tabId(tab);
    if (frame.clicked(id) && shown() !== tab) open(tab);
    // Each arrow steps on from the focused tab, then from the one the last arrow reached.
    let from: Tab = tab;
    for (const key of frame.keysOn(id)) {
      const next = TABS[(TABS.indexOf(from) + (key === 'arrowright' ? 1 : -1) + TABS.length) % TABS.length];
      if (!next) continue;
      if (next === shown()) focus(next);
      else open(next);
      from = next;
    }
  }
}
