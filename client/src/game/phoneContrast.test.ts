// The phone's contrast over the world, measured from the colours each piece really draws with (WCAG's relative
// luminance, each translucent colour laid over the ground it stands on), over seven worlds: snow, sand and sky; mid
// stone, grass and the pictures' dusk; and night. And the sides the phone's notices and feed slide in from.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THREAT, THREAT_INK, threatMarkNode } from '../combat/phoneThreats.ts';
import { ELEMENTS, RARITIES } from '../player/gear.ts';
import { PHONE } from '../player/phone.ts';
import { TONES } from '../plus/tones.ts';
import type { Child, Node, Picture } from '../ui/node.ts';
import { AcquiredFeed } from './acquiredFeed.ts';
import { elementInk, kindLine } from './gearCard.ts';
import { over as overBase, sizesOf } from './gearNodes.ts';
import { sampleGear } from './gearShots.ts';
import { noticesNode } from './hudPieces.ts';
import { DISC, disc, ringPicture, STICK_RING, TAUGHT_RING, taughtPicture } from './phoneDiscs.ts';
import { drawnUi, onPhone } from './phoneRig.test.ts';

type Rgba = readonly [number, number, number, number];

/** A CSS colour, `#rrggbb`, `rgb()` or `rgba()`, as channels 0 to 255 and its alpha. */
function parse(css: string): Rgba {
  const hex = css.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
    return [red, green, blue, 1];
  }
  const [red = 0, green = 0, blue = 0, alpha = 1] = (css.match(/\(([^)]*)\)/)?.[1] ?? '').split(',').map(Number);
  return [red, green, blue, alpha];
}

/** `top` at its alpha times `strength` laid over the opaque `under`. */
const over = (top: Rgba, under: Rgba, strength = 1): Rgba => {
  const alpha = top[3] * strength;
  const mix = (channel: number) => (top[channel] ?? 0) * alpha + (under[channel] ?? 0) * (1 - alpha);
  return [mix(0), mix(1), mix(2), 1];
};

