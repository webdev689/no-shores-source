// The sight in a sea fight, DFO's, drawn by the interface: a crosshair at the view's middle wherever the fight is
// seen, where the look lays, and under it while the guns are laid the aim line: the battery and its shot, the range
// it is laid to (and whether that is its longest), or the fire barrel rolled; on target in red, or why the battery
// will not fire yet, dimmed.
import { type FightLay, type FightVessel, type ShotName, SIDE_NAMES, type SideName } from '../rules/fightRules.ts';
import { TONES } from '../plus/tones.ts';
import type { Node, Text } from '../ui/node.ts';

/** The aim line's parts: its words, the range, its tail, and whether it burns red or stands dim. */
export interface Sight {
  readonly words: string;
  readonly range: string;
  readonly tail: string;
  readonly hot: boolean;
  readonly dim: boolean;
}

const SIDE_WORDS: Readonly<Record<SideName, string>> = {
  bow: 'Bow',
  port: 'Port',
  starboard: 'Starboard',
  stern: 'Stern',
};
const SHOT_LINE: Readonly<Record<ShotName, string>> = {
  round: 'round shot',
  grape: 'grapeshot',
  chain: 'chain shot',
  heated: 'heated shot',
};

/** Why a battery will not fire yet, as DFO tells it, or 'ready': the ship crippled, braced, its fire barrels gone, or
 *  the battery still loading. */
function batteryState(player: FightVessel, side: SideName): 'silent' | 'braced' | 'empty' | 'reloading' | 'ready' {
  const left = player.guns.left[SIDE_NAMES.indexOf(side)] ?? 0;
  const empty = side === 'stern' && player.guns.barrels <= 0;
  if (player.state !== 'afloat') return 'silent';
  if (player.guns.braced) return 'braced';
  if (empty) return 'empty';
  return left > 0 ? 'reloading' : 'ready';
}

/** The aim line of a lay from the player's ship; none while nothing is laid. */
export function aimLineOf(lay: FightLay | null, player: FightVessel): Sight | null {
  if (!lay) return null;
  const left = player.guns.left[SIDE_NAMES.indexOf(lay.side)] ?? 0;
  const state = batteryState(player, lay.side);
  const tail = {
    silent: ' - guns silent',
    braced: ' - braced',
    empty: ' - no barrels',
    reloading: ` - reloading ${left.toFixed(1)}\u00a0s`,
    ready: lay.on_target ? ' - on target' : '',
  }[state];
  const hot = lay.on_target && state === 'ready';
  const side = SIDE_WORDS[lay.side];
  // A barrel is rolled, not laid on a ship: its line never burns red.
  if (lay.side === 'stern')
    return { words: `${side} - roll a fire barrel`, range: '', tail, hot: false, dim: state !== 'ready' };
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
  const [x, y, east, south] = [0, 1, 3, 4].map((field) => mean(lay.launches.map((launch) => launch[field] ?? 0)));
  const way = Math.hypot(east ?? 0, south ?? 0) || 1;
  const ends = lay.ends.filter((end) => end !== null);
  const out = ends.length
    ? mean(
        ends.map((end) => ((end.point[0] - (x ?? 0)) * (east ?? 0) + (end.point[1] - (y ?? 0)) * (south ?? 0)) / way),
      )
    : lay.reach;
  const [range, longest] = [Math.round(out), Math.round(lay.reach)];
  return {
    words: `${side} ${lay.side === 'bow' ? 'chasers' : 'broadside'}, ${SHOT_LINE[player.guns.load]} - `,
    range: `${range} m${range >= longest - 1 ? ' (longest)' : ''}`,
    tail,
    hot,
    dim: state !== 'ready',
  };
}

/** How far under the view's middle the aim line stands, CSS pixels, as DFO's stands. */
const AIM_DOWN = 34;
/** The aim line's colours: its words and its range, plain, burning red or dimmed. */
const AIM_INKS = {
  plain: { words: '#efe8d6', range: TONES.brassHi },
  hot: { words: '#ffb4a6', range: '#ff8a76' },
  dim: { words: '#a39a86', range: '#8f8670' },
} as const;
/** DFO's crosshair: a plus whose arms reach this far from its middle, this thick, CSS pixels, in this colour. */
export const CROSS = { armPx: 4, thickPx: 1, colour: 'rgba(219,209,173,0.85)' } as const;

/** The crosshair, two bars crossing at the middle of a square `width` device pixels a side. */
function drawCross(context: OffscreenCanvasRenderingContext2D, width: number): void {
  const unit = width / (2 * CROSS.armPx);
  const [middle, thick] = [CROSS.armPx * unit, CROSS.thickPx * unit];
  context.fillStyle = CROSS.colour;
  context.fillRect(0, middle - thick / 2, width, thick);
  context.fillRect(middle - thick / 2, 0, thick, width);
}

/** The sight on the display, drawn by the interface: its crosshair while the fight is seen, its line while the guns
 *  are laid. */
export class SeaSight {
  private cross = false;
  private sight: Sight | null = null;

  /** Shows the crosshair while `cross`, with `sight`'s line under it where there is one; hides both otherwise. */
  show(cross: boolean, sight: Sight | null): void {
    [this.cross, this.sight] = [cross, sight];
  }

  /** The crosshair at the view's middle and the aim line under it, letting the pointer through; none while the fight
   *  is not seen. */
  node(): Node | null {
    if (!this.cross) return null;
    const sight = this.sight;
    const inks = sight?.hot ? AIM_INKS.hot : sight?.dim ? AIM_INKS.dim : AIM_INKS.plain;
    const line = (shade?: string): Text => ({
      words: sight
        ? [
            { words: sight.words.toUpperCase(), colour: shade ?? inks.words },
            { words: sight.range.toUpperCase(), colour: shade ?? inks.range },
            { words: sight.tail.toUpperCase(), colour: shade ?? inks.words },
          ]
        : '',
      tracking: 3,
      balance: true,
      align: 'center',
    });
    return {
      width: 'grow',
      height: 'grow',
      through: true,
      children: [
        {
          width: 2 * CROSS.armPx,
          height: 2 * CROSS.armPx,
          float: { to: 'screen', at: [0.5, 0.5], anchor: [0.5, 0.5], z: 1 },
          picture: { key: 'sea sight', source: { draw: drawCross } },
        },
        sight && {
          width: 'grow',
          alignX: 'center',
          float: { to: 'screen', at: [0, 0.5], y: AIM_DOWN, z: 1 },
          // No wider than four fifths of the view, its lines evened, so a long line never reaches its edges.
          children: [
            {
              width: '80%',
              alignX: 'center',
              children: [
                // Under its outline a hard shade 2 px down and right, so the words stand off the sea behind them.
                { text: line('rgba(0,0,0,0.7)'), offset: [2, 2] },
                { text: { ...line(), edge: 'halo' }, float: { anchor: [0.5, 0], at: [0.5, 0], z: 2 } },
              ],
            },
          ],
        },
      ],
    };
  }
}
