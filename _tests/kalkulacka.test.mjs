import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, calculatePoints } from '../assets/js/kalkulacka.js';

test('time parsing accepts minutes and hours, decimal comma or dot', () => {
  for (const [input, expected] of [
    ['20:00', 1200], ['22:30,0', 1350], ['0:09.125', 9.125],
    [' 1:02:03,4 ', 3723.4], ['62:03.4', 3723.4],
  ]) assert.equal(parseTime(input), expected);
});

test('rejects invalid time input', () => {
  for (const input of ['', 'abc', '1:60', '-2:00', '1:60:00', '1:1', '1:00.1234']) {
    assert.ok(Number.isNaN(parseTime(input)), input);
  }
});

test('winner receives the maximum for every coefficient', () => {
  for (const vk of [1, 0.95, 0.91, 0.87, 0.83, 0.78, 0.74, 0.69]) {
    assert.ok(Math.abs(calculatePoints(1200, 1200, vk) - 100 * vk) < 1e-10);
  }
});

test('sample race times and coefficients', () => {
  for (const [racer, vk, expected] of [
    [1350, 1, 87.5], [1260, 0.91, 86.45], [1320, 0.78, 70.2],
    [1800, 0.69, 34.5], [2400, 1, 0], [3000, 1, -50],
  ]) assert.ok(Math.abs(calculatePoints(1200, racer, vk) - expected) < 1e-10);
});

test('rejects invalid calculator values', () => {
  for (const values of [[0, 10, 1], [100, 99, 1], [100, 120, 0.9],
    [100, NaN, 1], [Infinity, Infinity, 1]]) {
    assert.ok(Number.isNaN(calculatePoints(...values)));
  }
});
