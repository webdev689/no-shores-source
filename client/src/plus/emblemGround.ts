/**
 * An emblem's ground, cell by cell, in the game's pixels: its two colours fallen through five bands whose edges are
 * dithered, a fine texture chosen for it, and toward the plate's end a scene where it has one. Every cell is given at
 * the drawing's own size, `unit` cells to a cell of the small drawing (1 for 24 cells high, 2 for 48), so the fine
 * drawing carries twice the detail rather than the small one grown.
 */

export type Rgb = readonly [number, number, number];

export const rgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
export const dark = (colour: Rgb, times: number): Rgb => [
  Math.round(colour[0] * times),
  Math.round(colour[1] * times),
  Math.round(colour[2] * times),
];

/** Each channel's share of light, by its value. */
const LINEAR = Array.from({ length: 256 }, (unused, channel) => {
  const share = channel / 255;
  return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
});

/** A colour's relative luminance, as the contrast of words is measured. */
export function luminance(colour: Rgb): number {
  return 0.2126 * (LINEAR[colour[0]] ?? 0) + 0.7152 * (LINEAR[colour[1]] ?? 0) + 0.0722 * (LINEAR[colour[2]] ?? 0);
}

/** The four by four ordered dither's threshold at a cell, from 0 up to under 1. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x: number, y: number): number => ((BAYER[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;

/** A whole number's hash, 0 up to under 1, the same every time. */
export const hash = (x: number, y: number, seed = 0): number => {
  let value = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(seed + 1, 83492791);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};

/** The ground's colour at a cell: top colour to foot colour in five bands, each band's lower edge dithered into the
 *  next, so it reads as pixel art's bands rather than a smooth fall. */
export function banded(top: Rgb, foot: Rgb, x: number, y: number, high: number): Rgb {
  const fall = (y / (high - 1)) * 4;
  const band = Math.floor(fall);
  const edge = Math.min(1, Math.max(0, (fall - band - 0.6) / 0.4));
  const level = Math.min(4, band + (dither(x, y) < edge ? 1 : 0));
  return mix(top, foot, level / 4);
}

/** A texture's mark at a cell: above 0 lit toward the accent, below 0 shaded, 0 the ground alone. */
export function textured(texture: string, x: number, y: number, unit: number, high: number): number {
  const [across, down] = [x / unit, y / unit];
  switch (texture) {
    case 'waves': {
      // Rows of swell, each crest a lit line with a shaded trough under it.
      const crest = (down + Math.round(Math.sin(across / 3 + Math.floor(down / 6)) * 1.5) + 24) % 6;
      return crest < 1 / unit ? 1 : crest < 2 / unit ? -0.6 : 0;
    }
    case 'stars': {
      const glint = hash(x, y, 7);
      if (glint > 0.996) return 1;
      if (glint > 0.985) return 0.5;
      // A rarer bright star throws a cross.
      const near = [
        [x - unit, y],
        [x + unit, y],
        [x, y - unit],
        [x, y + unit],
      ].some(([nearX = 0, nearY = 0]) => hash(nearX, nearY, 7) > 0.9993);
      return near ? 0.6 : 0;
    }
    case 'grain': {
      const line =
        (down + Math.sin(across / 9 + Math.floor(down / 7)) * 1.6 + hash(Math.floor(across / 13), 0, 3) * 4) % 5;
      return line < 1 / unit ? -0.7 : line > 4 ? 0.25 : 0;
    }
    case 'weave': {
      const [warp, weft] = [Math.floor(across / 2), Math.floor(down / 2)];
      const over = (warp + weft) % 2 === 0;
      const seam = across % 2 < 1 / unit || down % 2 < 1 / unit;
      return seam ? -0.5 : over ? 0.35 : -0.15;
    }
    case 'planks': {
      const row = Math.floor(down / 6);
      const seam = down % 6 < 1 / unit;
      const joint = (across + hash(row, 1, 5) * 40) % 40 < 1 / unit;
      const nail =
        (across + hash(row, 1, 5) * 40) % 40 < 3 && (across + hash(row, 1, 5) * 40) % 40 >= 2 && down % 6 === 2;
      if (seam || joint) return -0.9;
      if (nail) return 0.8;
      return (down + Math.sin(across / 7) * 0.8) % 3 < 1 / unit ? -0.25 : 0;
    }
    case 'stone': {
      const course = Math.floor(down / 6);
      const length = 9 + Math.floor(hash(course, 2, 9) * 5);
      const along = (across + course * 5) % length;
      const mortar = down % 6 < 1 / unit || along < 1 / unit;
      if (mortar) return -0.8;
      return down % 6 < 2 && along > 1 ? 0.3 : hash(Math.floor(x / 2), Math.floor(y / 2), 4) > 0.93 ? -0.3 : 0;
    }
    case 'scales': {
      const row = Math.floor(down / 4);
      const shift = row % 2 ? 3 : 0;
      const [cellX, cellY] = [((across + shift) % 6) - 3, down % 4];
      const rim = Math.hypot(cellX, cellY - 4);
      return rim > 3.4 && rim < 3.4 + 1 / unit ? 0.8 : rim < 2 ? -0.3 : 0;
    }
    case 'rays': {
      // Rays thrown from the sign, wider as they go.
      const angle = Math.atan2(down - high / unit / 2, across);
      return Math.floor((angle + Math.PI) * 9) % 2 === 0 ? 0.3 : -0.12;
    }
    case 'mist': {
      const wisp =
        Math.sin(across / 11 + down / 3) + Math.sin(across / 5 - down / 2) * 0.6 + Math.sin(across / 23 + down) * 0.4;
      return wisp > 1.1 ? (dither(x, y) < (wisp - 1.1) * 2 ? 0.5 : 0) : 0;
    }
    case 'stripes':
      return (across + down) % 6 < 2 ? 0.6 : 0;
    case 'chevrons': {
      const chevron = (down + Math.abs((across % 8) - 4)) % 6;
      return chevron < 1 ? 0.8 : chevron < 1 + 1 / unit ? -0.4 : 0;
    }
    default:
      return 0;
  }
}

