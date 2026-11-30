type Colour = readonly [number, number, number];
type Ramp = readonly Colour[];

/** Each body's skin ramp a view and each race's ramp on it (the forge's forgeRaceSkins.json). */
export interface RaceSkins {
  readonly bodies: Readonly<
    Record<string, { readonly skin?: readonly Ramp[]; readonly races?: Readonly<Record<string, Ramp>> }>
  >;
}

/** Each body's hair colour ramps, by race, `*` for any race (the forge's forgeHairColours.json). */
export interface HairColours {
  readonly bodies: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, Ramp>>>>>>;
}

const sum3 = (colour: readonly number[]) => (colour[0] ?? 0) + (colour[1] ?? 0) + (colour[2] ?? 0);
const CHANNELS = [0, 1, 2] as const;
/** How wide a race's tone is smoothed, in its ramp's shares either side. */
const TONE_SPAN = 12;

/** A colour along a ramp at a fractional index, the shares either side mixed. */
function along(ramp: Ramp, spot: number): number[] {
  const index = Math.max(0, Math.min(ramp.length - 1, spot));
  const low = Math.floor(index);
  const high = Math.min(ramp.length - 1, low + 1);
  const share = index - low;
  return CHANNELS.map((channel) => (ramp[low]?.[channel] ?? 0) * (1 - share) + (ramp[high]?.[channel] ?? 0) * share);
}

/** The races' mean skin on a body, share for share. */
function racesMean(races: Readonly<Record<string, Ramp>>): Colour[] {
  const ramps = Object.values(races);
  const length = ramps[0]?.length ?? 0;
  return Array.from({ length }, (unused, index) => {
    const mean = CHANNELS.map((channel) => ramps.reduce((total, ramp) => total + (ramp[index]?.[channel] ?? 0), 0));
    return [mean[0] / ramps.length, mean[1] / ramps.length, mean[2] / ramps.length] as const;
  });
}

/** A race's tone at each share of its ramp: its colour over the races' mean, smoothed, held within a third and three
 *  times. */
function raceTones(races: Readonly<Record<string, Ramp>>, ramp: Ramp): Colour[] {
  const mean = racesMean(races);
  const raw = ramp.map((colour, index) =>
    CHANNELS.map((channel) => colour[channel] / Math.max(1, mean[index]?.[channel] ?? 0)),
  );
  return raw.map((unused, index) => {
    const near = raw.slice(Math.max(0, index - TONE_SPAN), index + TONE_SPAN + 1);
    const tone = CHANNELS.map((channel) => {
      const average = near.reduce((total, rawTone) => total + (rawTone[channel] ?? 0), 0) / near.length;
      return Math.max(1 / 3, Math.min(3, average));
    });
    return [tone[0], tone[1], tone[2]] as const;
  });
}

/** A body's skin in a race's colours in one view, for each texel brightness 0..255: the body's own colour at that
 *  share of its ramp times the race's tone there. Null where the race or the body has no skin ramp. */
export function raceSkinLut(skins: RaceSkins, body: string, race: string, view: number): Uint8Array | null {
  const own = skins.bodies[body];
  const ramp = own?.races?.[race];
  const skin = own?.skin?.[view];
  if (!ramp || !skin || !own.races) return null;
  const tones = raceTones(own.races, ramp);
  const lum = skin.map((colour) => sum3(colour) / 3);
  const count = lum.length;
  const first = lum[0] ?? 0;
  const last = lum[count - 1] ?? 0;
  const lut = new Uint8Array(256 * 3);
  for (let bright = 0; bright < 256; bright++) {
    let spot = count - 1;
    let scale = 1;
    if (bright <= first) {
      spot = 0;
      scale = bright / Math.max(1, first);
    } else if (bright < last) {
      let index = 0;
      while ((lum[index + 1] ?? Infinity) <= bright) index++;
      const span = (lum[index + 1] ?? 0) - (lum[index] ?? 0);
      spot = index + (span > 0 ? (bright - (lum[index] ?? 0)) / span : 0);
    }
    const base = along(skin, spot);
    const tone = along(tones, ((spot + 0.5) / count) * tones.length - 0.5);
    let colour = CHANNELS.map((channel) => (base[channel] ?? 0) * scale * (tone[channel] ?? 1));
    // Never darker than the brightness below it: the ramp holds runs of shares at one light in different hues.
    const floor = bright > 0 ? sum3([...lut.subarray(bright * 3 - 3, bright * 3)]) : 0;
    const got = sum3(colour);
    if (got < floor && got > 0) colour = colour.map((value) => value * (floor / got));
    lut.set(
      colour.map((value) => Math.max(0, Math.min(255, Math.round(value)))),
      bright * 3,
    );
  }
  return lut;
}

