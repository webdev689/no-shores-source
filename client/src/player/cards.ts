import type { GlowElement, GlowField, GlowLook } from '../elementGlow.ts';
import { type Colours, onRamp } from '../forge/compose.ts';
import { cosmeticRamp } from '../forge/cosmetics.ts';
import { EMBERS, marksOf, padForEmbers, unmarked } from '../forge/dyeMotion.ts';

/** A glow field's texel no weapon is near (`glowField`): what an embers card's grown field is filled with. */
const FAR_FIELD = [255, 0, 0, 255];
import { TRIM_ALPHA, coverSteps, coversOf } from '../forge/coverLight.ts';
import { type DyeTable, PaletteSnap, type Rgb } from '../forge/dyes.ts';
import { type Figure, type ForgeLooks, HORSE_LAYER, layersOf, mirroredGear, mirroredHair } from '../forge/looks.ts';
import type { HairColours, RaceSkins } from '../forge/skins.ts';
import { ForgeStore, forgeTable } from '../forge/store.ts';
import { FigurePoints } from './forgeHands.ts';
import { RETRY_AFTER_MS } from '../forge/stripCache.ts';
import { stripsOf } from './composeJob.ts';
import type { Haste } from './composeQueue.ts';
import { type Composer, PageComposer, WorkerComposer } from './composer.ts';
import { type Dress, type Wardrobe, figureOf, layerRamps, wardrobeOf } from './dressing.ts';
import { shrunk } from './iconFit.ts';
import { onTheMove } from './playerMoves.ts';
import type { Picture } from './picture.ts';
import { standIn } from '../standIns.ts';

/** A figure's picture as a scene draws it: its texture, its size in pixels, its feet on it, and for a weapon that
 *  glows the outline's field (GLOW_PAD larger on each side) and its element. */
export interface Card {
  readonly texture: GPUTexture;
  readonly width: number;
  readonly height: number;
  readonly root: readonly [number, number];
  readonly glow?: { readonly texture: GPUTexture; readonly look: GlowElement };
  /** The motions of the moving dyes its picture is marked with, a bit each (`marksOf`); none for a still picture. */
  readonly moves?: number;
}

/** One card to draw: where its feet stand (world metres), whether it is mirrored, its flash as it is struck (its stage,
 *  `FLASH` in cardLooks.ts, and colour), how many times life size it stands (1 unless said: a figure aboard a ship
 *  drawn larger than life is drawn as large as it is), its statuses that show (Veiled, Exposed, Charged, Hasted), how
 *  many pixels it is shaken across, how far it has dissolved as it dies and in which element, how much of it is still
 *  to come as it arrives (1 none to 0 whole, `arrivals.ts`), the smear its own swing leaves behind it (figure pixels
 *  across the eye's right and up, and its colour; only the Test Ground draws one), and how hard its weapon's glow
 *  surges (1 at rest). */
export interface CardAt {
  readonly card: Card;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly flip: boolean;
  readonly flash?: { readonly stage: number; readonly colour: readonly [number, number, number] };
  readonly scale?: number;
  readonly veiled?: boolean;
  readonly exposed?: boolean;
  readonly charged?: boolean;
  readonly hasted?: boolean;
  readonly jitter?: number;
  readonly dissolve?: { readonly share: number; readonly look: GlowLook };
  readonly arrival?: number | undefined;
  /** The look it is built in while it arrives (`cardLooks.ts` ARRIVING): a player's, unless a foe's says. */
  readonly arriving?: number | undefined;
  readonly smear?: {
    readonly across: number;
    readonly up: number;
    readonly colour: readonly [number, number, number];
  } | null;
  readonly surge?: number;
  /** A Lattice figure: its crystal glows of itself, never darker than a floor, so it reads at night. */
  readonly crystal?: boolean;
  /** Leaned to face the eye rather than standing upright, as a fallen body seen from above is drawn. */
  readonly facesEye?: boolean;
  /** No contact shade nor shadow: a thing hovering over the ground, as a drop does, not standing on it. */
  readonly hovers?: boolean;
  /** How far over its ground the figure is drawn (metres), as a Tempest holds its caster: its contact shade lies on
   *  the ground beneath it, fainter for the height, and it casts its shadow from where it hangs. */
  readonly lift?: number;
}

