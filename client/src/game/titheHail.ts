// A Grey Tithe ship's hail as the page shows it (crates/room/src/sea_tithe.rs): a card in the middle of the view
// naming the ship and what its tenth would take, count by count, with Pay and Refuse and the seconds left, and its
// horn as it hails. The ship stops its voyage as it heaves to, so nothing the page sets sails on by itself: only a
// course the player sets runs. The sea decides all of it; the page shows its word and sends the answer.
import type { SeenHail } from '../network/seaHarbour.ts';
import { resourceName, STOCK_NAMES } from '../player/gear.ts';
import { shipName } from '../ships/shipBars.ts';
import type { Node } from '../ui/node.ts';
import type { Interface } from '../ui/ui.ts';
import { noKey, withKey } from './controls.ts';
import { FISH } from './fishing/fishWords.ts';
import { DIM } from './hudPieces.ts';
import { footer, header, hudPress, said } from './hudParts.ts';
import { SHIP_MATERIALS } from './shipGear.ts';
import { worldOutput } from './uiSounds.ts';

/** A count of the tenth by its group and index as the sea names them (`gear::tithe::Counted::wire`). */
export function countName(group: number, index: number): string {
  if (group === 0) return 'Aurem';
  if (group === 1 || group === 2) return STOCK_NAMES[(group - 1) * 2 + index] ?? 'fragments';
  if (group === 3) return STOCK_NAMES[4] ?? 'Fruit of Dagon';
  if (group === 4) return 'Shapes';
  if (group === 5) return resourceName(index);
  if (group === 6) return SHIP_MATERIALS[index]?.name ?? 'ship materials';
  return FISH[index]?.name ?? 'fish';
}

/** What a tenth takes, one line a count: "123 Aurem". */
export function tenthLines(takes: SeenHail['takes']): string[] {
  return takes.map(([group, index, count]) => `${count.toLocaleString('en')} ${countName(group, index)}`);
}

/** The card's words: who hails, what they want, and the seconds left. */
export function hailWords(ship: string, left: number): { title: string; line: string; left: string } {
  return {
    title: 'The Tithe hails you',
    line: `The ${ship} runs up her signal: heave to and pay a tenth.`,
    left: `${Math.max(0, Math.ceil(left))} s to answer`,
  };
}

/** What the sea says once the tenth is paid (told line 35): what it took, or nothing. */
export function paidWords(numbers: readonly number[]): string {
  const takes: [number, number, number][] = [];
  for (let first = 2; first + 2 < numbers.length; first += 3)
    takes.push([numbers[first] ?? 0, numbers[first + 1] ?? 0, numbers[first + 2] ?? 0]);
  if (takes.length === 0) return 'The Tithe took nothing. They let you go.';
  return `The Tithe took ${tenthLines(takes).join(', ')}. They let you go.`;
}

/** The hail's horn, made on the game's own synthesiser: two long low blasts from a ship's horn, the second lower. */
export function playHail(): void {
  const out = worldOutput();
  if (!out) return;
  const { audio } = out;
  const blasts = [
    { at: 0, seconds: 1.1, pitch: 98 },
    { at: 1.35, seconds: 1.5, pitch: 82 },
  ];
  for (const blast of blasts) {
    const when = audio.currentTime + 0.01 + blast.at;
    const tone = audio.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = blast.pitch * 5;
    tone.Q.value = 2;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.22, when + 0.12);
    gain.gain.setValueAtTime(0.22, when + blast.seconds - 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + blast.seconds);
    tone.connect(gain).connect(out.out);
    // A horn's reed: a sawtooth and a square a hair apart, beating as a horn does.
    for (const [type, detune] of [
      ['sawtooth', 0],
      ['square', 7],
    ] as const) {
      const voice = audio.createOscillator();
      voice.type = type;
      voice.frequency.value = blast.pitch;
      voice.detune.value = detune;
      voice.connect(tone);
      voice.start(when);
      voice.stop(when + blast.seconds + 0.05);
    }
  }
}

