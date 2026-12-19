// Only play real recordings supplied on this device. No speech synthesizer or uploads.
const byId = id => document.getElementById(id);
const listen = byId('btn-listen');
const stopAudio = byId('btn-stop');
const record = byId('record');
const picker = byId('voice-file');
const addFile = byId('import-audio');
const erase = byId('erase');
const eraseAll = byId('erase-all');
const statusLine = byId('audio-status');
const player = new Audio();
let database, session = 0, playing = false, capture = null, clipURL = '';

function storeClip(key, operation, blob) {
  database ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('family-readings', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pages');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  return database.then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('pages', operation === 'get' ? 'readonly' : 'readwrite');
    const pages = tx.objectStore('pages');
    const request = operation === 'clear' ? pages.clear()
      : operation === 'put' ? pages.put(blob, key) : pages[operation](key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  }));
}

function pageKey() {
  return JSON.stringify([current.id, pageIdx, current.pages[pageIdx].text]);
}

function controls() {
  const busy = playing || !!capture;
  listen.disabled = busy || !clipURL;
  stopAudio.disabled = !playing;
  record.disabled = playing || !!capture && !capture.recorder;
  record.textContent = capture ? 'Stop & save' : clipURL ? 'Record again' : 'Record page';
  record.setAttribute('aria-pressed', String(!!capture));
  erase.hidden = !clipURL || busy;
  addFile.disabled = eraseAll.disabled = busy;
}

function endCapture() {
  if (!capture) return;
  clearTimeout(capture.timer);
  if (capture.recorder?.state === 'recording') capture.recorder.stop();
  capture.stream?.getTracks().forEach(track => track.stop());
  capture = null;
}

function stopNarration() {
  session++;
  endCapture();
  playing = false;
  player.pause();
  player.onended = null;
  player.removeAttribute('src');
  if (clipURL) URL.revokeObjectURL(clipURL);
  clipURL = '';
  controls();
}

async function loadRecording() {
  const resume = playing;
  stopNarration();
  const token = session;
  statusLine.textContent = '';
  try {
    // Reading alone should not create a database where enumeration is supported.
    const hasStore = database || !indexedDB.databases ||
      (await indexedDB.databases()).some(db => db.name === 'family-readings');
    if (token !== session) return;
    const blob = hasStore && await storeClip(pageKey(), 'get');
    if (token !== session) return;
    if (!blob) {
      statusLine.textContent = 'Page ' + (pageIdx + 1) + ' needs a family recording.';
      return;
    }
    clipURL = URL.createObjectURL(blob);
    player.src = clipURL;
    statusLine.textContent = 'Page ' + (pageIdx + 1) + ' is ready to play.';
    controls();
    if (resume) playPage();
  } catch {
    if (token === session) statusLine.textContent = 'This browser could not open saved recordings.';
  }
}

async function playPage() {
  if (!clipURL || playing) return;
  const token = session;
  playing = true;
  controls();
  statusLine.textContent = 'Reading page ' + (pageIdx + 1) + ' of ' + current.pages.length;
  player.onended = () => {
    if (token !== session || !playing) return;
    if (pageIdx + 1 < current.pages.length) {
      pageIdx++;
      renderPage();
    } else {
      playing = false;
      controls();
      statusLine.textContent = 'The end!';
    }
  };
  try {
    player.currentTime = 0;
    await player.play();
  } catch {
    if (token !== session) return;
    playing = false;
    controls();
    statusLine.textContent = 'Playback stopped. Try Listen again or add another audio file.';
  }
}

async function save(blob) {
  const token = session;
  try {
    if (!blob.size) throw new Error('Empty recording');
    await storeClip(pageKey(), 'put', blob);
    if (token === session) await loadRecording();
  } catch {
    if (token === session) statusLine.textContent = 'Couldn’t save this page. Check your device storage and try again.';
  }
}

record.hidden = !window.MediaRecorder || !navigator.mediaDevices?.getUserMedia;
record.onclick = async () => {
  if (capture) {
    capture.recorder.stop();
    record.disabled = true;
    return;
  }
  if (clipURL && !confirm('Replace this page’s recording with a new one?')) return;
  const take = { chunks: [] };
  capture = take;
  controls();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (capture !== take) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    take.stream = stream;
    const recorder = take.recorder = new MediaRecorder(stream);
    recorder.ondataavailable = event => take.chunks.push(event.data);
    recorder.onstop = () => {
      if (capture !== take) return;
      endCapture();
      controls();
      save(new Blob(take.chunks, { type: recorder.mimeType }));
    };
    recorder.onerror = () => {
      if (capture !== take) return;
      endCapture();
      controls();
      statusLine.textContent = 'The microphone stopped. Try recording again.';
    };
    recorder.start();
    take.timer = setTimeout(() => record.click(), 120000);
    statusLine.textContent = 'Recording page ' + (pageIdx + 1) + ' · Stop & save before turning the page.';
    controls();
  } catch {
    if (capture !== take) return;
    endCapture();
    controls();
    statusLine.textContent = 'Microphone unavailable. Allow microphone access or add a recording from a file.';
  }
};

addFile.onclick = () => picker.click();
picker.onchange = () => {
  const file = picker.files[0];
  picker.value = '';
  if (!file) return;
  if (!player.canPlayType(file.type)) {
    statusLine.textContent = 'Choose a supported audio file, such as MP3.';
    return;
  }
  if (!clipURL || confirm('Replace this page’s recording?')) save(file);
};
erase.onclick = async () => {
  if (!confirm('Delete this page’s recording from this browser?')) return;
  const token = session;
  try {
    await storeClip(pageKey(), 'delete');
    if (session === token) {
      addFile.focus();
      await loadRecording();
    }
  } catch {
    statusLine.textContent = 'Couldn’t delete this recording.';
  }
};
eraseAll.onclick = async () => {
  if (!confirm('Delete recordings and imported audio for every book on this site in this browser? This cannot be undone.')) return;
  const token = session;
  try {
    await storeClip(null, 'clear');
    if (token !== session) return;
    stopNarration();
    statusLine.textContent = 'All book audio deleted from this browser for this site.';
  } catch {
    if (token === session) statusLine.textContent = 'Couldn’t delete book audio. Check your browser settings.';
  }
};
listen.onclick = playPage;
stopAudio.onclick = () => { playing = false; loadRecording(); };
byId('studio').ontoggle = () => {
  if (!byId('studio').open && capture) loadRecording();
};
addEventListener('pagehide', stopNarration);
addEventListener('pageshow', event => {
  if (event.persisted && current) loadRecording();
});
