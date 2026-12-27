import test from 'node:test';
import assert from 'node:assert/strict';
import { nameContains, searchVariants } from './names.js';
import { isExactNameMatch } from './utils.js';

test('umlauts match with, without and written out', () => {
  for (const typed of ['Köchler', 'Kochler', 'Koechler', 'KÖCHLER']) {
    assert.ok(nameContains('Köchler, Anna', typed), typed);
    assert.ok(isExactNameMatch(`${typed} Anna`, 'Köchler, Anna'), `exact: ${typed}`);
    assert.ok(isExactNameMatch(`Anna ${typed}`, 'Köchler, Anna'), `exact, reversed: ${typed}`);
  }
});

test('names registered with "oe" are found by both spellings', () => {
  assert.ok(nameContains('Koechler, Tim', 'Köchler'));
  assert.ok(nameContains('Goethe, Jonas', 'Goethe'));
});

test('other accents and special letters', () => {
  assert.ok(nameContains('Radovčić, Luka', 'Radovcic'));
  assert.ok(nameContains('Weiß, Eva', 'Weiss'));
  assert.ok(nameContains('Døving, Per', 'Doving'));
});

test('different names stay different', () => {
  assert.ok(!nameContains('Kocher, Anna', 'Köchler'));
  assert.ok(!isExactNameMatch('Kochler', 'Köchler, Anna'));
  assert.ok(!isExactNameMatch('Kochler Annabell', 'Köchler, Anna'));
});

test('upstream variants', () => {
  assert.deepEqual(searchVariants('Koechler'), ['Koechler', 'kochler']);
  assert.deepEqual(searchVariants('Köchler'), ['Köchler', 'koechler']);
  assert.deepEqual(searchVariants('Bauer'), ['Bauer']);
});
