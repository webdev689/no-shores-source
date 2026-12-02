import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEGEND_PLAYED, legendShown, MapLegend } from './mapLegend.ts';

test("a phone's map legend starts hidden until the player shows it; the PC's starts shown", () => {
  assert.equal(legendShown(), true, "the PC's shows");
  LEGEND_PLAYED.byPhone = true;
  try {
    assert.equal(legendShown(), false, "a phone's starts hidden");
    new MapLegend().toggle();
    assert.equal(legendShown(), true, 'shown once the player shows it');
    LEGEND_PLAYED.byPhone = false;
    new MapLegend().toggle();
    assert.equal(legendShown(), false, 'and a choice made holds on either');
  } finally {
    LEGEND_PLAYED.byPhone = false;
  }
});
