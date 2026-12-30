import { pieces } from './pianoPieces.js';

export const lessons = [
  { name: 'Five-finger warm-up', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60] },
  { name: 'C major scale', notes: [60, 62, 64, 65, 67, 69, 71, 72] },
  { name: 'Broken chords', notes: [60, 64, 67, 72, 69, 65, 62, 60] },
  { name: 'Evening bells', notes: [64, 67, 69, 67, 62, 65, 64, 60] },
  { name: 'Black key steps', notes: [61, 63, 66, 68, 70, 68, 66, 63, 61] },
  ...pieces,
];
const letters = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const label = note => letters[note % 12] + (Math.floor(note / 12) - 1);
export const frequency = note => 440 * 2 ** ((note - 69) / 12);

export const start = { index: 0, mistakes: 0, last: null, correct: null, retry: null, times: [] };
export function play(state, notes, note, time) {
  if (state.index === notes.length) return state;
  const correct = notes[state.index] === note;
  return {
    index: state.index + Number(correct),
    mistakes: state.mistakes + Number(!correct),
    last: note, correct,
    retry: correct ? state.retry : state.retry ?? notes[state.index],
    times: correct ? [...state.times, time] : state.times,
  };
}

// Use the median beat interval to reduce sensitivity to a single long pause.
export function summary(state, beats = []) {
  if (state.mistakes) {
    return state.mistakes + (state.mistakes === 1 ? ' retry' : ' retries') +
      ' · Practice ' + label(state.retry) + ' again slowly.';
  }
  const gaps = state.times.slice(1).map((t,i) => (t-state.times[i]) / (beats[i] ?? 1)).sort((a,b) => a-b);
  const mid = Math.floor(gaps.length / 2);
  const beat = gaps.length % 2 ? gaps[mid] : (gaps[mid-1]+gaps[mid])/2;
  const bpm = Math.round(60000 / beat);
  const success = 'Every note right on the first try.';
  if (!(bpm >= 20 && bpm <= 240)) return success;
  const steady = gaps.every(t => Math.abs(t-beat) <= 0.22*beat);
  return success + ' About ' + bpm + ' bpm. ' +
    (steady ? 'Nice steady beat.' : 'Try following the rhythm at a slower tempo.');
}

// A YIN-style normalized difference estimate. This deliberately returns no
// pitch for silence and ambiguous frames instead of forcing a guess.
export function detectPitch(frame, rate) {
  const step = Math.max(1, Math.round(rate / 12000));
  const fs = rate / step;
  const x = new Float32Array(Math.floor(frame.length / step));
  let energy = 0;
  for (let i = 0; i < x.length; i++) {
    let sum = 0;
    for (let j = 0; j < step; j++) sum += frame[i * step + j];
    x[i] = sum / step;
    energy += x[i] ** 2;
  }
  if (Math.sqrt(energy / x.length) < 0.002) return null;
  const max = Math.min(Math.floor(fs / 55), Math.floor(x.length / 2) - 1);
  const n = x.length - max - 1;
  const d = new Float32Array(max + 2);
  let total = 0;
  for (let t = 1; t <= max + 1; t++) {
    let diff = 0;
    for (let i = 0; i < n; i++) diff += (x[i] - x[i + t]) ** 2;
    total += diff;
    d[t] = total > 0 ? diff * t / total : 1;
  }
  for (let t = Math.floor(fs / 2000); t <= max; t++) {
    const a = d[t - 1], b = d[t], c = d[t + 1];
    if (b > 0.19 || b > a || b >= c) continue;
    const shift = (a - c) / (2 * (a + c - 2 * b));
    return 69 + 12 * Math.log2(fs / (t + shift) / 440);
  }
  return null;
}

// Require two matching frames and suppress sustained notes until
// the key changes or there's a gap. No audio leaves the browser.
export function noteTracker() {
  let candidate = null, hits = 0, quiet = 0, active = null;
  return pitch => {
    if (pitch == null) {
      hits = 0;
      if (++quiet >= 2) active = null;
      return null;
    }
    quiet = 0;
    const key = Math.round(pitch);
    if (key !== candidate) { candidate = key; hits = 0; }
    if (++hits !== 2 || active === key) return null;
    active = key;
    return key;
  };
}

export function midiNote(data) {
  return (data[0] & 0xf0) === 0x90 && data[2] > 0 ? data[1] : null;
}
