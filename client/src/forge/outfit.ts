/** The armour pieces, each worn in a set: a metal (`iron`…`daedric`), `leather`, `chain` or a guild's. */
export const ARMOUR_PIECES = ['helm', 'pauldrons', 'cuirass', 'gauntlets', 'greaves', 'boots'] as const;
export type ArmourPiece = (typeof ARMOUR_PIECES)[number];

/** Hair: a style (`bald` draws none), a colour, and the beard it is worn with (none where absent), worn with the one
 *  brow every figure with hair has, all in its colour. */
export interface Hair {
  readonly style: string;
  readonly colour: string;
  readonly beard?: string | null;
}

/** What a figure wears and holds: a set for each armour piece, garments in the order they are put on with the dye of
 *  each, what is in each hand (`grip` 'hilt' for both on the right's sword, a greatsword), and whether the weapons are
 *  out or put away. Null hair is no hair, beard or brows. */
export interface Outfit {
  readonly armour: Readonly<Partial<Record<ArmourPiece, string>>>;
  readonly garments: readonly string[];
  readonly dyes: Readonly<Record<string, string>>;
  readonly right: string | null;
  readonly left: string | null;
  readonly drawn: boolean;
  readonly grip?: 'hilt' | null;
  readonly hair: Hair | null;
  /** Whether the weapons put away are left off the figure: an Anima's hands hold them. */
  readonly bare?: boolean;
  /** The cosmetics worn over it by id (forge/cosmetics.ts): the dye laid on the armour, the horse's coat and the
   *  barding over the horse; none keeps the own colours and the bare horse. */
  readonly dye?: string | null;
  readonly coat?: string | null;
  readonly barding?: string | null;
}

/** Garments whose skirt falls to the ankles: a cloak worn with one hangs clear of it, and greaves are hidden. */
const FULL_SKIRT = new Set([
  'evening_gown',
  'day_gown',
  'casual_dress',
  'strapless_dress',
  'long_skirt',
  'long_skirt_slit',
  'formal_eodoric',
  'plain_robes',
  'plain_robes_hooded',
  'priest_robes',
  'priestess_robes',
]);
/** A hooded garment and what it is under a helm: its hood down. */
const HOOD_DOWN: Readonly<Record<string, string>> = {
  casual_cloak_hooded: 'casual_cloak',
  formal_cloak_hooded: 'formal_cloak',
  plain_robes_hooded: 'plain_robes',
};
/** Hair styles that hang, each drawn clear of armour (`_plated`) and over a cloak (`_cloaked`); a crop has none. */
const HANGING = new Set(['braid', 'long', 'ponytail', 'short', 'shoulder', 'sidebraid', 'tails', 'tied', 'warrior']);
/** Garments worn on the chest: with one, armour has no padding drawn under it. */
const CHEST =
  /^(shirt_|straps|armbands|fancy_armbands|sash|kimono|eodoric|formal_eodoric|khajiit_suit|toga|vest|peasant_blouse)|(_surcoat|tunic|robes|_straps|brassiere|_gown|dress)$/;
/** Pieces of armour that hold a drape out from the body. */
const PLATING: readonly ArmourPiece[] = ['cuirass', 'greaves', 'boots'];

/** Where a weapon is worn while it is not in the hand, and while it is (an empty scabbard, a quiver). A mace hangs at
 *  the hip as a sword does, a warhammer or a flail on the back as the battle axe does; none leaves anything behind
 *  while it is out. The left hand's blade or mace sits at the right hip (`_l`). */
export function wornWeapon(weapon: string, out: boolean): string[] {
  const left = weapon.endsWith('_l') ? '_l' : '';
  const name = left ? weapon.slice(0, -2) : weapon;
  const [kind = ''] = name.split('_');
  if (kind === 'sword') return [out ? `scabbard_sword${left}` : `sheath_sword${left}`];
  if (kind === 'dagger') return [`${out ? 'scabbard' : 'sheath'}_${name}${left}`];
  if (kind === 'pistolet') return [out ? `scabbard_${name}${left}` : `sheath_${name}${left}`];
  if (kind === 'bow') return out ? ['quiver'] : [`sheath_${name}`, 'quiver'];
  if (kind === 'shield') return out ? [] : [`slung_${name}`];
  if (out) return [];
  if (kind === 'axe') return ['sheath_axe'];
  if (kind === 'staff' || kind === 'crossbow' || kind === 'thunderlock') return [`sheath_${name}`];
  if (kind === 'mace') return [`sheath_${name}${left}`];
  if (kind === 'flail' || kind === 'warhammer') return [`sheath_${name}`];
  return [];
}