/** Whatever turns a composed picture into a card it can draw, and an outline's field into a texture: the Test
 *  Ground's scene, or the game's figures. */
export interface CardMaker {
  card(pixels: Uint8Array, width: number, height: number, root: readonly [number, number]): Card;
  glow(field: GlowField): GPUTexture;
  /** Whether the figure numbered `id`, its `feet` in world metres, has its card chosen afresh this frame; a scene that
   *  does not say chooses every figure's every frame. */
  poseDue?(id: number, feet: readonly [number, number, number]): boolean;
}

/** The forge's cards for the figures `maker` draws, read from the forge's published renders, with the store they come
 *  from and its looks and hair colours (a panel's choices). */
export async function openCards(
  maker: CardMaker,
): Promise<{ forge: Cards; store: ForgeStore; looks: ForgeLooks; hair: HairColours }> {
  // The tables are named by the manifest, not the index, so they come beside it.
  const [store, looks, skins, hair, dyes] = await Promise.all([
    ForgeStore.open(),
    forgeTable<ForgeLooks>('looks'),
    forgeTable<RaceSkins>('skins'),
    forgeTable<HairColours>('hair'),
    forgeTable<DyeTable>('dyes'),
  ]);
  const colours: Colours = { skins, hair, snap: new PaletteSnap(dyes.palette) };
  // Frames are composed in a worker where one can start, so the page's thread only uploads them.
  const onPage = new PageComposer(looks, colours, (path) => store.strip(path));
  const tables = { looks, skins, hair, palette: dyes.palette };
  const composer = new WorkerComposer(tables, (path) => store.where(path), onPage);
  return { forge: new Cards(maker, store, looks, colours, dyes, KEPT, composer), store, looks, hair };
}

/** Composed frames kept on the GPU before the least lately asked for are let go (`most`), to be composed again as
 *  asked, and how many are kept once they are (`after`). */
export interface KeptCards {
  readonly most: number;
  readonly after: number;
}
const KEPT: KeptCards = { most: 4000, after: 3000 };
/** What a move carries in hand: the townsfolk's props, the instruments and a cast's spark. */
const CARRIED = /^(prop_|lute$|flute$|recorder$|tambourine$|spark$)/;
/** The forge's views of a figure, and those also drawn mirrored for the other side (`viewOf`). */
const VIEWS = 5;
const MIRRORED: ReadonlySet<number> = new Set([1, 2, 3]);
/** Warming starts at most this many frames a tick (`aTick`), and none while this many are under way (`underWay`), on
 *  the page's thread and off it, where it goes as fast as a worker keeps up; it looks at most at this many queued
 *  frames a tick, passing over those kept already, so a dress queued again costs no frame its whole. */
const WARM_ON_PAGE = { aTick: 2, underWay: 6 } as const;
const WARM_OFF_PAGE = { aTick: 4, underWay: 12 } as const;
const WARM_LOOKS = 32;

/** Where the forge's large picture of a layer in hand lies (weaponart.py): a left hand's twin (`dagger_iron_l`) is its
 *  right hand's. */
export const weaponArtPath = (layer: string): string => `@art/weapons/${layer.replace(/_l$/, '')}.png`;
/** Where the forge's large picture of a worn look lies (armourart.py), drawn on its body: an armour set's slot
 *  (`torso_steel`) or garments joined by `+` (`formal_cloak`, `shirt_long_round+short_tunic`). */
export const armourArtPath = (body: string, look: string): string => `@art/armour/${body}/${look}.png`;

/** Each figure's frames, composed from the forge's strips once and kept as textures; while a frame is being composed,
 *  the figure keeps showing the last one it had. */
/** A dress's figure in a move and the dyes on its layers, and its frames' key up to the view. */
type Dressed = {
  readonly figure: Figure;
  readonly ramps: Record<string, readonly Rgb[]>;
  readonly whole: string[];
  readonly trimmed: string[];
  readonly moves: Record<string, number>;
  readonly stem: string;
};