/** What the hail reads off the sea: its room's word and the asks it sends, and the voyage it stops. */
export interface HailedSea {
  readonly sighted: {
    readonly hail?: SeenHail | null;
    readonly hostiles: readonly { readonly id: number; readonly faction: number; readonly hull?: number }[];
    ask(ask: 'pay-tenth' | 'refuse-tenth'): void;
  } | null;
  readonly passage: { readonly sailing: boolean; stop(): void };
}

/** A hail standing at sea, as the card shows it: begun with the horn and the voyage stopped, answered once. */
export class TitheHail {
  private hail: SeenHail | null = null;
  /** The hailing ship whose hail was answered, so the card stands no more while the sea's word catches up. */
  private answered: number | null = null;
  private ship = 'Tithe ship';
  private readonly sounded: () => void;

  constructor(sounded: () => void = playHail) {
    this.sounded = sounded;
  }

  /** Each frame at sea: a new hail sounds the horn and stops the voyage; one gone clears the card. */
  frame(sea: HailedSea | null): void {
    const hail = sea?.sighted?.hail ?? null;
    if (hail && hail.ship !== this.hail?.ship && hail.ship !== this.answered) {
      this.sounded();
      if (sea?.passage.sailing) sea.passage.stop();
    }
    if (!hail) this.answered = null;
    this.hail = hail;
    const hostile = hail && sea?.sighted?.hostiles.find((each) => each.id === hail.ship);
    if (hostile) this.ship = shipName(hostile.faction, hostile.hull);
  }

  /** The hail the card stands for, until it is answered. */
  get standing(): SeenHail | null {
    return this.hail && this.hail.ship !== this.answered ? this.hail : null;
  }

  /** The hail answered: pay, or refuse and fight. */
  answer(sea: HailedSea | null, pay: boolean): void {
    const hail = this.standing;
    if (!hail || !sea?.sighted) return;
    sea.sighted.ask(pay ? 'pay-tenth' : 'refuse-tenth');
    this.answered = hail.ship;
  }

  /** The card in the middle of the view, under the hailing ship's mark: the hail in brass, the ship's signal, what
   *  the tenth takes, the seconds left, and Refuse with Escape and Pay with Enter. */
  node(ui: Interface, answer: (pay: boolean) => void): Node | null {
    const hail = this.standing;
    if (!hail) return null;
    const words = hailWords(this.ship, hail.left);
    const taken = tenthLines(hail.takes);
    // One wrapped line, however many counts a rich hold gives, so the card never grows over the console.
    const takes = taken.length > 0 ? `It would take ${taken.join(', ')}.` : 'You carry too little to tithe.';
    return {
      id: 'sea:hail',
      role: 'window',
      unfolds: true,
      direction: 'column',
      width: 440,
      padding: 2,
      solid: true,
      label: `${words.title}. ${words.line} ${takes} ${words.left}.`,
      float: { to: 'screen', at: [0.5, 0.46], anchor: [0.5, 0.5] },
      children: [
        {
          width: 'grow',
          padding: [12, 18, 10, 18],
          ...header(),
          children: [said(words.title, { size: 2, colour: '#f3cf86' })],
        },
        { width: 'grow', padding: [12, 18, 6, 18], children: [said(words.line, { colour: DIM })] },
        { width: 'grow', padding: [6, 18, 12, 18], children: [said(takes)] },
        {
          width: 'grow',
          gap: 10,
          alignX: 'end',
          alignY: 'center',
          padding: [10, 18, 12, 18],
          ...footer(),
          children: [
            said(words.left, { colour: DIM }),
            hudPress(ui, 'sea:hail-refuse', `Refuse  ${noKey()}`, () => answer(false)),
            hudPress(ui, 'sea:hail-pay', withKey('Pay', 'confirm'), () => answer(true), { role: 'primary' }),
          ],
        },
      ],
    };
  }
}
