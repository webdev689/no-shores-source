import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vitalsDepth } from '../combat/hudLayout.ts';
import { weaponRowId } from '../combat/weapons.ts';
import { CARD_GLASS, CARD_LINE } from './noticeCard.ts';
import { hitAt } from '../ui/hit.ts';
import { Hud } from './hud.ts';
import { PROMPT_ID } from './usePrompt.ts';
import { MELEE, RANGED_SLOT } from '../player/gear.ts';
import { onPhone } from '../player/fingersForTests.ts';
import { arcOf, clearOfStick } from '../player/phoneLayout.ts';
import { phoneLessonShot, phoneOver } from './phoneShots.ts';
import { PHONE } from '../player/phone.ts';
import { footControls, laid } from './phoneRig.test.ts';

const meets = (one: { x: number; y: number; width: number; height: number }, other: typeof one) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height;

test("held sideways the place's name and the column at the left stand under the vitals' buffs, off the stick", () =>
  onPhone(() => {
    const [width, height] = [844, 390];
    for (const left of [false, true]) {
      const ui = laid((drawn) => phoneOver(drawn, { fight: true, dead: false, use: false, left }), width, height);
      for (const id of ['hud:place', 'hud:rail', 'hud:rail-place']) {
        const box = ui.boxOf(id);
        if (!box) continue;
        const where = `${left ? 'left-handed' : 'right-handed'} ${id} at ${box.x}, ${box.y}`;
        assert.ok(box.x >= width / 2 || box.y >= vitalsDepth(false), `${where}: under the buffs' row`);
        assert.ok(clearOfStick(box, width, height), `${where}: off the stick`);
      }
    }
  }));

test("the top's buttons stand clear of the compass and the vitals, sideways on a small phone and at any interface size", () =>
  onPhone(() => {
    for (const [width, height, ratio] of [
      [640, 390, 1],
      [667, 375, 1],
      [844, 390, 1],
      [390, 844, 1],
      [1170, 2532, 3],
      [2532, 1170, 3],
    ] as const) {
      Object.assign(PHONE, { width: width / ratio, height: height / ratio, upright: height >= width });
      const { ui } = footControls(width, height, ratio);
      const tops = ['menu', 'map', 'chat', 'horse', 'leave'].map((id) => ui.boxOf(`phone:${id}`));
      assert.equal(tops.filter(Boolean).length, 5, 'all five stand');
      for (const piece of ['fight-compass', 'fight-vitals']) {
        const box = ui.boxOf(piece);
        assert.ok(box, `${width}x${height}: ${piece} stands`);
        for (const top of tops)
          assert.ok(!top || !meets(top, box), `${width}x${height} at ${ratio}: a top button on the ${piece}`);
      }
    }
  }));

test('the weapon cards show each whole name on two lines at most, one width, a gap clear of the drink and the stick', () =>
  onPhone(() => {
    for (const large of [false, true])
      for (const [width, height] of [
        [390, 844],
        [360, 640],
        [844, 390],
        [640, 360],
      ] as const) {
        const ui = laid((drawn) => phoneOver(drawn, { fight: false, dead: false, use: false, large }), width, height);
        const where = `${width}x${height}${large ? ' Large' : ''}`;
        const cards = [weaponRowId(MELEE), weaponRowId(RANGED_SLOT)].map((id) =>
          ui.laid.find((each) => each.node.id === id),
        );
        const [melee, ranged] = cards;
        assert.ok(melee && ranged, `${where}: both cards stand`);
        assert.equal(melee.box.width, ranged.box.width, `${where}: one width`);
        assert.equal(melee.box.x, ranged.box.x, `${where}: one edge`);
        for (const card of cards) {
          if (!card) continue;
          const words = ui.laid.filter((each) => {
            for (let up = each.parent; up; up = up.parent) if (up === card) return !!each.node.text;
            return false;
          });
          const name = words.find((each) => each.lines.length > 0 && /[a-z]/i.test(each.lines.flat()[0]?.words ?? ''));
          assert.ok(name, `${where}: a name`);
          const said = name.lines.map((line) => line.map((span) => span.words).join('')).join(' ');
          assert.ok(!said.includes('…') && !said.includes('...'), `${where}: "${said}" whole`);
          assert.ok(name.lines.length <= 2, `${where}: "${said}" on ${name.lines.length} lines`);
          assert.ok(card.box.height >= 44, `${where}: a finger's height`);
          assert.ok(clearOfStick(card.box, width, height), `${where}: off the stick`);
          const drink = ui.boxOf('phone:heal');
          assert.ok(drink, 'the drink stands');
          const gap = Math.max(
            drink.x - card.box.x - card.box.width,
            card.box.x - drink.x - drink.width,
            drink.y - card.box.y - card.box.height,
            card.box.y - drink.y - drink.height,
          );
          assert.ok(gap >= 8 - 1, `${where}: ${gap} px from the drink`);
        }
      }
  }));