export class Cards {
  private readonly kept = new Map<string, Card | null>();
  private readonly composing = new Set<string>();
  /** When each frame whose compose failed failed, oldest first: it is asked for again only RETRY_AFTER_MS after. */
  private readonly failedAt = new Map<string, number>();
  private readonly last = new Map<number, Card>();
  /** The view and side (`view * 2`, one more mirrored) each figure placed in the world last had its card chosen in. */
  private readonly sides = new Map<number, number>();
  private readonly queued: {
    dress: Dress;
    anim: string;
    view: number;
    frame: number;
    flip: boolean;
    glow: GlowLook;
    owner: number | string;
    key: string;
  }[] = [];
  private readonly warmed = new Set<string>();
  /** The dress each warmed frame was warmed for, so a warmed frame let go has its dress warmed again. */
  private readonly warmedBy = new Map<string, string>();
  /** Each body's layers a move carries (its props, instrument or spark), found once a body and move: a figure asks
   *  every frame, and a body has hundreds of layers. */
  private readonly carriedBy = new Map<string, readonly string[]>();
  /** Each dress's figure and dyes in a move, drawn or mirrored, and its warm key by glow, worked out once: a figure is
   *  posed and warmed every few frames, and a dress is read-only, so it changes only as a whole. */
  private readonly dressedIn = new WeakMap<Dress, Map<string, Dressed>>();
  private readonly warmKeys = new WeakMap<Dress, string[]>();
  private readonly scene: CardMaker;
  private readonly looks: ForgeLooks;
  private readonly dyes: DyeTable;
  private readonly limits: KeptCards;
  private readonly composer: Composer;
  private readonly store: ForgeStore;
  private readonly snap: PaletteSnap | undefined;
  /** The last strip that failed to load, for the status line. */
  failure = '';
  /** Each body's measured points, from which the spells find the drawn hands (`forgeHands.ts`). */
  readonly points: FigurePoints;

  /** `composer` composes the frames; on the page's own thread when none is given. */
  constructor(
    scene: CardMaker,
    store: ForgeStore,
    looks: ForgeLooks,
    colours: Colours,
    dyes: DyeTable,
    limits: KeptCards = KEPT,
    composer: Composer | null = null,
  ) {
    this.scene = scene;
    this.looks = looks;
    this.dyes = dyes;
    this.limits = limits;
    this.composer = composer ?? new PageComposer(looks, colours, (path) => store.strip(path));
    this.store = store;
    this.points = new FigurePoints(store);
    this.snap = colours.snap;
  }

  /** How many frames are being composed. */
  get pending(): number {
    return this.composing.size;
  }

  /** A figure's frame as plain pixels, for a page to draw rather than the scene: composed now, never kept. Given
   *  `alone`, one or more of its layers, those are drawn by themselves: a weapon in hand whole, with no hand over its
   *  grip, or a horse without its rider. Given `flip`, the view is drawn mirrored, its gear kept on its own sides.
   *  A moving dye's texels stay marked (`dyeMotion.ts`) only when `moving`, for a page that draws them moving; any
   *  other page's picture of the dye is still. */
  async picture(
    dress: Dress,
    anim: string,
    view: number,
    frame = 0,
    alone?: string | readonly string[],
    flip = false,
    moving = false,
  ): Promise<Picture | null> {
    const own = this.looks.bodies[dress.body];
    const layers = own?.layers ?? {};
    const dressed = figureOf(dress, layers, anim);
    const held = [dress.outfit.right, dress.outfit.left];
    const figure = flip
      ? {
          ...dressed,
          gear: mirroredGear(dressed.gear, anim, layers, held),
          hair: mirroredHair(dressed.hair, anim, layers),
        }
      : dressed;
    const { ramps, whole, trimmed, moves } = layerRamps(figure.gear, dress.outfit, this.looks, this.dyes);
    const only = typeof alone === 'string' ? [alone] : alone;
    // Through the composer the world's frames take, so a page's picture is composed off the page's thread too.
    const job = { figure, anim, view, frame, ramps, whole, trimmed, moves, glow: 0, alone: only } as const;
    const composed = await this.composer.compose(`picture ${anim} ${view} ${frame} ${only?.join() ?? ''}`, job, 'now');
    if (!composed) return null;
    const { width, height } = composed;
    const pixels = new Uint8ClampedArray(composed.pixels);
    // A view drawn mirrored, as the scene draws the other side.
    if (flip)
      for (let row = 0; row < height; row++)
        for (let across = 0; across < width; across++) {
          const from = (row * width + across) * 4;
          pixels.set(composed.pixels.subarray(from, from + 4), (row * width + width - 1 - across) * 4);
        }
    if (!moving) unmarked(pixels);
    const root = flip ? ([width - 1 - composed.root[0], composed.root[1]] as const) : composed.root;
    const marks = moving ? marksOf(pixels) : 0;
    if (!marks) return { width, height, pixels, root };
    if (!(marks & EMBERS)) return { width, height, pixels, root, moves: marks };
    const grown = padForEmbers(new Uint8Array(pixels.buffer), width, height, root);
    return { ...grown, pixels: new Uint8ClampedArray(grown.pixels.buffer), moves: marks };
  }