/** A race's tone on a body as a whole: its skin's mean over the races' mean, factors for red, green and blue. */
export function raceTone(skins: RaceSkins, body: string, race: string): Colour | null {
  const own = skins.bodies[body];
  const ramp = own?.races?.[race];
  if (!ramp || !own.races || !own.skin?.length) return null;
  const mean = (list: readonly Colour[]) =>
    CHANNELS.map((channel) => list.reduce((total, colour) => total + colour[channel], 0) / list.length);
  const mine = mean(ramp);
  const theirs = mean(racesMean(own.races));
  return [
    (mine[0] ?? 0) / Math.max(1, theirs[0] ?? 0),
    (mine[1] ?? 0) / Math.max(1, theirs[1] ?? 0),
    (mine[2] ?? 0) / Math.max(1, theirs[2] ?? 0),
  ];
}

/** A Felid's or an Anole's shade before one is chosen, and the one that leaves its race as the forge draws it. */
export const MIDDLE_SHADE = 0.5;
/** How far toward white the lightest shade lifts its race as drawn: a lift, not a share up, so a coat's light texels
 *  keep their shading instead of all reaching white. */
const LIGHTEST_LIFT = 0.25;
/** The layers a beast race draws in its own skin (`looks.ts` `layersOf`), `<race>` the forge's name for it. */
const BEAST_OWN = ['body_<race>', 'body_<race>_helmed', 'face_<race>', 'face_hooded_<race>'];

/** A channel of a race's skin in a shade from 0 (the lightest) to 1 (the deepest): lifted toward white by up to
 *  `LIGHTEST_LIFT` at 0, as drawn at the middle, and at 1 as much darker as a Human's deepest tone is than its darkest
 *  skin (`DEEPEST`); null at the middle, where nothing changes. */
function shadeOf(shade: number): ((value: number) => number) | null {
  const spot = Math.max(0, Math.min(1, shade));
  if (spot === MIDDLE_SHADE) return null;
  const lift = ((MIDDLE_SHADE - spot) / MIDDLE_SHADE) * LIGHTEST_LIFT;
  const deeper = 1 - ((spot - MIDDLE_SHADE) / MIDDLE_SHADE) * (1 - DEEPEST);
  return spot < MIDDLE_SHADE ? (value) => value + (255 - value) * lift : (value) => value * deeper;
}

/** A colour (each channel 0 to 255) of a race's skin as `shade` shades it. */
export function shaded(colour: readonly number[], shade: number): number[] {
  const shading = shadeOf(shade);
  return colour.map((value) => Math.round(shading ? shading(value) : value));
}

/** How a layer's texels take a race in one view, changing `rgb` in place; null where the layer is not skin. The bare
 *  body follows its ramp; a painted face (`face`, `face_…`) takes the race's tone as a whole. A beast race's own body
 *  and face (`BEAST_OWN`) keep their colours, lighter or deeper by `shade`, from 0 (the lightest) to 1 (the
 *  deepest). */
export function raceSkinOf(
  skins: RaceSkins,
  layer: string,
  body: string,
  race: string | null,
  view: number,
  shade = MIDDLE_SHADE,
): ((rgb: number[]) => void) | null {
  if (!race) return null;
  if (BEAST_OWN.some((own) => layer === own.replace('<race>', race))) {
    const shaded = shadeOf(shade);
    // Every channel alike keeps each texel's hue: the coat or the scales stay the race's own colours.
    return (
      shaded &&
      ((rgb) => {
        for (const channel of CHANNELS)
          rgb[channel] = Math.max(0, Math.min(255, Math.round(shaded(rgb[channel] ?? 0))));
      })
    );
  }
  if (layer === 'body') {
    const lut = raceSkinLut(skins, body, race, view);
    return (
      lut &&
      ((rgb) => {
        const spot = Math.round(sum3(rgb) / 3) * 3;
        rgb[0] = lut[spot] ?? 0;
        rgb[1] = lut[spot + 1] ?? 0;
        rgb[2] = lut[spot + 2] ?? 0;
      })
    );
  }
  if (layer === 'face' || layer.startsWith('face_')) {
    const tone = raceTone(skins, body, race);
    return (
      tone &&
      ((rgb) => {
        for (const channel of CHANNELS) rgb[channel] = Math.min(255, Math.round((rgb[channel] ?? 0) * tone[channel]));
      })
    );
  }
  return null;
}

/** A hair colour's ramp on a body for a race: 16 colours darkest first; the body's own across its races where the
 *  race has none; one the page makes (`MADE_HAIR`) from those ramps; else null. */
