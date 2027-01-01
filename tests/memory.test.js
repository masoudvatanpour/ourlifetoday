import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../public/games/memory.js', import.meta.url), 'utf8');

function element() {
  return {
    dataset: {},
    append(child) { this.child = child; },
    replaceChildren(...children) { this.children = children; },
    setAttribute(name, value) { this[name] = value; },
    addEventListener(name, action) { this[name] = action; },
    style: { setProperty(name, value) { this[name] = value; } },
    focus() {},
    matches() { return false; },
  };
}

function setup(mode) {
  let now = 0, tick, pending;
  const sizes = ['4', '5', '6'].map(size => ({ ...element(), dataset: { size } }));
  const elements = {};
  const get = id => elements[id] ??= element();
  runInNewContext(script, {
    window: { celebrate() { get("result").celebrated = true; } },
    URLSearchParams, location: { search: '?mode=' + mode }, Math: Object.assign(Object.create(Math), { random: () => 0.9999 }),
    document: {
      activeElement: element(), getElementById: get, createElement: element,
      querySelector: get, querySelectorAll: () => sizes,
    },
    Date: { now: () => now },
    setInterval(fn) { tick = fn; },
    clearInterval() { tick = undefined; },
    setTimeout(fn) { pending = fn; },
    clearTimeout() { pending = undefined; },
  });
  return { sizes, get, advance(ms) { now += ms; tick?.(); }, hasReveal: () => !!pending };
}

test('Memory Match resets the clock and cancels pending flips on resize', () => {
  const { sizes, get, advance, hasReveal } = setup('timed');
  advance(290000);
  get('board').children[0].click();
  get('board').children[1].click();
  assert.ok(hasReveal());
  sizes[2].click();
  assert.equal(hasReveal(), false);
  assert.equal(get('clock').textContent, '5:00');
  advance(300000);
  assert.match(get('result-summary').textContent, /0 of 18 pairs/);
});

test('Memory Match deals complete pairs, skips the free center and replays the selected size', () => {
  const { sizes, get } = setup('free');
  for (const button of sizes) {
    button.click();
    const size = Number(button.dataset.size);
    const count = Math.floor(size ** 2 / 2);
    const board = get('board');
    assert.equal(board.children.length, size ** 2);
    if (size === 5) assert.equal(board.children[12].textContent, 'Free');
    const cards = board.children.filter(tile => tile.click);
    assert.equal(cards.length, count * 2);
    const faces = new Set();
    // With the shuffle fixed to identity the second half mirrors the first.
    for (let i = 0; i < count; i++) {
      cards[i].click();
      faces.add(cards[i].child.textContent);
      cards[i + count].click();
      assert.equal(get('pairs').textContent, (i + 1) + ' / ' + count);
    }
    assert.equal(faces.size, count);
    assert.equal(get('result').hidden, false);
    assert.equal(get("result").celebrated, true);
    get('again').click();
    assert.equal(get('pairs').textContent, '0 / ' + count);
    assert.equal(get('moves').textContent, 0);
  }
});

test('timer selection lives in the game and cancels the previous clock', () => {
  const { get, advance } = setup('free');
  get('timed').onclick();
  assert.equal(get('clock').textContent, '5:00');
  assert.equal(get('clock-field').hidden, false);
  get('play').onclick();
  advance(301000);
  assert.equal(get('clock-field').hidden, true);
  assert.equal(get('game').hidden, false);
});
