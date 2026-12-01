// Low health on foot, as the player's own view shows and hears it: at or under the kit's low share of health a blood
// vignette closes in from the view's edges, deeper as health falls, beating with a heart that quickens from 70 a
// minute at the share to 120 near none; the world's colour thins toward the edges (the scene's drain, `drain.ts`); the
// heart is heard at the player's feet; a blow taken flares it; it eases off once health is back over the share, and
// gives way to the death screen. Never at the helm or in a sea fight, whose hull has its own warning. It also keeps
// what struck the player's last blow, which the death screen names, and tolls as death's words come.
import type { FightEvent } from '../network/messages.ts';
import { motionReduced } from '../plus/kit.ts';
import { LOW_SHARE } from '../plus/meter.ts';
import type { FighterView } from '../rules/fighters.ts';
import type { Node, Picture } from '../ui/node.ts';
import { EVENT, cameFrom } from './cues.ts';
import type { HeardSound } from './worldSounds.ts';

type Point = readonly [number, number, number];

/** The heart's pace, beats a minute: at the low share, and near none. */
export const BEATS_AT_SHARE = 70;
export const BEATS_NEAR_NONE = 120;
/** How long it takes to ease off once health is back over the share, and how long a blow's flare takes to fade,
 *  seconds. */
export const EASE_OFF_S = 0.6;
export const FLARE_S = 0.35;
/** How long after the last harm, standing, the death screen still names it: a death later says nothing of it. */
export const CAUSE_KEPT_S = 5;
/** How deep it stands at the share: deeper from there to whole near none. */
const DEPTH_AT_SHARE = 0.4;
/** The heart's recording (the prologue's, `cinema/ambience.ts`) and the toll's (a Breach's Steward, one deep bell). */
export const HEART_CUE = 'story.heartbeat';
export const TOLL_CUE = 'breach.toll';

/** How far into the low share health has fallen: 0 at the share, 1 at none; null over it or at none. */
const fallen = (share: number): number | null => (share > 0 && share <= LOW_SHARE ? 1 - share / LOW_SHARE : null);

/** How deep the vignette stands at `share` of health: none over the low share, deeper as health falls. */
export function lowDepth(share: number): number {
  const into = fallen(share);
  return into === null ? 0 : DEPTH_AT_SHARE + (1 - DEPTH_AT_SHARE) * into;
}

/** The heart's pace at `share` of health, beats a minute: none over the low share. */
export function beatsAMinute(share: number): number {
  const into = fallen(share);
  return into === null ? 0 : BEATS_AT_SHARE + (BEATS_NEAR_NONE - BEATS_AT_SHARE) * into;
}

/** A heartbeat's swell over its beat (0 as it is heard, to 1 at the next): the first sound and the softer second. */
export function beatSwell(phase: number): number {
  const near = (centre: number) => Math.exp(-(((phase - centre) / 0.07) ** 2));
  return Math.max(near(0), near(1), 0.6 * near(0.28));
}

/** The events that harm the player: a blow, a guard broken, a kill, foul water. */
const HARMS: ReadonlySet<number> = new Set([EVENT.hit, EVENT.guardBroken, EVENT.killed, EVENT.drowned]);

/** What the death screen says struck the player's last blow, of `event`: the foe's name as its plate shows it, foul
 *  water; null where the page cannot tell. */
export function blowWords(event: FightEvent, nameOf: (id: number) => string | undefined): string | null {
  if (event.kind === EVENT.drowned) return 'Drowned in the foul water';
  const name = nameOf(cameFrom(event));
  return name ? `Slain by ${name}` : null;
}

/** One frame on foot as the player's hurt reads it. */
export interface OwnHurt {
  readonly player: number;
  readonly own: Pick<FighterView, 'health' | 'healthMax' | 'action'> | null;
  /** A foe's name as its plate shows it, by its number. */
  readonly nameOf: (id: number) => string | undefined;
  readonly events: readonly FightEvent[];
  /** Whether death's words stand now: the fall in the fight, or a death past the edge once it is told. */
  readonly told: boolean;
  /** On a struck ship's deck in a sea fight, where none of it shows. */
  readonly atSea: boolean;
  /** Whether the world's sounds are quiet now (a menu is up): the toll waits for them. */
  readonly quiet: boolean;
  readonly feet: Point;
  readonly seconds: number;
}

/** Low health as it stands from frame to frame. */
export class LowHealth {
  /** How deep it stands now, 0 to 1. */
  depth = 0;
  /** A blow's flare, 1 as it lands, fading. */
  flare = 0;
  /** How far through its beat the heart is, 0 to 1. */
  phase = 0;
  /** What struck the player's last blow, as the death screen says it; null where the page cannot tell. */
  cause: string | null = null;
  /** The depth it eased off from, and how long ago; null while it does not ease off. */
  private easing: { from: number; spent: number } | null = null;
  /** The depth its grey edges hold at through a death, none while standing. */
  private held = 0;
  private told = false;
  private tolling = false;
  private beating = false;
  private sinceHarm = 0;

