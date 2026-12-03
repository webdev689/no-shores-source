import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LEVEL_MOST, levelAt, rankAt, xpFor, xpToNext } from './skills.ts';

/** Each XP with the level, rank and XP to the next the rules give it (gear's skills_tests.rs writes them). */
interface Measured {
  readonly xp: number;
  readonly level: number;
  readonly rank: string;
  readonly toNext: number;
}

const measured = async (): Promise<readonly Measured[]> =>
  JSON.parse(
    await readFile(new URL('../../../target/protocol/skill_levels.json', import.meta.url), 'utf8').catch(() => {
      throw new Error('skill_levels.json is not written: run `cargo test -p room --lib written_for_the_page`');
    }),
  ) as readonly Measured[];

test('a life skill’s level, rank and XP to the next are the rules’ own', async () => {
  const rules = await measured();
  assert.ok(rules.length > 10, 'the rules wrote their levels');
  for (const { xp, level, rank, toNext } of rules) {
    assert.deepEqual([levelAt(xp), rankAt(levelAt(xp)), xpToNext(xp)], [level, rank, toNext], `at ${xp} XP`);
  }
});

test('each level begins at its own XP, and past the highest nothing is left to earn', () => {
  for (let level = 1; level <= LEVEL_MOST; level += 1) {
    assert.deepEqual([levelAt(xpFor(level)), levelAt(xpFor(level) - 1)], [level, level - 1], `level ${level}`);
  }
  assert.deepEqual([levelAt(250_000), xpToNext(250_000), rankAt(levelAt(250_000))], [LEVEL_MOST, 0, 'Master']);
});