const luminance = (colour: Rgba): number => {
  const linear = (channel: number) => {
    const share = channel / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(colour[0]) + 0.7152 * linear(colour[1]) + 0.0722 * linear(colour[2]);
};

const ratio = (one: Rgba, other: Rgba): number => {
  const [light, dark] = [luminance(one), luminance(other)].sort((first, second) => second - first);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

const WORLDS: Record<string, Rgba> = {
  snow: parse('#eef2f5'),
  sand: parse('#d8c391'),
  sky: parse('#a8cbe8'),
  midstone: parse('#7a7a74'),
  grass: parse('#5a7638'),
  dusk: parse('#4a5662'),
  night: parse('#10141a'),
};

/** The colours a picture's drawing strokes with, in order, as its `draw` gives them to a recording context. */
function strokes(picture: Picture): string[] {
  const said: string[] = [];
  const context = new Proxy({ strokeStyle: '', fillStyle: '' } as Record<string, unknown>, {
    get: (held, name: string) =>
      name in held ? held[name] : name === 'stroke' ? () => said.push(String(held['strokeStyle'])) : () => undefined,
    set: (held, name: string, value) => {
      held[name] = value;
      return true;
    },
  });
  const source = picture.source as { draw: (context: unknown, width: number, height: number) => void };
  source.draw(context, picture.pixel?.width ?? 100, picture.pixel?.height ?? 100);
  return said;
}

test("a round button's edge reaches 3:1 on every world, its keyline drawn outside its rim", () => {
  const drawn = strokes(disc(52, 'rest'));
  assert.deepEqual(drawn.slice(0, 2), [DISC.keyline, DISC.rim], 'the keyline, then the rim');
  for (const [name, ground] of Object.entries(WORLDS)) {
    const edge = Math.max(ratio(over(parse(DISC.keyline), ground), ground), ratio(parse(DISC.rim), ground));
    assert.ok(edge >= 3, `${name}: ${edge.toFixed(2)}`);
  }
});

test("the stick's ring and a lesson's ring keep a dark keyline under their line, reading at 3:1 on every world", () => {
  for (const [picture, line, keyline] of [
    [ringPicture(200), STICK_RING.line, STICK_RING.keyline],
    [taughtPicture(80), TAUGHT_RING.line, TAUGHT_RING.keyline],
  ] as const) {
    const drawn = strokes(picture);
    assert.ok(drawn.indexOf(keyline) >= 0 && drawn.indexOf(keyline) < drawn.indexOf(line), 'the keyline under');
    for (const [name, ground] of Object.entries(WORLDS)) {
      const edge = Math.max(ratio(over(parse(keyline), ground), ground), ratio(over(parse(line), ground), ground));
      assert.ok(edge >= 3, `${line} on ${name}: ${edge.toFixed(2)}`);
    }
  }
});

test("a foe's edge mark keeps its fade but never falls under 3:1, by a dark outline that stays whole", () => {
  const reds: number[] = [];
  for (const strength of [THREAT.faint, 0.6, 1]) {
    const node = threatMarkNode({ x: 10, y: 10, angle: 0, strength, winding: false });
    const [fill, outline] = (node.children ?? []) as Node[];
    reds.push(fill?.opacity ?? 1);
    assert.equal(outline?.opacity ?? 1, 1, 'the outline does not');
    assert.match(String((outline?.picture?.source as { svg: string }).svg), /stroke="rgba\(0,0,0,0.85\)"/);
    for (const [name, ground] of Object.entries(WORLDS)) {
      const edge = over(parse(THREAT_INK.outline), ground);
      const red = over(parse(THREAT_INK.red), ground, fill?.opacity ?? 1);
      const best = Math.max(ratio(edge, ground), ratio(red, edge));
      assert.ok(best >= 3, `${strength} on ${name}: ${best.toFixed(2)}`);
    }
  }
  const [far = 0, mid = 0, near = 0] = reds;
  assert.ok(far < mid && mid < near && near === 1, `the red fades with distance: ${reds.join(', ')}`);
});

/** Every node with words in `node`'s tree. */
function texts(node: Child, found: Node[] = []): Node[] {
  if (!node) return found;
  if (node.text) found.push(node);
  for (const child of node.children ?? []) texts(child, found);
  return found;
}

/** A feed over the sample gear, Aurem just gained, on a clock moved by hand. */
function gainedFeed() {
  let now = 0;
  let gear = sampleGear();
  const shown = new AcquiredFeed(
    () => ({ gear, ask: () => undefined, forge: null, dress: null }),
    () => {
      throw new Error('no forge here');
    },
    () => now,
  );
  const view = { width: 390, height: 844 };
  const sizes = sizesOf(view.width, view.height, 1);
  shown.node(sizes, view, false);
  now += 11_000;
  gear = { ...gear, aurem: gear.aurem + 120 };
  return { node: () => shown.node(sizes, view, false), wait: (span: number) => (now += span) };
}

test("on a phone the Acquired feed's short lines wear the halo the other words over the world wear", () =>
  onPhone(() => {
    const feed = gainedFeed();
    feed.wait(400);
    const words = texts(feed.node()).filter((each) => String(each.text?.words).startsWith('+'));
    assert.ok(words.length > 0);
    for (const each of words) {
      assert.equal(each.text?.edge, 'halo', String(each.text?.words));
      const halo = parse(each.text?.edgeColour ?? TONES.outline);
      assert.ok(ratio(parse(each.text?.colour ?? TONES.ink), halo) >= 16, 'the halo against the glyph');
    }
  }));

test('laid for either hand, the notices and the Acquired feed come in where they stand, never across the view', () => {
  for (const left of [false, true])
    onPhone(() => {
      PHONE.left = left;
      const feed = gainedFeed();
      const shown = feed.node();
      const cards = (shown ? (shown.children ?? []) : []) as Node[];
      assert.ok(cards.length > 0, 'the feed stands');
      for (const card of cards) assert.equal(card.offset?.[0] ?? 0, 0, `feed, left ${left}: no slide across`);
      const ui = drawnUi();
      const view = { width: 390, height: 844, fight: false } as never;
      const rows = [{ text: 'The tide turns', since: 0 }];
      ui.frame({ width: 390, height: 844, scale: 1 }, [], 0);
      ui.draw({ width: 'grow', height: 'grow', children: [noticesNode(ui, view, rows, 0.05, false)] });
      const notice = (noticesNode(ui, view, rows, 0.05, false)?.children ?? [])[0] as Node;
      assert.equal(notice.offset?.[0] ?? 0, 0, `notice, left ${left}: no slide across`);
      assert.ok((notice.offset?.[1] ?? 0) > 0, `notice, left ${left}: it rises in`);
    });
});

test("on a phone an item card's element names reach 4.5:1 on every rarity's band; a computer's keep their own", () => {
  for (const rarity of RARITIES) {
    const band = parse(overBase(rarity.rgb, 0.29, '#15171c'));
    ELEMENTS.forEach((element, index) => {
      if (!element) return;
      onPhone(() => {
        const ink = elementInk(index);
        assert.ok(ratio(parse(ink), band) >= 4.5, `${element.name} on ${rarity.name}: ${ratio(parse(ink), band)}`);
        const line = texts(kindLine('Sword', 1, index, 1)).map((each) => each.text?.colour);
        assert.ok(line.includes(ink), 'the card lays it');
      });
      assert.equal(elementInk(index), element.colour);
    });
  }
});