  /** Moves on a frame; answers what is heard at the player's feet now: a heartbeat as it falls, the toll as death's
   *  words come. */
  frame(hurt: OwnHurt): HeardSound[] {
    const heard: HeardSound[] = [];
    // The toll waits out a menu that quiets the world, and is owed no more once death's words are gone.
    this.tolling = hurt.told && (this.tolling || !this.told);
    this.told = hurt.told;
    if (this.tolling && !hurt.quiet) {
      heard.push({ cue: TOLL_CUE, at: hurt.feet, whole: true });
      this.tolling = false;
    }
    const harms = hurt.events.filter((event) => event.defender === hurt.player && HARMS.has(event.kind));
    this.sinceHarm = harms.length > 0 ? 0 : this.sinceHarm + hurt.seconds;
    for (const event of harms) if (event.striker !== hurt.player) this.cause = blowWords(event, hurt.nameOf);
    const standing = hurt.own && hurt.own.action.kind !== 'dead' && !hurt.told;
    if (standing && this.sinceHarm > CAUSE_KEPT_S) this.cause = null;
    const own = hurt.own;
    const dead = own?.action.kind === 'dead' || hurt.told;
    if (hurt.atSea || !own || dead) {
      // Dead, its grey edges stand on under the death's drain as it rises, so no colour comes back at the corners.
      const held = dead && !hurt.atSea ? Math.max(this.held, this.depth) : 0;
      this.quiet(false);
      this.held = held;
      return heard;
    }
    this.held = 0;
    const share = own.health / Math.max(1, own.healthMax);
    const depth = lowDepth(share);
    this.flare = harms.length > 0 && depth > 0 ? 1 : Math.max(0, this.flare - hurt.seconds / FLARE_S);
    if (depth > 0) {
      this.easing = null;
      this.depth = depth;
      // The first beat is heard as it falls low, the next as the pace says.
      const first = !this.beating;
      this.beating = true;
      this.phase += (hurt.seconds * beatsAMinute(share)) / 60;
      if (first || this.phase >= 1) {
        this.phase = first ? 0 : this.phase % 1;
        heard.push({ cue: HEART_CUE, at: hurt.feet, whole: true });
      }
      return heard;
    }
    [this.phase, this.beating] = [0, false];
    if (this.depth > 0) {
      this.easing ??= { from: this.depth, spent: 0 };
      this.easing.spent += hurt.seconds;
      this.depth = this.easing.from * Math.max(0, 1 - this.easing.spent / EASE_OFF_S);
    }
    if (this.depth === 0) this.easing = null;
    return heard;
  }

  /** Takes it off the view at once: the player left the place, or died. `forget` lets go of the last blow too. */
  quiet(forget = true): void {
    [this.depth, this.flare, this.phase, this.easing, this.beating, this.held] = [0, 0, 0, null, false, 0];
    if (forget) [this.cause, this.told, this.tolling] = [null, false, false];
  }

  /** How strongly the vignette stands now, 0 to 1: its depth, swelling with the heart and a blow's flare; held at its
   *  depth while motion is reduced (`still`). */
  veil(still: boolean): number {
    if (still) return this.depth;
    return Math.min(
      1,
      this.depth * (0.78 + 0.22 * beatSwell(this.phase)) + 0.35 * this.flare * (this.depth > 0 ? 1 : 0),
    );
  }

  /** How grey the world's edges stand now, 0 to 1 (the scene's drain draws it); held through a death. */
  get grey(): number {
    return 0.85 * Math.max(this.depth, this.held);
  }
}

/** The player's own low health, fed each frame on foot. */
export const LOW_HEALTH = new LowHealth();

/** A blood vignette clear to `clear` of the way out from the middle, deepening to its rim: drawn small and
 *  stretched, its steps too fine to see. */
function bloodRim(key: string, clear: number): Picture {
  return {
    key,
    pixel: { width: 320, height: 180 },
    source: {
      draw: (context, width, height) => {
        const pixels = context.createImageData(width, height);
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            const [across, down] = [((x + 0.5) / width) * 2 - 1, ((y + 0.5) / height) * 2 - 1];
            const out = Math.min(1, Math.max(0, (Math.hypot(across, down) / Math.SQRT2 - clear) / (1 - clear)));
            const pixel = (y * width + x) * 4;
            // Dark old blood at the rim, a deeper red inward.
            pixels.data.set([Math.round(170 - 70 * out), 10, 12, Math.round(255 * out ** 1.1)], pixel);
          }
        context.putImageData(pixels, 0, 0);
      },
    },
  };
}

/** The rim, and the wide reach that closes in as health falls. */
const RIM = bloodRim('low health rim', 0.35);
const REACH = bloodRim('low health reach', 0.1);

/** The vignette over the whole view as `low` stands, letting the pointer through, under the rest of the fight's
 *  display (its floats stand at 1 and over); none while it shows none. */
export function lowHealthNode(low: LowHealth = LOW_HEALTH, still: boolean = motionReduced()): Node | null {
  const veil = low.veil(still);
  if (veil <= 0) return null;
  const layer = (picture: Picture, opacity: number): Node => ({
    width: 'grow',
    height: 'grow',
    float: { to: 'screen', z: 0 },
    through: true,
    opacity: Math.min(1, opacity),
    picture,
  });
  return {
    id: 'fight-low-health',
    width: 'grow',
    height: 'grow',
    float: { to: 'screen', z: 0 },
    through: true,
    children: [layer(RIM, veil * 2), layer(REACH, veil * veil * 0.75)],
  };
}