  /** A layer in hand as the forge draws it large and alone (`weaponArtPath`), level with its business end to the
   *  right, at `share` of its size (`largeArt`). Null where the forge publishes none. */
  async weaponArt(dress: Dress, layer: string, share = 1): Promise<Picture | null> {
    const art = await this.largeArt(dress, weaponArtPath(layer), layer, share);
    return art && { ...art, level: true };
  }

  /** A worn look as the forge draws it large and alone, standing, seen from the front (`armourArtPath`), on `dress`'s
   *  body: dyed as `dress` dyes `layer`, one of its layers, in a figure's frame (`largeArt`). Null where the forge
   *  publishes none. */
  async armourArt(dress: Dress, look: string, layer: string): Promise<Picture | null> {
    const art = await this.largeArt(dress, armourArtPath(dress.body, look), layer);
    return art && { ...art, upright: true };
  }

  /** The forge's large picture at `path` dyed as `dress` dyes `layer` in a figure's frame, then, at `share` of its
   *  size, shrunk by an area average and its cover cut at a half, and snapped to the palette as a frame is. Null where
   *  the forge publishes none. */
  private async largeArt(dress: Dress, path: string, layer: string, share = 1): Promise<Picture | null> {
    const art = await this.store.strip(path);
    if (!art) return null;
    const { ramps, whole, trimmed } = layerRamps([layer], dress.outfit, this.looks, this.dyes);
    const ramp = this.looks.dye?.includes(layer) ? (ramps[layer] ?? null) : null;
    const strip = (path: string) => this.store.strip(path);
    const covers = ramp && whole.includes(layer) ? await coversOf(dress.body, [layer], this.looks, strip) : null;
    const steps = covers?.get(layer) ?? null;
    // A faction's blade: its faction's colour on its marked trim, laid by the trim's light as the figure's is.
    const trim = trimmed.includes(layer) ? (ramps[layer] ?? null) : null;
    const trims = trim ? await coversOf(dress.body, [layer], this.looks, strip, true) : null;
    const trimSteps = trims?.get(layer) ?? coverSteps([]);
    let [width, height, pixels] = [art.width, art.height, new Uint8ClampedArray(art.data)];
    for (let texel = 0; texel < pixels.length; texel += 4) {
      const shown = pixels.subarray(texel, texel + 3);
      const alpha = pixels[texel + 3];
      const dyed = !alpha
        ? null
        : trim && alpha === TRIM_ALPHA
          ? onRamp(shown, trim, trimSteps)
          : onRamp(shown, ramp, steps);
      if (dyed) pixels.set(dyed, texel);
      if (alpha) pixels[texel + 3] = 255;
    }
    if (share < 1) {
      [width, height] = [Math.max(1, Math.round(width * share)), Math.max(1, Math.round(height * share))];
      pixels = shrunk(art.width, art.height, pixels, width, height);
      for (let texel = 0; texel < pixels.length; texel += 4)
        if ((pixels[texel + 3] ?? 0) < 128) pixels.fill(0, texel, texel + 4);
        else pixels[texel + 3] = 255;
    }
    this.snap?.snap(pixels);
    const { snap } = this;
    return { width, height, pixels, ...(snap ? { snap: (shown) => snap.snap(shown) } : {}) };
  }

  /** A picture as a card the scene draws among the figures, standing on the middle of its foot unless it says where:
   *  a piece of gear lying in the world. Its texture is the caller's to let go. */
  cardOf(picture: Picture): Card {
    const { width, height, pixels, root } = picture;
    const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    return this.scene.card(bytes, width, height, root ?? [width / 2, height]);
  }

  /** What a body can wear, as the forge draws it; null for a body it has not. */
  wardrobe(body: string): Wardrobe | null {
    const layers = this.looks.bodies[body]?.layers;
    return layers ? wardrobeOf(body, layers) : null;
  }

