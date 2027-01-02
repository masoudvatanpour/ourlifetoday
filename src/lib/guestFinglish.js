// Unwritten short vowels require context. Give an editable first pass.
const words = {سلام:'salam',خوبی:'khubi',من:'man',تو:'to',شما:'shoma',هستم:'hastam',امروز:'emruz',چطوری:'chetori',ممنون:'mamnoon',خیلی:'kheyli',دوستت:'dooset',دارم:'daram',خوبم:'khubam',مرسی:'merci',دنیا:'donya',خانه:'khane',به:'be',از:'az',و:'va',خدا:'khoda',حافظ:'hafez',خداحافظ:'khodahafez'};
const letters = {آ:'aa',ا:'a',ب:'b',پ:'p',ت:'t',ث:'s',ج:'j',چ:'ch',ح:'h',خ:'kh',د:'d',ذ:'z',ر:'r',ز:'z',ژ:'zh',س:'s',ش:'sh',ص:'s',ض:'z',ط:'t',ظ:'z',ع:"'",غ:'gh',ف:'f',ق:'gh',ک:'k',گ:'g',ل:'l',م:'m',ن:'n',و:'v',ه:'h',ی:'i','َ':'a','ِ':'e','ُ':'o','؟':'?','،':','};
export function romanize(text) {
  return text.normalize().replaceAll('ك','ک').replaceAll('ي','ی')
    .replace(/[آ-غف-ْپچژکگی]+/gu, word =>
      words[word] ?? Array.from(word, ch => letters[ch] ?? ch).join(''))
    .replace(/[؟،]/gu, ch => letters[ch]);
}