test('a toast, a gain and a find stand on one card: glass and a brass hairline, a mark at the left, a 12 px margin', () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const where = `${width}x${height}`;
      const calm = laid((drawn) => phoneOver(drawn, { fight: false, dead: false, use: false }), width, height);
      const cards = calm.laid.filter(
        (each) => each.node.fill === CARD_GLASS && each.node.outline?.colour === CARD_LINE,
      );
      const ids = cards.map((each) => each.node.id ?? '');
      assert.ok(
        ids.some((id) => id.startsWith('hud:toast')),
        `${where}: the toast on the card (${ids})`,
      );
      assert.ok(
        ids.some((id) => id === 'hud:obtained'),
        `${where}: the find on the card`,
      );
      if (height > width)
        assert.ok(
          ids.some((id) => id.startsWith('notice:')),
          `${where}: the gain on the card`,
        );
      for (const card of cards) {
        assert.ok(card.box.x >= 12, `${where}: ${card.node.id} keeps the 12 px edge (${card.box.x})`);
        assert.ok(card.box.x + card.box.width <= width - 12, `${where}: ${card.node.id} keeps the right edge`);
        assert.ok(clearOfStick(card.box, width, height), `${where}: ${card.node.id} off the stick`);
        const mark = card.node.children?.[0];
        assert.ok(mark && typeof mark === 'object', `${where}: ${card.node.id} wears a mark at its left`);
      }
    }
  }));

test("the Acquired feed's cards let a tap through to swing, in the right half upright, off the stick's zone", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [360, 640],
      [844, 390],
      [640, 360],
    ] as const) {
      const where = `${width}x${height}`;
      const ui = laid((drawn) => phoneOver(drawn, { fight: true, dead: false, use: false }), width, height);
      const cards = ui.laid.filter((each) => each.node.id?.startsWith('hud:feed:'));
      assert.ok(cards.length > 0, `${where}: the feed stands`);
      for (const card of cards) {
        const { x, y } = { x: card.box.x + card.box.width / 2, y: card.box.y + card.box.height / 2 };
        // The shot's own ground (its root's fill) stands for the world under it.
        const hit = hitAt(ui.laid, x, y);
        assert.ok(!hit || hit === ui.laid[0], `${where}: a tap on ${card.node.id} is the world's`);
        assert.ok(clearOfStick(card.box, width, height), `${where}: ${card.node.id} off the stick`);
        if (height > width) assert.ok(card.box.x >= width / 2, `${where}: in the right half`);
        const tops = ['phone:menu', 'phone:map', 'phone:chat', 'phone:horse']
          .map((id) => ui.boxOf(id))
          .filter((box) => !!box);
        for (const top of tops) assert.ok(card.box.y >= top.y + top.height, `${where}: under the top's buttons`);
      }
    }
  }));

test("a foe's plate gives way to the weapon cards and the vitals; the place's name to a fight's target", () =>
  onPhone(() => {
    for (const left of [false, true])
      for (const [width, height] of [
        [390, 844],
        [844, 390],
      ] as const) {
        const where = `${width}x${height}${left ? ' left-handed' : ''}`;
        const ui = laid(
          (drawn) => phoneOver(drawn, { fight: true, dead: false, use: false, beside: true, left }),
          width,
          height,
        );
        const corners = ['fight-arms', 'fight-vitals'].map((id) => ui.boxOf(id)).filter((box) => !!box);
        const plates = ui.laid.filter((each) => each.node.id?.startsWith('foe-plate-') && each.node.opacity !== 0);
        for (const plate of plates)
          for (const corner of corners)
            assert.ok(!meets(plate.box, corner), `${where}: ${plate.node.id} shows over a corner`);
        assert.ok(ui.boxOf('fight-target'), `${where}: the target's plate stands`);
        assert.equal(ui.boxOf('hud:place'), null, `${where}: no place's name`);
        assert.equal(ui.boxOf('hud:rail-place'), null, `${where}: none in the column`);
      }
  }));

test("the place's name stands on its backing, its kind's parts each a line, never broken at their dot", () =>
  onPhone(() => {
    const ui = laid((drawn) => phoneOver(drawn, { fight: false, dead: false, use: false }), 390, 844);
    const place = ui.laid.find((each) => each.node.id === 'hud:place');
    assert.ok(place?.node.picture, 'a backing');
    const lines = ui.laid
      .filter((each) => {
        for (let up = each.parent; up; up = up.parent) if (up === place) return !!each.node.text;
        return false;
      })
      .flatMap((each) =>
        each.lines.map((line) =>
          line
            .map((span) => span.words)
            .join('')
            .trim(),
        ),
      );
    assert.ok(!lines.some((line) => line.endsWith('·') || line.startsWith('·')), `no line ends at the dot: ${lines}`);
    assert.ok(lines.includes('SALTMERE'), `the place's town on its own line: ${lines}`);
  }));