  /** The frames an animation has on a body. */
  frames(body: string, anim: string): number {
    return this.looks.bodies[body]?.anims[anim]?.frames ?? 1;
  }

  /** `action`'s own on the move, where `dress` draws it whole: every layer it stacks in the action drawn walking too,
   *  so no piece of it drops out; else null. */
  walking(dress: Dress, action: string): string | null {
    const layers = this.looks.bodies[dress.body]?.layers ?? {};
    const walk = onTheMove(action);
    if (!this.looks.bodies[dress.body]?.anims[walk]) return null;
    const stacked = layersOf(figureOf(dress, layers, action), action, this.looks);
    return stacked.length > 0 && stacked.every((layer) => !!layers[layer]?.includes(walk)) ? walk : null;
  }

  /** Whether `dress` draws `anim` whole: every layer it stacks at rest drawn in it too, so none drops out. */
  drawsWhole(dress: Dress, anim: string): boolean {
    const layers = this.looks.bodies[dress.body]?.layers ?? {};
    if (!this.looks.bodies[dress.body]?.anims[anim]) return false;
    const stacked = layersOf(figureOf(dress, layers, 'idle'), 'idle', this.looks);
    return stacked.length > 0 && stacked.every((layer) => !!layers[layer]?.includes(anim));
  }

  /** Whether a body draws an animation, and the weapon in hand draws it too. */
  draws(body: string, anim: string, held: string | null): boolean {
    const own = this.looks.bodies[body];
    return !!own?.anims[anim] && (!held || !!own.layers[held]?.includes(anim));
  }

  /** The figure a frame of `dress` draws, with what its move carries in hand, and the key it is kept by. */
  /** The layers a dress draws in a move, as drawn or mirrored. */
  private figured(dress: Dress, anim: string, flip: boolean) {
    const layers = this.looks.bodies[dress.body]?.layers ?? {};
    const dressed = figureOf(dress, layers, anim);
    const move = `${dress.body} ${anim}`;
    let carried = this.carriedBy.get(move);
    if (!carried) {
      carried = Object.keys(layers).filter((layer) => CARRIED.test(layer) && layers[layer]?.includes(anim));
      this.carriedBy.set(move, carried);
    }
    const gear = [...dressed.gear, ...carried];
    // A view drawn mirrored keeps each hip piece at its own hip, and what each fist holds in its own fist.
    const held = [dress.outfit.right, dress.outfit.left, ...carried];
    if (!flip) return { ...dressed, gear };
    return { ...dressed, gear: mirroredGear(gear, anim, layers, held), hair: mirroredHair(dressed.hair, anim, layers) };
  }

  private framed(
    dress: Dress,
    anim: string,
    view: number,
    frame: number,
    flip: boolean,
    glow: GlowLook,
    alone?: readonly string[],
  ) {
    let moves = this.dressedIn.get(dress);
    if (!moves) this.dressedIn.set(dress, (moves = new Map()));
    const move = `${flip ? 1 : 0}${anim}`;
    let dressed = moves.get(move);
    if (!dressed) moves.set(move, (dressed = this.dressedFor(dress, anim, flip)));
    // The key is JSON.stringify([figure, dyes, dyed, horse, anim, view, frame, glow]), its stem made once a move, and
    // the layers drawn alone after it.
    return { ...dressed, key: `${dressed.stem},${view},${frame},${glow}]${alone ? alone.join() : ''}` };
  }

  private dressedFor(dress: Dress, anim: string, flip: boolean): Dressed {
    const layers = this.looks.bodies[dress.body]?.layers ?? {};
    const figure = this.figured(dress, anim, flip);
    const { dyes, dye, coat } = dress.outfit;
    // The coat counts only where the move draws the horse; the barding is in the figure only there.
    const horse = layers[HORSE_LAYER]?.includes(anim) ? (coat ?? null) : null;
    const { ramps, whole, trimmed, moves } = layerRamps(figure.gear, dress.outfit, this.looks, this.dyes);
    // The dye worn counts only where a layer takes it: each dye's ramp is one made once, so it is found by itself.
    const worn = cosmeticRamp(dye, this.dyes.palette);
    const dyed = worn && Object.values(ramps).includes(worn) ? dye : null;
    const stem = JSON.stringify([figure, dyes, dyed, horse, anim]).slice(0, -1);
    return { figure, ramps, whole, trimmed, moves, stem };
  }

