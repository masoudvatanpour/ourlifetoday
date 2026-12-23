// Canonical PCM keeps the server-side duration limit independent of codec metadata.
export const MAX_SECONDS = 45;
export const SAMPLE_RATE = 16000;
export function encodeWav(samples) {
  const length = Math.min(samples.length, SAMPLE_RATE * MAX_SECONDS);
  if (!length) throw Error('No recording captured.');
  const buffer = new ArrayBuffer(44 + length*2);
  const d = new DataView(buffer);
  function chars(offset, text) { for (let i=0;i<text.length;i++) d.setUint8(offset+i,text.charCodeAt(i)); }
  chars(0,'RIFF'); d.setUint32(4,buffer.byteLength-8,true); chars(8,'WAVE');
  chars(12,'fmt '); d.setUint32(16,16,true); d.setUint16(20,1,true); d.setUint16(22,1,true);
  d.setUint32(24,SAMPLE_RATE,true); d.setUint32(28,SAMPLE_RATE*2,true); d.setUint16(32,2,true);
  d.setUint16(34,16,true); chars(36,'data'); d.setUint32(40,length*2,true);
  for (let i=0;i<length;i++) {
    const n = Math.max(-1,Math.min(1,samples[i]));
    d.setInt16(44+i*2,n<0?n*32768:n*32767,true);
  }
  return new Uint8Array(buffer);
}

export function toBase64(bytes) {
  let text = '';
  for (let i=0;i<bytes.length;i+=8192) text += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}

export async function recordingToWav(blob) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || !window.OfflineAudioContext) throw Error('Audio conversion is unavailable here. Try Safari or type your message.');
  const context = new Audio();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const length = Math.min(Math.ceil(decoded.duration*SAMPLE_RATE),SAMPLE_RATE*MAX_SECONDS);
    if (length < SAMPLE_RATE/4) throw Error('Recording is too short. Try again.');
    const offline = new OfflineAudioContext(1,length,SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const resampled = await offline.startRendering();
    return toBase64(encodeWav(resampled.getChannelData(0)));
  } finally { await context.close().catch(()=>{}); }
}
