// Each grant gets independent ciphertext, even when two builders get the same app.
export const packageId = item => /^\/studio\/([1-9]\d?)$/.exec(item.href)?.[1];

export async function makeCopies(items, read) {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const files = {};
  async function pack(id, text) {
    if (!text) throw Error('Missing source');
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encode = value => new TextEncoder().encode(value);
    const encrypted = await crypto.subtle.encrypt({
      name:'AES-GCM', iv, additionalData:encode(id),
    }, key, encode(text));
    const bytes = new Uint8Array(12 + encrypted.byteLength);
    bytes.set(iv);
    bytes.set(new Uint8Array(encrypted),12);
    let binary = '';
    for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
    files[id] = btoa(binary);
  }
  for (const item of items) {
    const id = packageId(item);
    if (!id) throw Error('Unsupported app');
    await pack(id, await read(id));
  }
  await pack('catalog', JSON.stringify(items.map(({title,href,icon,color,detail}) =>
    ({title,href,icon,color,detail}))));
  return { files, key:Array.from(raw, byte=>byte.toString(16).padStart(2,'0')).join('') };
}