  /** A figure's frame in a move and a view, composed `haste` if it is not kept or under way, and hurried if it is
   *  under way and now shown; the frame once composed, or 'coming' while it is composed. A move carries the props,
   *  instrument or spark the forge draws in it; a weapon glowing in `glow` its outline, and a cast's spark recoloured
   *  to it. A frame shown before it is composed has the rest of its move's frames in that view asked for with it, in
   *  the order they play, so its loop plays through once the first comes. */
  private ask(
    dress: Dress,
    anim: string,
    view: number,
    frame: number,
    flip = false,
    glow: GlowLook = 0,
    haste: Haste = 'now',
    alone?: readonly string[],
  ): Card | 'coming' | null {
    const { figure, ramps, whole, trimmed, moves, key } = this.framed(dress, anim, view, frame, flip, glow, alone);
    const kept = this.kept.get(key);
    if (kept !== undefined) {
      // Asked again, it is kept the longest of all.
      this.kept.delete(key);
      this.kept.set(key, kept);
      return kept;
    }
    if (this.composing.has(key)) {
      if (haste === 'now') this.composer.hurry(key);
      return 'coming';
    }
    const failed = this.failedAt.get(key);
    if (failed !== undefined && performance.now() - failed < RETRY_AFTER_MS) return null;
    this.failedAt.delete(key);
    this.composing.add(key);
    this.composer
      .compose(key, { figure, anim, view, frame, ramps, whole, trimmed, moves, glow, ...(alone && { alone }) }, haste)
      .then((composed) => {
        const moves = composed ? marksOf(composed.pixels) : 0;
        // Embers rise past the outline: the picture, and its weapon's glow field with it, grown clear to hold them.
        const sparks =
          composed && moves & EMBERS
            ? padForEmbers(composed.pixels, composed.width, composed.height, composed.root)
            : null;
        const shown = sparks ?? composed;
        const made = shown && this.scene.card(shown.pixels, shown.width, shown.height, shown.root);
        const card = made && moves ? { ...made, moves } : made;
        const own = composed?.field;
        const grownField = own && sparks ? padForEmbers(own.data, own.width, own.height, [0, 0], FAR_FIELD) : null;
        const field =
          own && grownField ? { data: grownField.pixels, width: grownField.width, height: grownField.height } : own;
        this.kept.set(
          key,
          card && field && glow ? { ...card, glow: { texture: this.scene.glow(field), look: glow } } : card,
        );
      })
      .catch((error: unknown) => {
        this.failure = error instanceof Error ? error.message : String(error);
        this.failedAt.set(key, performance.now());
      })
      .finally(() => this.composing.delete(key));
    if (haste === 'now') {
      const frames = this.frames(dress.body, anim);
      for (let ahead = 1; ahead < frames; ahead++)
        this.ask(dress, anim, view, (frame + ahead) % frames, flip, glow, 'ahead', alone);
    }
    return 'coming';
  }

  /** A figure's card in a move, a view and a frame, its weapon glowing in `glow`, or the last card it showed while
   *  this one is composed: given `alone`, those of its layers by themselves (a horse without its rider). A figure whose
   *  `feet` stand in the world (metres) keeps the card it showed on the frames the scene does not pose it
   *  (`CardMaker.poseDue`), unless it is now seen in another view or from its other side. */
  card(
    id: number,
    dress: Dress,
    anim: string,
    view: number,
    frame: number,
    flip = false,
    glow: GlowLook = 0,
    feet?: readonly [number, number, number],
    alone?: readonly string[],
  ): Card | null {
    const last = this.last.get(id);
    if (feet) {
      const side = view * 2 + (flip ? 1 : 0);
      if (last && this.sides.get(id) === side && this.scene.poseDue?.(id, feet) === false) return last;
      this.sides.set(id, side);
    }
    const asked = this.ask(dress, anim, view, frame, flip, glow, 'now', alone);
    const card = asked === 'coming' ? null : asked;
    if (card) this.last.set(id, card);
    const shown = card ?? last ?? null;
    // A figure with nothing of its own to show yet stands in for itself; one showing its last frame while the next
    // composes does not, nor one whose frame failed.
    if (!shown && asked === 'coming') standIn('figures');
    return shown;
  }

