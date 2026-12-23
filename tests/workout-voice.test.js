import test from 'node:test';
import assert from 'node:assert/strict';
import { installWorkoutVoice } from '../src/lib/workoutVoice.js';

function setup(local = true) {
  let rec;
  class Speech {
    constructor() { rec = this; }
    start() { assert.equal(this.processLocally, true); assert.equal(this.interimResults, true); }
    stop() { this.onend(); }
    abort() { this.aborted = true; }
  }
  if (local) Speech.prototype.processLocally = false;
  const box = { value: 'Rx', focus() { this.focused = true; } };
  const status = {}, send = {}, events = {};
  const card = { querySelector: s => s === 'textarea' ? box : s === '[role=status]' ? status : send };
  const button = { closest: () => card, textContent: 'Voice' };
  const win = { SpeechRecognition: Speech, addEventListener: (k, fn) => { events[k] = fn; } };
  installWorkoutVoice(win, win);
  const click = () => events.click({ target: { closest: () => button } });
  click();
  return { rec, box, send, events, status, click };
}

test('replace interim words, preserve typed text, stop before sending', () => {
  const { rec, box, send, click } = setup();
  rec.onresult({ results: [[{ transcript: 'four' }]] });
  assert.equal(box.value, 'Rx four');
  rec.onresult({ results: [[{ transcript: 'five rounds' }], [{ transcript: 'and ten reps' }]] });
  assert.equal(send.disabled, true);
  click();
  assert.equal(box.value, 'Rx five rounds and ten reps');
  assert.equal(send.disabled, false);
  assert.equal(box.readOnly, false);
});

test('never start a potentially remote engine', () => {
  const { rec, box } = setup(false);
  assert.equal(rec, undefined);
  assert.ok(box.focused);
});

test('denial and navigation release controls and ignore late results', () => {
  for (const denied of [true, false]) {
    const { rec, events, box, send } = setup();
    if (denied) rec.onerror({ error: 'not-allowed' });
    else events['workout-change']();
    assert.ok(rec.aborted);
    rec.onresult({ results: [[{ transcript: 'late' }]] });
    assert.equal(box.value, 'Rx');
    assert.equal(send.disabled, false);
  }
});
