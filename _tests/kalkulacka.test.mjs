import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, parseLoss, formatTime, calculatePoints, initializeCalculator } from '../assets/js/kalkulacka.js';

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

test('loss parsing accepts online result notation and seconds', () => {
  for (const [input, expected] of [
    ['+2:30.0', 150], ['2:30,0', 150], ['+ 0:05,25', 5.25],
    ['+35,4', 35.4], ['+35.4', 35.4], ['35', 35],
    ['0', 0], ['+0:00,0', 0], ['1:02:03.125', 3723.125],
  ]) assert.equal(parseLoss(input), expected, input);
  for (const input of ['', '+', '-1:00', '-15', '1:60', 'abc', '++3', '3,1234']) {
    assert.ok(Number.isNaN(parseLoss(input)), input);
  }
});

test('derived time retains millisecond precision and carries seconds correctly', () => {
  for (const [seconds, expected] of [
    [0, '0:00,0'], [150, '2:30,0'], [35.4, '0:35,4'],
    [0.125, '0:00,125'], [59.999, '0:59,999'],
    [59.9999, '1:00,0'], [3602.001, '60:02,001'],
    [1350.1 - 1200.2, '2:29,9'],
  ]) assert.equal(formatTime(seconds), expected);
});

// Lightweight form fixture: exercise the calculator's actual event handlers
// without requiring a browser or adding a DOM library dependency.
function calculatorFixture() {
  const field = (value = '') => ({
    value,
    attributes: new Map(),
    setAttribute(name, val) { this.attributes.set(name, val); },
    removeAttribute(name) { this.attributes.delete(name); },
  });
  const elements = {
    winner: field(), racer: field(), gap: field(), coefficient: field('1'),
  };
  const handlers = {};
  const form = {
    elements,
    addEventListener(name, callback) { handlers[name] = callback; },
  };
  const nodes = Object.fromEntries(
    ['result', 'loss', 'error', 'maximum', 'coefficient-help']
      .map(name => ['#points-' + name, { textContent: '' }]),
  );
  initializeCalculator({
    querySelector(selector) { return selector === 'form' ? form : nodes[selector]; },
  });
  return {
    elements,
    edit(name, value) {
      elements[name].value = value;
      // Real input changes fire input, followed by change when committed.
      handlers.input({ target: elements[name] });
      handlers.change({ target: elements[name] });
    },
    text(name) { return nodes['#points-' + name].textContent; },
  };
}

test('race time and gap are interchangeable, with the last input authoritative', () => {
  const f = calculatorFixture();
  f.edit('winner', '20:00');
  f.edit('racer', '22:30.0');
  assert.equal(f.elements.gap.value, '+2:30,0');
  assert.equal(f.text('result'), '87,50');

  f.edit('gap', '+1:00.0');
  assert.equal(f.elements.racer.value, '21:00,0');
  assert.equal(f.elements.gap.value, '+1:00.0');
  assert.equal(f.text('result'), '95,00');

  f.edit('winner', '22:00');
  assert.equal(f.elements.racer.value, '23:00,0');
  assert.equal(f.elements.gap.value, '+1:00.0');

  f.edit('coefficient', '0.91');
  assert.equal(f.elements.racer.value, '23:00,0');
  assert.equal(f.text('result'), '86,86');

  f.edit('racer', '24:00');
  assert.equal(f.elements.gap.value, '+2:00,0');
  f.edit('winner', '23:00');
  assert.equal(f.elements.racer.value, '24:00');
  assert.equal(f.elements.gap.value, '+1:00,0');
});

test('zero loss, loss before winner, and fractional input work', () => {
  const f = calculatorFixture();
  f.edit('gap', '+0:00,0');
  assert.equal(f.text('result'), '—');
  f.edit('winner', '20:00,1');
  assert.equal(f.elements.racer.value, '20:00,1');
  assert.equal(f.text('result'), '100,00');
  f.edit('gap', '+35.125');
  assert.equal(f.elements.racer.value, '20:35,225');
  f.edit('racer', '20:35,225');
  assert.equal(f.elements.gap.value, '+0:35,125');
});

test('invalid or cleared input never leaves stale derived values or points', () => {
  const f = calculatorFixture();
  f.edit('winner', '20:00');
  f.edit('gap', '+2:30');
  f.edit('gap', '-2:30');
  assert.equal(f.elements.racer.value, '');
  assert.equal(f.text('result'), '—');
  assert.equal(f.elements.gap.attributes.get('aria-invalid'), 'true');

  f.edit('gap', '+2:30');
  assert.equal(f.elements.gap.attributes.has('aria-invalid'), false);
  f.edit('winner', '');
  assert.equal(f.elements.racer.value, '');
  assert.equal(f.elements.gap.value, '+2:30');
  assert.equal(f.text('result'), '—');
  f.edit('winner', '20:00');
  assert.equal(f.elements.racer.value, '22:30,0');

  f.edit('racer', '19:00');
  assert.equal(f.elements.gap.value, '');
  assert.equal(f.text('result'), '—');
  assert.equal(f.elements.racer.attributes.get('aria-invalid'), 'true');

  f.edit('racer', '21:00');
  f.edit('racer', '');
  assert.equal(f.elements.gap.value, '');
  assert.equal(f.text('result'), '—');
});