/** What a scene at the plate's end puts at a cell: a silhouette, the sky's disc, a glint on the water, or nothing.
 *  `x` counts from where the scene starts, `wide` is its length. */
export type Scened = 'shade' | 'disc' | 'glint' | 'water' | null;

export function scened(scene: string, x: number, y: number, unit: number, wide: number, high: number): Scened {
  if (!scene) return null;
  const [across, down, long, tall] = [x / unit, y / unit, wide / unit, high / unit];
  const horizon = Math.round(tall * 0.62);
  const disc = Math.hypot(across - long * 0.62, (down - tall * 0.34) * 1.05);
  const sea = down >= horizon;
  const swell = sea && (down + Math.round(Math.sin(across / 2.5))) % 3 === 0;
  switch (scene) {
    case 'horizon':
      if (disc < 4.5) return 'disc';
      if (sea) return Math.abs(across - long * 0.62) < 5 - (down - horizon) * 0.3 && swell ? 'glint' : 'water';
      return null;
    case 'isles': {
      const isle = (centre: number, width: number, height: number) =>
        Math.max(0, height * (1 - ((across - centre) / width) ** 2));
      const rise = Math.max(isle(long * 0.3, 9, 5), isle(long * 0.55, 6, 3), isle(long * 0.82, 11, 7));
      if (!sea && down >= horizon - rise) return 'shade';
      if (sea) return swell ? 'glint' : 'water';
      return disc < 3 ? 'disc' : null;
    }
    case 'skyline': {
      const block = Math.floor(across / 3);
      const height = 2 + Math.floor(hash(block, 3, 11) * 5) + (block % 7 === 3 ? 3 : 0);
      if (down >= horizon - height && down < horizon) {
        const window =
          across % 3 === 1 && (down - horizon) % 2 === 0 && hash(Math.floor(across), Math.floor(down), 2) > 0.6;
        return window ? 'glint' : 'shade';
      }
      if (sea) return swell ? 'glint' : 'water';
      return disc < 3 ? 'disc' : null;
    }
    case 'peaks': {
      const peak = (centre: number, height: number) => Math.max(0, height - Math.abs(across - centre) * 0.9);
      const rise = Math.max(peak(long * 0.25, 8), peak(long * 0.5, 12), peak(long * 0.8, 9));
      if (down >= horizon - rise && !sea) return down < horizon - rise + 2 && rise > 6 ? 'glint' : 'shade';
      if (sea) return swell ? 'glint' : 'water';
      return null;
    }
    default:
      return null;
  }
}
