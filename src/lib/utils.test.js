// Run with: node --test src/lib/utils.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatScore } from './utils.js';

const cases = [
  ['8 6 -6 10', 'W', '3–1'],
  ['8 6 -6 10', 'L', '1–3'],
  ['-6 8 -7 9 5', 'W', '3–2'],
  ['9 9 -11 8', 'L', '1–3'],
  ['-6 8 9 10', 'W', '3–1'],
  ['8 -6 -7 9 5', 'W', '3–2'],
  ['7 4 7', 'W', '3–0'],
  ['3-1', 'L', '1–3'],
  ['3–1', 'W', '3–1'],
];

for (const [raw, result, expected] of cases) {
  test(`formatScore(${raw}, ${result})`, () => {
    assert.equal(formatScore(raw, result), expected);
  });
}