/**
 * The layers an outfit stacks, from the skin out, with its hair; only layers the body draws are kept. As the forge's
 * game dresses a figure: a helm shades the face (`face_<set>`) and lays a hood down; a raised hood shades the face as
 * well (`face_hooded`); armour with nothing over the chest has its set's padding under it; a drape hangs over plate
 * (`_plated`) or over a skirt to the ankles (`_skirted`), which also hides greaves; hair is hung clear of plate and
 * over a cloak, and neither it nor its beard and brows is drawn under a helm or a hood. Weapons put away are worn on
 * the body, unless the outfit is bare of them. Given a move, a weapon or shield the forge does not draw in it is worn
 * for it, as the forge's game plays a move with what is held or worn.
 */
export function outfitLayers(
  outfit: Outfit,
  drawn: Readonly<Record<string, readonly string[]>>,
  anim?: string,
): { gear: string[]; hair: { layers: string[]; colour: string } | null } {
  const gear: string[] = [];
  const add = (layer: string) => {
    if (drawn[layer] && !gear.includes(layer)) gear.push(layer);
  };
  const pieces = ARMOUR_PIECES.filter((piece) => outfit.armour[piece]);
  const helm = outfit.armour.helm;
  const plated = PLATING.some((piece) => outfit.armour[piece]);
  const skirted = outfit.garments.some((garment) => FULL_SKIRT.has(garment));
  const hangs = plated
    ? skirted
      ? ['plated_skirted', 'plated']
      : ['plated']
    : skirted
      ? ['skirted', 'drape']
      : ['drape'];
  if (helm) add(`face_${helm}`);
  const shown = skirted ? pieces.filter((piece) => piece !== 'greaves') : pieces;
  for (const piece of shown) add(`${piece}_${outfit.armour[piece] ?? ''}`);
  const chested = outfit.garments.some((garment) => CHEST.test(garment));
  const bodyArmour = shown.find((piece) => piece === 'cuirass' || piece === 'greaves');
  if (bodyArmour && !chested) add(`under_${outfit.armour[bodyArmour] ?? ''}`);
  for (const garment of outfit.garments) {
    const name = helm ? (HOOD_DOWN[garment] ?? garment) : garment;
    if (name in HOOD_DOWN) add('face_hooded');
    add(name);
    // A skirt to the ankles keeps its own fitted drape over armour.
    const own = FULL_SKIRT.has(garment) ? ['drape'] : hangs;
    const hang = own.map((way) => `${name}_${way}`).find((layer) => drawn[layer]);
    if (hang) add(hang);
  }
  const holds = (hand: string) => outfit.drawn && (anim === undefined || !!drawn[hand]?.includes(anim));
  for (const hand of [outfit.right, outfit.left])
    if (hand && !outfit.bare) for (const layer of wornWeapon(hand, holds(hand))) add(layer);
  for (const hand of [outfit.right, outfit.left]) if (hand && holds(hand)) add(hand);
  const covered = gear.some((layer) => /^(face|helm|hood)(_|$)/.test(layer) || /_hooded(_|$)/.test(layer));
  const cloaked = gear.some((layer) => /(^|_)cloak(_|$)/.test(layer));
  const style = outfit.hair?.style ?? '';
  const hung = HANGING.has(style)
    ? `${plated || !!outfit.armour.pauldrons ? '_plated' : ''}${cloaked ? '_cloaked' : ''}`
    : '';
  const beard = outfit.hair?.beard;
  const worn = [`hair_${style}${hung}`, beard && `beard_${beard}`, 'brows'];
  const layers = worn.filter((layer): layer is string => !!layer && !!drawn[layer]);
  const hair = outfit.hair && !covered && layers.length > 0 ? { layers, colour: outfit.hair.colour } : null;
  return { gear, hair };
}
