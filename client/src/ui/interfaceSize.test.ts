import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interfaceScale, interfaceSize, setInterfaceSize, sizedForPhone, sizesOffered } from './interfaceSize.ts';

test("the interface's size is Auto's, the screen's ratio to a whole pixel, until a whole size is chosen", () => {
  assert.equal(interfaceSize(), 'auto');
  assert.deepEqual([interfaceScale(1), interfaceScale(1.5), interfaceScale(2)], [1, 2, 2]);
  setInterfaceSize('2');
  assert.deepEqual([interfaceScale(1), interfaceScale(2)], [2, 2], 'chosen, as a player asked, whatever the screen');
  setInterfaceSize('auto');
});

test('a size is offered where it leaves the view at least 960 by 540, and the one chosen always', () => {
  const words = (width: number, height: number) => sizesOffered(width, height).map((size) => size.words);
  assert.deepEqual(words(1920, 1080), ['Auto', '1x', '2x']);
  assert.deepEqual(words(2560, 1440), ['Auto', '1x', '2x']);
  assert.deepEqual(words(3840, 2160), ['Auto', '1x', '2x', '3x', '4x']);
  setInterfaceSize('3');
  assert.deepEqual(words(1920, 1080), ['Auto', '1x', '2x', '3x']);
  setInterfaceSize('auto');
});

test('on a phone the size is Auto alone, rounded up so no word or press is laid under its CSS size', () => {
  setInterfaceSize('1');
  sizedForPhone(true);
  try {
    assert.equal(interfaceSize(), 'auto', 'a size kept from before is not used');
    assert.deepEqual(
      sizesOffered(1170, 2532).map((size) => size.words),
      ['Auto'],
    );
    // A 3x iPhone, a 2.4 phone set to a small display, a 2.625 Android: never an interface pixel under a CSS pixel.
    // Every real phone's ratio: the interface's 11 px face never under 11 CSS px.
    for (const ratio of [1, 2, 2.25, 2.4, 2.5, 2.625, 2.75, 3, 3.5])
      assert.ok(
        (11 * interfaceScale(ratio)) / ratio >= 11,
        `ratio ${ratio}: words at ${(11 * interfaceScale(ratio)) / ratio}`,
      );
  } finally {
    sizedForPhone(false);
    setInterfaceSize('auto');
  }
  assert.equal(interfaceScale(2.4), 2, 'a computer keeps the nearest whole size');
});
