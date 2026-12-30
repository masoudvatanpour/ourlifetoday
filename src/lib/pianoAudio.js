import { detectPitch, frequency, midiNote, noteTracker } from './piano';

export function createPianoAudio() {
  let context;
  let cleanup = () => {};
  let generation = 0;

  // Invalidate pending permission prompts as well as active inputs.
  function stop() {
    generation++;
    cleanup();
    cleanup = () => {};
    if (context && context.state !== 'closed') context.close().catch(() => {});
    context = null;
  }

  function audio() {
    if (!context || context.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw Error('Audio is unavailable in this browser.');
      context = new Audio();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(key, seconds = 0.7) {
    const ctx = audio();
    const t = ctx.currentTime;
    for (const [harmonic, volume] of [[1, .19], [2, .055], [3, .026], [4, .009]]) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.frequency.value = frequency(key) * harmonic;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(.0001, t + seconds / Math.sqrt(harmonic));
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(t);
      oscillator.stop(t + seconds + .02);
    }
  }

  function preview(notes, bpm, onStep, onEnd, beats = []) {
    stop();
    const interval = 60000 / bpm;
    let index = 0, timer;
    const next = () => {
      if (index === notes.length) { onEnd(); return; }
      const duration = interval * (beats[index] ?? 1);
      tone(notes[index], duration / 1000);
      onStep(index++);
      timer = setTimeout(next, duration);
    };
    cleanup = () => clearTimeout(timer);
    next();
  }

  async function listen(source, onNote, onStatus, onEnd) {
    stop();
    const id = generation;
    try {
      if (source === 'midi') {
        if (!navigator.requestMIDIAccess) throw Error('Web MIDI is unavailable here. Use the microphone or desktop Chrome.');
        const midi = await navigator.requestMIDIAccess({ sysex: false });
        if (generation !== id) return;
        const receive = event => {
          const note = midiNote(event.data);
          if (note !== null && id === generation) onNote(note);
        };
        const attached = new Set();
        function connect() {
          const inputs = Array.from(midi.inputs.values()).filter(input => input.state === 'connected');
          for (const input of inputs) {
            if (attached.has(input)) continue;
            input.addEventListener('midimessage', receive);
            attached.add(input);
          }
          onStatus(inputs.length ? 'MIDI connected' : 'Waiting for a MIDI keyboard…');
        }
        midi.addEventListener('statechange', connect);
        cleanup = () => {
          midi.removeEventListener('statechange', connect);
          for (const input of attached) input.removeEventListener('midimessage', receive);
        };
        connect();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) throw Error('No microphone available. Use the keys below.');
      const ctx = audio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1,
      } });
      const release = () => stream.getTracks().forEach(track => track.stop());
      if (generation !== id) { release(); return; }
      cleanup = release;
      const input = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      // About 21–23 ms at common device sample rates.
      analyser.fftSize = ctx.sampleRate > 48000 ? 2048 : 1024;
      input.connect(analyser);
      const frame = new Float32Array(analyser.fftSize);
      const trackNote = noteTracker();
      const timer = setInterval(() => {
        analyser.getFloatTimeDomainData(frame);
        const note = trackNote(detectPitch(frame, ctx.sampleRate));
        if (note !== null) onNote(note);
      }, 10);
      cleanup = () => { clearInterval(timer); input.disconnect(); release(); };
      stream.getAudioTracks()[0].onended = () => {
        if (id === generation) onEnd('Microphone disconnected.');
      };
      onStatus('Listening');
    } catch (error) {
      if (id === generation) onEnd(error.name === 'NotAllowedError'
        ? 'Access was denied. Check site permissions or use the on-screen keys.'
        : error.message || 'Couldn’t connect. Use the on-screen keys.');
    }
  }
  return { stop, tone, preview, listen };
}
