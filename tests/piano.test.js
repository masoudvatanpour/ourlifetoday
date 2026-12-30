import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch, frequency, label, lessons, midiNote, noteTracker, play, start, summary } from '../src/lib/piano.js';
import { returnRoute } from '../src/lib/returnRoute.js';

test('single piano tones and harmonics at mobile and desktop sample rates', () => {
  assert.equal(detectPitch(new Float32Array(4096), 48000), null);
  for (const rate of [44100,48000]) {
    for (let note=36; note<=93; note++) {
      const period=2*Math.PI*frequency(note)/rate;
      const frame=Float32Array.from({length:4096},(_,i)=>
        0.4*Math.sin(i*period)+0.21*Math.sin(i*period*2)+0.14*Math.sin(i*period*3));
      assert.equal(Math.round(detectPitch(frame,rate)),note);
    }
  }
});

test('ignore short noise, sustained notes and MIDI releases', () => {
  const track=noteTracker();
  const stream=[77,null,60,60,60.1,60,60,null,60,60,60,62,62,62,null,null,null,null,62,62,62];
  assert.deepEqual(stream.map(track).filter(k=>k!==null),[60,62,62]);
  assert.equal(midiNote([0x93,61,110]),61);
  assert.equal(midiNote([0x80,61,1]),null);
  assert.equal(midiNote([0x90,61,0]),null);
  assert.equal(midiNote([0xb0,64,127]),null);
  assert.equal(label(61),'C♯4');
});

test('mistakes never skip the target and completed exercises stop scoring', () => {
  const notes=lessons[0].notes;
  const miss=play(start,notes,61,0);
  assert.equal(miss.index,0);
  const complete=initial=>notes.reduce((prev,note,i)=>play(prev,notes,note,i*750),initial);
  const result=complete(miss);
  assert.equal(result.index,notes.length);
  assert.equal(play(result,notes,61,10000),result);
  assert.match(summary(result),/1 retry.*C4/);
  assert.match(summary(complete(start)),/80 bpm.*steady/);
  assert.equal(returnRoute('/studio/piano'),'/studio/piano');
  assert.equal(returnRoute('/studio/piano/..'),'/apps/');
});

test('long pieces use playable keys and tempo accounts for written rhythm', () => {
  for (const group of ['Kids', 'Intermediate & advanced']) {
    const songs = lessons.filter(l => l.group === group);
    assert.ok(songs.length >= 6);
    for (const { notes, beats, name } of songs) {
      assert.ok(notes.length >= 26 && notes.length === beats.length, name);
      assert.ok(notes.every(n => Number.isInteger(n) && n >= 60 && n <= 72), name);
      let t = 0, state = start;
      for (const [i, key] of notes.entries()) {
        state = play(state, notes, key, t);
        t += beats[i] * 500;
      }
      assert.match(summary(state, beats), /120 bpm.*steady/);
    }
  }
});

test('short piano attacks, fast changes, repeated keys and a sustained ending', () => {
  for (const rate of [44100,48000,96000]) {
    const track = noteTracker(), heard = [], samples = [];
    for (const [key, ms] of [[60,70],[64,70],[67,70],[null,40],[67,70],[72,400]]) {
      for (let i=0; i<rate*ms/1000; i++) {
        const phase = i*2*Math.PI*frequency(key)/rate;
        samples.push(key ? .15*Math.sin(phase)+.05*Math.sin(2*phase) : 0);
      }
    }
    const size = rate > 48000 ? 2048 : 1024;
    for (let end=rate/25; end<=samples.length; end+=rate/100) {
      const frame = new Float32Array(samples.slice(end-size,end));
      const note = track(detectPitch(frame, rate));
      if (note !== null) heard.push(note);
    }
    assert.deepEqual(heard, [60,64,67,67,72]);
  }
});