test("in the Court the Boss's name stands whole, and no notice or toast stands on the column or the raid's call", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const where = `${width}x${height}`;
      const ui = laid(
        (drawn) => phoneOver(drawn, { fight: true, dead: false, use: false, court: true }),
        width,
        height,
      );
      const boss = ui.laid.find((each) => each.node.id === 'fight-boss');
      assert.ok(boss, `${where}: the boss bar stands`);
      const said = ui.laid
        .filter((each) => {
          for (let up = each.parent; up; up = up.parent) if (up === boss) return !!each.node.text;
          return false;
        })
        .map((each) => each.lines.map((line) => line.map((span) => span.words).join('')).join(' '));
      assert.ok(!said.some((words) => words.includes('…') || words.includes('...')), `${where}: ${said} whole`);
      const column = ['fight-compass', 'fight-banner', 'fight-boss', 'fight-target', 'fight-call']
        .map((id) => ui.boxOf(id))
        .filter((box) => !!box);
      const notices = ui.laid.filter((each) => /^(hud:toast:|notice:|hud:rail-)/.test(each.node.id ?? ''));
      for (const notice of notices)
        for (const piece of column) assert.ok(!meets(notice.box, piece), `${where}: ${notice.node.id} on the column`);
    }
  }));

test("a story lesson's prompt over the world stands on the soft backing, inside the HUD's 12 px edge", () =>
  onPhone(() => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const ui = laid((drawn) => phoneLessonShot(drawn, null, 'Swipe to dodge'), width, height, 12);
      const backing = ui.laid.find((each) => each.node.picture?.key === 'scrim both');
      assert.ok(backing, `${width}x${height}: the prompt's backing`);
      assert.ok(backing.box.x >= 12 && backing.box.x + backing.box.width <= width - 12, `${width}x${height}: inside`);
    }
  }));

test("a gate's and the deck's offers are plates where the use prompt stands, off the stick and the arc, over the prompt", () =>
  onPhone(() => {
    for (const left of [false, true])
      for (const [width, height] of [
        [390, 844],
        [360, 640],
        [844, 390],
        [667, 375],
      ] as const) {
        PHONE.left = left;
        for (const [id, offer] of [
          ['hud:passage', (hud: Hud) => hud.passageOffer('Return to Saltmere Docks')],
          ['hud:wheel', (hud: Hud) => hud.wheelOffer('Take the helm')],
        ] as const)
          for (const using of [false, true]) {
            const hud = new Hud();
            hud.veil(null);
            offer(hud);
            hud.usePrompt.show(using ? 'Speak with the Quartermaster' : null);
            const ui = laid((drawn) => hud.node(drawn), width, height);
            const where = `${width}x${height}${left ? ' left-handed' : ''} ${id}${using ? ' with a use' : ''}`;
            const box = ui.boxOf(id);
            assert.ok(box, `${where}: stands`);
            assert.ok(box.height >= 44, `${where}: a finger's height`);
            assert.ok(clearOfStick(box, width, height), `${where}: off the stick`);
            const arc = arcOf(width, height).box;
            assert.ok(!meets(box, arc), `${where}: off the arc`);
            const prompt = ui.boxOf(PROMPT_ID);
            if (using) assert.ok(prompt && !meets(box, prompt), `${where}: clear of the use prompt`);
          }
      }
  }));

test("sideways the compass's letters stand a gap clear of the top's buttons, on every small phone, insets or none", () =>
  onPhone(() => {
    for (const [width, height] of [
      [640, 360],
      [780, 360],
      [844, 390],
      [667, 375],
    ] as const)
      for (const side of [0, 47]) {
        PHONE.safe = { top: 0, right: side, bottom: side ? 21 : 0, left: side };
        const ui = laid((drawn) => phoneOver(drawn, { fight: false, dead: false, use: false }), width, height);
        const compass = ui.laid.find((each) => each.node.id === 'fight-compass');
        // On a view under 700 with an iPhone's insets there is no room for it: it gives way to the top's buttons.
        if (!compass && width < 700 && side === 47) continue;
        assert.ok(compass, `${width}x${height} side ${side}: the compass stands`);
        const letters = ui.laid.filter((each) => {
          for (let up = each.parent; up; up = up.parent) if (up === compass) return !!each.node.text;
          return false;
        });
        const tops = ['phone:menu', 'phone:map', 'phone:chat', 'phone:horse', 'phone:leave']
          .map((id) => ui.boxOf(id))
          .filter((box) => !!box);
        for (const letter of letters)
          for (const top of tops) {
            const grown = { x: top.x - 7, y: top.y - 7, width: top.width + 14, height: top.height + 14 };
            assert.ok(!meets(letter.box, grown), `${width}x${height} side ${side}: a letter at ${letter.box.x}`);
          }
      }
  }));
