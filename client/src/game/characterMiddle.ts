// The Character page's middle column: the level and Prestige on their plaques, the meter to the next level, the
// figure on its lit floor, and the power beneath.
import { LARGE_CAP } from '../player/iconFit.ts';
import type { Node } from '../ui/node.ts';
import { INK, label, pictureNode, words } from './gearNodes.ts';
import { characterOf } from './gearScreen.ts';
import type { MenuContext } from './menuPage.ts';

/** The figure's box: what the screen's body leaves it beside the level, the meter and the power, within these. */
const FIGURE_LEAST = 240;
const FIGURE_MOST = 720;
const FIGURE_AROUND = 264;

/** Prestige's own colour beside the level's brass: a pale steel. */
export const PRESTIGE_INK = '#d3e4f2';

/** One of the two plaques over the figure: its name over a rule, and its number large. */
function plaqueNode(name: string, value: number, colour: string, sizes: MenuContext['sizes']): Node {
  return {
    width: 'grow',
    direction: 'column',
    alignX: 'center',
    gap: 4,
    padding: [8, 10, 10, 10],
    role: 'well',
    label: `${name} ${value}`,
    children: [
      label(name, sizes.label),
      { width: 'grow', height: 1, fill: 'rgba(192,138,62,0.45)' },
      words(String(value), 5, colour, { edge: 'shadow', edgeColour: '#000' }),
    ],
  };
}

/** The level and Prestige side by side, the meter to the next and what it takes, the figure on its lit floor, and
 *  the power beneath. */
export function middleNode(context: MenuContext, width: number, hidden: boolean): Node {
  const { gear, sizes, figure } = context;
  const character = characterOf(gear);
  const box = Math.min(FIGURE_MOST, Math.max(FIGURE_LEAST, context.room.height - FIGURE_AROUND));
  const [melee, ranged] = character.attack;
  const shown = (value: number | null | undefined) => (value === null || value === undefined ? '—' : String(value));
  const stats: [string, string][] = [
    ['Melee', shown(melee)],
    ['Ranged', shown(ranged)],
    ['Defense', String(character.defense)],
  ];
  const tall = sizes.label > 1;
  return {
    width,
    direction: 'column',
    alignX: 'center',
    gap: 10,
    children: [
      {
        width: Math.min(width, tall ? 520 : 340),
        direction: 'column',
        alignX: 'center',
        gap: 6,
        opacity: hidden ? 0 : 1,
        children: [
          {
            width: 'grow',
            gap: 8,
            children: [
              plaqueNode('Level', character.level, INK.brassLit, sizes),
              plaqueNode('Prestige', character.prestige, PRESTIGE_INK, sizes),
            ],
          },
          // How far another player is to their next level is theirs alone to see.
          !context.inspected && {
            width: 'grow',
            height: 10,
            padding: 2,
            role: 'well',
            label: 'Toward the next level',
            children: [{ width: `${Math.round(character.toNext * 100)}%`, height: 'grow', fill: '#d9d0ae' }],
          },
          !context.inspected && words(character.toNextWords, sizes.label, INK.faint),
        ],
      },
      {
        width: 'grow',
        height: box,
        alignX: 'center',
        alignY: 'end',
        picture: {
          key: 'figure floor',
          source: {
            draw: (drawing, across, down) => {
              // A floor of light: an ellipse 34% by 9% of the stand at its foot, drawn round and scaled flat.
              const [wide, tall] = [across * 0.34, down * 0.09];
              drawing.translate(across / 2, down * 0.97);
              drawing.scale(1, tall / wide);
              const floor = drawing.createRadialGradient(0, 0, 0, 0, 0, wide);
              floor.addColorStop(0, 'rgba(192,138,62,0.32)');
              floor.addColorStop(1, 'rgba(192,138,62,0)');
              drawing.fillStyle = floor;
              drawing.fillRect(-wide, -wide, 2 * wide, 2 * wide);
            },
          },
        },
        children: [figure ? pictureNode(figure, box, sizes.ratio, LARGE_CAP) : words('Drawing…', 1, INK.faint)],
      },
      {
        wrap: true,
        alignX: 'center',
        children: stats.flatMap(([name, value], place): Node[] => [
          ...(place > 0 ? [{ width: 1, height: 'grow' as const, fill: 'rgba(255,255,255,0.08)' }] : []),
          {
            direction: 'column',
            alignX: 'center',
            padding: [2, 8],
            children: [tall ? words(name, 2, INK.faint) : label(name, 1), words(value, tall ? 3 : 2, INK.word)],
          },
        ]),
      },
    ],
  };
}
