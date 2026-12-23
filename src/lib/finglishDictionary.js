export const MAX_PAIRS = 40;
const KEY = 'olt-finglish-preferences:v1:';
export function cleanPair(from,to) {
  from = typeof from === 'string' ? from.trim() : '';
  to = typeof to === 'string' ? to.trim() : '';
  if (!from || from.length>80 || !to || to.length>80 || !/^[\p{Script=Latin}\p{N}\p{P}\p{S}\p{Zs}]+$/u.test(to) || /\p{Script=Arabic}/u.test(to)) return null;
  return {from,to};
}
export function readDictionary(owner,storage=localStorage) {
  try {
    const parsed = JSON.parse(storage.getItem(KEY+owner)||'[]');
    return Array.isArray(parsed) ? parsed.map(p=>cleanPair(p?.from,p?.to)).filter(Boolean).slice(0,MAX_PAIRS) : [];
  } catch { return []; }
}
export function writeDictionary(owner,pairs,storage=localStorage) {
  if (!pairs.length) storage.removeItem(KEY+owner);
  else storage.setItem(KEY+owner,JSON.stringify(pairs));
}
