// The recorded sounds' credits, which Settings' Audio shows in its own place behind a press: each sound's name and
// author, its licence and its source as links that open in a new tab, and what was changed.
import type { Node } from '../ui/node.ts';
import type { Page } from '../ui/page.ts';
import { button } from '../ui/controls.ts';
import { soundCredits } from '../soundSamples.ts';
import { INK, words } from './gearNodes.ts';
import type { PlainContext } from './menuPage.ts';
import { PRESS_PADDING, hintNode } from './menuPages.ts';

/** The credits' way back to Audio. */
export const CREDITS_BACK = 'settings-credits-back';

/** A link in the credits: brass words that open their page in a new tab. */
function linkNode({ ui }: PlainContext, id: string, said: string, url: string, page: Page): Node {
  if (ui.clicked(id)) page.open(url);
  return {
    id,
    press: true,
    label: `${said}, opens in a new tab`,
    direction: 'column',
    children: [
      words(said, 1, ui.hovered(id) || ui.focused(id) ? INK.word : INK.brassLit),
      { width: 'grow', height: 1, fill: ui.hovered(id) || ui.focused(id) ? INK.word : INK.brassLit },
    ],
  };
}

/** Faint words a word at a time, each with its space, so a line of them and links wraps where it must. */
const plain = (said: string): Node[] => said.split(/(?<= )/).map((word) => words(word, 1, INK.faint));

/** The recorded sounds' credits in Audio's place: a press back, then each sound's name and author, its licence and
 *  its source, and what was changed. */
export function creditsNode(context: PlainContext, page: Page, back: () => void): Node {
  return {
    width: 'grow',
    direction: 'column',
    gap: 6,
    children: [
      {
        width: 'grow',
        gap: 12,
        alignY: 'center',
        children: [
          button(context.ui, CREDITS_BACK, '‹ Audio', back, { padding: PRESS_PADDING }),
          { width: 'grow', ...words('SOUND CREDITS', 1, INK.faint, { tracking: 3 }) },
        ],
      },
      hintNode("Each plays at the game's own level."),
      {
        width: 'grow',
        direction: 'column',
        gap: 4,
        label: 'Sound credits',
        children: soundCredits().map((credit, index): Node => {
          // Its licence by its full name and version, as the licence's own page gives it: CC BY 4.0, CC0 1.0.
          const version = /(\d\.\d)\/$/.exec(credit.licenceUrl)?.[1] ?? '';
          const licence = `${credit.licence.replace('-', ' ')} ${version}`.trim();
          // The bullet stands apart, so the lines its words wrap onto start under them, as a list's do.
          return {
            width: 'grow',
            padding: [0, 0, 0, 8],
            children: [
              { width: 10, children: [words('•', 1, INK.faint)] },
              {
                width: 'grow',
                wrap: true,
                alignY: 'end',
                children: [
                  ...plain(`"${credit.name}" by ${credit.author}, `),
                  linkNode(context, `credit-${index}-licence`, licence, credit.licenceUrl, page),
                  ...plain(', from '),
                  linkNode(context, `credit-${index}-source`, 'Freesound', credit.page, page),
                  ...plain(`. ${credit.changes}`),
                ],
              },
            ],
          };
        }),
      },
    ],
  };
}
