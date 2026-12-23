// One recognizer per page. Never start a browser's default (potentially remote) service.
export function installWorkoutVoice(win, doc) {
  const Speech = win.SpeechRecognition || win.webkitSpeechRecognition;
  let active;
  const reset = () => active?.finish('Stopped.', true);
  win.addEventListener('workout-change', reset);
  win.addEventListener('pagehide', reset);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset(); });
  doc.addEventListener('click', event => {
    const button = event.target.closest('[data-log-mic]');
    if (!button) return;
    if (active) {
      if (active.button === button) active.stop();
      return;
    }
    const card = button.closest('.log-card');
    const box = card.querySelector('textarea');
    const send = card.querySelector('[data-log-submit], [data-log-answer]');
    const status = card.querySelector('[role=status]');
    const hint = 'Type or tap the microphone on your keyboard. Your keyboard controls dictation.';
    function fallback(message) {
      status.textContent = message + ' ' + hint;
      box.focus();
    }
    if (!Speech || !('processLocally' in Speech.prototype)) {
      fallback('Local voice unavailable.');
      return;
    }
    const original = box.value;
    const label = button.textContent;
    let rec, timeout;
    function finish(message, abort = false) {
      if (active !== session) return;
      active = null;
      clearTimeout(timeout);
      button.textContent = label;
      button.disabled = box.readOnly = send.disabled = false;
      status.textContent = message;
      if (abort) {
        try { rec?.abort(); } catch { /* already ended */ }
      }
    }
    function stop() {
      button.disabled = true;
      status.textContent = 'Finishing…';
      timeout = setTimeout(() => finish('Check the last words before sending.', true), 1500);
      try { rec.stop(); } catch { finish('Review before sending.', true); }
    }
    const session = { button, finish, stop };
    active = session;
    try {
      rec = new Speech();
      rec.processLocally = true;
      if (rec.processLocally !== true) throw new Error('Local mode unavailable');
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.continuous = true;
      button.textContent = 'Stop';
      box.readOnly = send.disabled = true;
      status.textContent = 'Starting on-device voice…';
      rec.onstart = () => {
        if (active === session && !button.disabled) status.textContent = 'Listening on device…';
      };
      rec.onresult = event => {
        if (active !== session) return;
        // Interim hypotheses replace each other. Rebuild from the full session.
        const words = Array.from(event.results, r => r[0].transcript.trim()).filter(Boolean).join(' ');
        box.value = words ? [original.trimEnd(), words].filter(Boolean).join(' ') : original;
        box.scrollTop = box.scrollHeight;
      };
      rec.onerror = event => {
        const reason = event.error === 'not-allowed' ? 'Microphone access denied.' :
          event.error === 'no-speech' ? 'No speech detected.' : 'Local voice unavailable.';
        finish(reason + ' ' + hint, true);
      };
      rec.onend = () => finish(box.value === original ? 'No speech detected.' : 'Review before sending.');
      rec.start();
    } catch {
      finish('', true);
      fallback('Local voice unavailable.');
    }
  });
  return reset;
}