  /** Queues every view and frame of a dress's moves to be composed ahead of need, as drawn and as mirrored, its weapon
   *  glowing in `glow`, once for each dress; they replace whatever is still queued for the same figure (`owner`), as
   *  only its newest dress will be shown, and leave every other figure's queued. The moves (`anims`, the same for the
   *  same dress) are asked for only when the dress is new: a figure warms each frame. */
  warm(dress: Dress, anims: () => readonly string[], glow: GlowLook = 0, owner: number | string = 0): void {
    let keys = this.warmKeys.get(dress);
    if (!keys) this.warmKeys.set(dress, (keys = []));
    const key = (keys[glow] ??= JSON.stringify([dress, glow]));
    if (this.warmed.has(key)) return;
    this.warmed.add(key);
    // A dress replaced before all of it was composed is warmed again if it is worn again.
    for (const dropped of this.queued) if (dropped.owner === owner) this.warmed.delete(dropped.key);
    const others = this.queued.filter((queued) => queued.owner !== owner);
    this.queued.splice(0, this.queued.length, ...others);
    const kept = structuredClone(dress);
    const strips = new Set<string>();
    for (const anim of anims()) {
      if (!this.looks.bodies[dress.body]?.anims[anim]) continue;
      for (const flip of [false, true]) {
        const figure = this.figured(kept, anim, flip);
        for (const path of stripsOf({ figure, anim, view: 0, frame: 0, ramps: {}, glow }, this.looks)) strips.add(path);
      }
      for (let view = 0; view < VIEWS; view++)
        for (let frame = 0; frame < this.frames(dress.body, anim); frame++)
          for (const flip of MIRRORED.has(view) ? [false, true] : [false])
            this.queued.push({ dress: kept, anim, view, frame, flip, glow, owner, key });
    }
    // Fetching a move's strips takes far longer than composing its frames (a second against milliseconds), and a blow
    // is over sooner: so every strip the dress plays is fetched now, and its first blow is not shown as a still.
    this.composer.prefetch([...strips]);
  }

  /** Lets go of a figure that has left: the last card it showed is no longer kept for it. */
  forget(id: number): void {
    this.last.delete(id);
    this.sides.delete(id);
  }

  /** Starts composing a few queued frames, while few are under way, so warming never holds up a frame. Warming fills
   *  the kept frames up to the most and never past: only frames asked for go past it, and then the least lately asked
   *  for are let go here, before a frame asks for any, so none handed out this frame is destroyed under it; a figure
   *  whose last card goes shows nothing until its next is composed. A warmed frame let go has its dress warmed again,
   *  into the room let go, the next time its figure warms. */
  pump(): void {
    if (this.kept.size > this.limits.most) {
      const gone = new Set<Card>();
      for (const [key, card] of this.kept) {
        if (this.kept.size <= this.limits.after) break;
        this.kept.delete(key);
        const dress = this.warmedBy.get(key);
        if (dress !== undefined) {
          this.warmed.delete(dress);
          this.warmedBy.delete(key);
        }
        if (card) gone.add(card);
      }
      for (const [id, card] of this.last) if (gone.has(card)) this.last.delete(id);
      for (const card of gone) {
        card.texture.destroy();
        card.glow?.texture.destroy();
      }
    }
    const now = performance.now();
    for (const [key, failed] of this.failedAt) {
      if (now - failed < RETRY_AFTER_MS) break;
      this.failedAt.delete(key);
    }
    const pace = this.composer.offPage ? WARM_OFF_PAGE : WARM_ON_PAGE;
    let started = 0;
    for (let looked = 0; looked < WARM_LOOKS && started < pace.aTick; looked++) {
      if (this.composing.size >= pace.underWay || this.kept.size + this.composing.size >= this.limits.most) return;
      const next = this.queued.shift();
      if (!next) return;
      const { key } = this.framed(next.dress, next.anim, next.view, next.frame, next.flip, next.glow);
      if (this.kept.has(key) || this.composing.has(key) || this.failedAt.has(key)) continue;
      this.warmedBy.set(key, next.key);
      this.ask(next.dress, next.anim, next.view, next.frame, next.flip, next.glow, 'later');
      started += 1;
    }
  }
}
