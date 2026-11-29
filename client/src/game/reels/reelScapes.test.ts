import assert from 'node:assert/strict';
import { test } from 'node:test';
import listed from '../../../../content/audio/freesound.json' with { type: 'json' };
import story from '../../../../content/story/underDowns.json' with { type: 'json' };
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { SCORED_PICTURES } from '../audio/music/reelScore.ts';
import { reelsOf } from '../../cinema/plates/reel.ts';
import { MADE_BED_RMS, MADE_BEDS, MADE_CALLS } from './madeSounds.ts';
import { REEL_SCAPES, type ScapeVoice, scapeCues } from './reelScapes.ts';
import { SCAPE_BED_SHARE } from './reelSound.ts';

const reel = reelsOf(story, PICTURE_KEYS).expanse;
const pictures = reel?.plates.map((plate) => plate.picture) ?? [];
const picked = new Set(listed.cues.filter((cue) => 'picked' in cue && cue.picked).map((cue) => cue.id));
const dbfs = (level: number) => 20 * Math.log10(level);
const sides = (voice: ScapeVoice) => (voice.kind === 'bed' ? [voice.pan, voice.pan] : voice.pan);

test('every plate of the introduction has its own soundscape, layered and placed left and right', () => {
  assert.equal(pictures.length, 9);
  for (const picture of pictures) {
    const voices = REEL_SCAPES[picture] ?? [];
    assert.ok(voices.filter((voice) => voice.kind === 'bed').length >= 2, `${picture}: beds under it`);
    assert.ok(voices.filter((voice) => voice.kind === 'call').length >= 2, `${picture}: calls over them`);
    const placed = voices.flatMap(sides);
    assert.ok(placed.some((pan) => pan < -0.2) && placed.some((pan) => pan > 0.2), `${picture}: heard left and right`);
  }
  assert.equal(new Set(pictures.map((picture) => JSON.stringify(REEL_SCAPES[picture]))).size, 9, 'none the same');
});

test('every recording a scape names is one the owner picked on the sound sheet, and every made sound is made', () => {
  for (const cue of scapeCues(pictures)) assert.ok(picked.has(cue), `${cue} is picked`);
  const made = new Set<string>([...MADE_BEDS, ...MADE_CALLS]);
  for (const voice of pictures.flatMap((picture) => REEL_SCAPES[picture] ?? []))
    if ('made' in voice.sound) assert.ok(made.has(voice.sound.made), voice.sound.made);
});

test('each plate is heard as the brief has it', () => {
  const sounds = (picture: string) =>
    (REEL_SCAPES[picture] ?? []).map((voice) => ('cue' in voice.sound ? voice.sound.cue : voice.sound.made));
  assert.ok(
    ['room', 'candle', 'paper'].every((sound) => sounds('expanse').includes(sound)),
    'the chart',
  );
  assert.ok(
    ['amb.shore.lap', 'amb.sea.gull', 'amb.sea.block.knock', 'amb.social.bell', 'amb.social.crowd'].every((sound) =>
      sounds('coast').includes(sound),
    ),
    'the harbour',
  );
  assert.ok(
    ['story.fire', 'sea.ship.break', 'amb.breach.bell.far', 'amb.sea.swell'].every((sound) =>
      sounds('burned').includes(sound),
    ),
    'the fire',
  );
  assert.ok(
    ['amb.breach.streets', 'hum', 'amb.breach.crystal'].every((sound) => sounds('changed').includes(sound)),
    'the ruin',
  );
  assert.ok(
    ['quill', 'dividers'].every((sound) => sounds('charts').includes(sound)),
    'the charts',
  );
  assert.ok(
    ['oars', 'amb.sea.hull.creak', 'amb.social.bell'].every((sound) => sounds('tithe').includes(sound)),
    'the Tithe',
  );
  assert.ok(!sounds('tithe').includes('amb.social.crowd'), 'and no voices with the Tithe');
  assert.ok(
    ['quill', 'coins', 'candle'].every((sound) => sounds('ledger').includes(sound)),
    'the ledger',
  );
  assert.ok(
    ['amb.desert.sand', 'farCall', 'amb.ice.crack', 'amb.sea.swell'].every((sound) => sounds('ports').includes(sound)),
    'the ports',
  );
  assert.ok(
    ['amb.shore.surf', 'story.fire', 'amb.social.bell'].every((sound) => sounds('overlook').includes(sound)),
    'Overlook',
  );
  const ruin = REEL_SCAPES.changed ?? [];
  assert.equal(ruin.find((voice) => 'cue' in voice.sound && voice.sound.cue === 'amb.breach.streets')?.shape, 'fades');
  assert.equal(ruin.find((voice) => 'made' in voice.sound && voice.sound.made === 'hum')?.shape, 'grows');
});

test("each plate's beds together stand some 30 to 36 dB under full scale, a quiet room and a burning port alike under Kerra", () => {
  for (const picture of pictures) {
    const power = (REEL_SCAPES[picture] ?? [])
      .filter((voice) => voice.kind === 'bed')
      .reduce((sum, voice) => sum + (MADE_BED_RMS * SCAPE_BED_SHARE * voice.gain) ** 2, 0);
    const level = dbfs(Math.sqrt(power));
    assert.ok(level > -36.5 && level < -30, `${picture} at ${level.toFixed(1)} dBFS`);
  }
});

test('every picture a reel may name has its soundscape and its section of the score', () => {
  for (const picture of PICTURE_KEYS) {
    assert.ok((REEL_SCAPES[picture] ?? []).length > 0, `${picture}: its scape`);
    assert.ok(SCORED_PICTURES.has(picture), `${picture}: its section`);
  }
});