export function hairRamp(hair: HairColours, body: string, race: string | null, colour: string): Ramp | null {
  const own = hair.bodies[body];
  const named = <Value>(table: Readonly<Record<string, Value>> | undefined, key: string) =>
    table && Object.hasOwn(table, key) ? table[key] : undefined;
  const forge = (name: string) => (race ? named(named(own, race), name) : undefined) ?? named(named(own, '*'), name);
  return forge(colour) ?? named(MADE_HAIR, colour)?.((name) => forge(name) ?? null) ?? null;
}

/** Two ramps mixed step for step, `share` of the second; null where either is missing. */
function mixed(first: Ramp | null, second: Ramp | null, share: number): Ramp | null {
  if (!first || !second) return null;
  return first.map((colour, step) => {
    const other = second[step] ?? colour;
    const [red, green, blue] = CHANNELS.map((channel) =>
      Math.round(colour[channel] * (1 - share) + other[channel] * share),
    );
    return [red ?? 0, green ?? 0, blue ?? 0] as const;
  });
}

/** A ramp with its light kept and its hue turned cold, more so the lighter its step: a blue sheen on its light. */
function cold(ramp: Ramp | null): Ramp | null {
  return (
    ramp &&
    ramp.map((colour, step) => {
      const lit = step / Math.max(1, ramp.length - 1);
      const turned = [colour[0] * (1 - 0.2 * lit), colour[1] * (1 - 0.03 * lit), colour[2] * (1 + 0.22 * lit)];
      const keep = sum3(colour) / Math.max(1, sum3(turned));
      const [red, green, blue] = turned.map((value) => Math.max(0, Math.min(255, Math.round(value * keep))));
      return [red ?? 0, green ?? 0, blue ?? 0] as const;
    })
  );
}

/** The hair colours the page makes from the forge's own ramps, step for step, as no forge render publishes them; each
 *  is given the forge's ramp of a colour by its name. */
const MADE_HAIR: Readonly<Record<string, (forge: (colour: string) => Ramp | null) => Ramp | null>> = {
  raven: (forge) => cold(forge('black')),
  chestnut: (forge) => mixed(forge('brown'), forge('auburn'), 0.5),
  copper: (forge) => mixed(forge('red'), forge('blond'), 0.35),
  // Blond's light steps have next to no blue: more of it would turn these yellow.
  ash: (forge) => mixed(forge('grey'), forge('blond'), 0.35),
  platinum: (forge) => mixed(forge('white'), forge('blond'), 0.3),
};
/** The made hair colours' names. */
export const MADE_HAIR_COLOURS: readonly string[] = Object.keys(MADE_HAIR);

/** The forge's skin ramps a human may take, the four of natural skin; the forge's ash-grey and golden ones are not. */
const HUMAN_SKINS = ['nord', 'breton', 'woodelf', 'redguard'];
/** How much darker than the darkest ramp the deepest tone is. */
const DEEPEST = 0.6;

/** The human skin ramps a body has, lightest first. */
export function skinTones(skins: RaceSkins, body: string): string[] {
  const races = skins.bodies[body]?.races ?? {};
  const light = (race: string) => (races[race] ?? []).reduce((total, colour) => total + sum3(colour), 0);
  return HUMAN_SKINS.filter((race) => races[race]).sort((first, second) => light(second) - light(first));
}

/** How a layer's texels take a human skin tone from 0 (the lightest) to 1 (the deepest), changing `rgb` in place: the
 *  two nearest ramps mixed by where the tone lies between them, the darkest ramp darkened for the deepest tones. Null
 *  where the layer is not skin. */
export function toneSkinOf(
  skins: RaceSkins,
  layer: string,
  body: string,
  tone: number,
  view: number,
): ((rgb: number[]) => void) | null {
  const tones = skinTones(skins, body);
  const spot = Math.max(0, Math.min(1, tone)) * tones.length;
  const rampAt = (index: number): ((rgb: number[]) => void) | null => {
    const own = raceSkinOf(skins, layer, body, tones[Math.min(index, tones.length - 1)] ?? null, view);
    if (!own || index < tones.length) return own;
    return (rgb) => {
      own(rgb);
      for (const channel of CHANNELS) rgb[channel] = Math.round((rgb[channel] ?? 0) * DEEPEST);
    };
  };
  const low = rampAt(Math.floor(spot));
  const high = rampAt(Math.ceil(spot));
  if (!low || !high) return low ?? high;
  const share = spot - Math.floor(spot);
  return (rgb) => {
    const first = [...rgb];
    const second = [...rgb];
    low(first);
    high(second);
    for (const channel of CHANNELS)
      rgb[channel] = Math.round((first[channel] ?? 0) * (1 - share) + (second[channel] ?? 0) * share);
  };
}
