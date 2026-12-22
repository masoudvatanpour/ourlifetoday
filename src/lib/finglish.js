export const TEXT_LIMIT = 1500;
export const MAX_RECORDING_MS = 45000;
export const MAX_AUDIO_BYTES = 1200000;
export const DICTIONARY_LIMIT = 30;

export function dictionaryRows(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(row => row && typeof row.source === 'string' && typeof row.spelling === 'string')
    .map(row => ({source: row.source.trim().slice(0,80), spelling: row.spelling.trim().slice(0,80)}))
    .filter(row => row.source && row.spelling).slice(0, DICTIONARY_LIMIT);
}
export function readDictionary(userId, storage) {
  try { storage ??= window.localStorage; return dictionaryRows(JSON.parse(storage.getItem('olt:finglish:dictionary:'+userId) || '[]')); }
  catch { return []; }
}
export function saveDictionary(userId, rows, storage) {
  try {
    storage ??= window.localStorage;
    const key = 'olt:finglish:dictionary:'+userId;
    if (rows.length) storage.setItem(key, JSON.stringify(dictionaryRows(rows)));
    else storage.removeItem(key);
    return true;
  } catch { return false; }
}
export function audioFormat(type) {
  const base = (type || '').split(';')[0].toLowerCase();
  return {'audio/mp4':'mp4','video/mp4':'mp4','audio/webm':'webm','video/webm':'webm','audio/ogg':'ogg','audio/wav':'wav','audio/mpeg':'mp3','audio/x-m4a':'m4a'}[base] || null;
}
export function recordingOptions(Recorder) {
  const mimeType = ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(type => Recorder.isTypeSupported?.(type));
  return mimeType ? {mimeType, audioBitsPerSecond:64000} : {audioBitsPerSecond:64000};
}
export function audioAsBase64(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error('Could not read recording.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(blob);
  });
}
