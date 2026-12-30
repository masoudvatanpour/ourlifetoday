// Original single-line scores within C4–C5. T is top C, lowercase is an
// eighth, uppercase a quarter, and a trailing dash extends to a half note.
const pitches = { C:60, D:62, E:64, F:65, G:67, A:69, B:71, T:72 };
function piece(group, name, bpm, score) {
  const notes = [], beats = [];
  for (const bar of score.trim().split('|')) {
    for (const token of bar.trim().split(/\s+/)) {
      const letter = token[0].toUpperCase();
      notes.push(pitches[letter] + Number(token.includes('#')));
      beats.push(token.endsWith('-') ? 2 : token === token.toLowerCase() ? .5 : 1);
    }
  }
  return { group, name, bpm, notes, beats };
}

const kids = 'Kids';
const advanced = 'Intermediate & advanced';
export const pieces = [
  piece(kids, 'Marshmallow March', 90, `
    C E D G | E E D- | F D E G | F E D- |
    C E D G | A G E- | F A G D | E D C-`),
  piece(kids, 'Kite Above the Lake', 72, `
    E G A | G- D | E F A | G- E | F A T | B G D |
    E G A | G- C | D F A | G E C | D E D | C- C`),
  piece(kids, 'Penguin Parade', 90, `
    D D f g A | F D e f E | C E g a G | E C D- |
    D D f g A | T A g f E | F D c d F | E C D-`),
  piece(kids, 'Firefly Lanterns', 60, `
    A E G A | T- A G | F C E F | A- G E |
    D F A G | E- D C | D E G B | A- E- |
    A E G A | T- B G | F D E G | A- A-`),
  piece(kids, 'The Runaway Robot', 108, `
    G d e G B | A e f# A D | G d e G B | T B A- |
    D f# g A F# | E g a B G | T a g F# D | E F# G-`),
  piece(kids, 'Treasure Map', 90, `
    D f g A | T A F | G e f G | A- E | F a t A | G F D |
    E g a G | F- C | D f g A | T G E | F e d C# | D- D`),

  piece(advanced, 'Rain on Cedar', 72, `
    a e t b a g e d | f c a g f e D | e b g# a b g# e d | c e a b T- |
    a f t a g e b g | f d a f e c g e | d f a t b a g# b | a e c e A- |
    t b a e g f e c | d a f d c e g b | a f d f e b g# e | a e c e A-`),
  piece(advanced, 'Blue Hour Shuffle', 108, `
    c d# E g a A# | a g E d# e C | f a T a g D# | f d# C d d# E |
    g a A# a g E | d# e G c d D# | d f# A t a G | f d# D c d E |
    c d# E g a T | a# g F d# e G | a f# G d# d A# | g e d# e C-`),
  piece(advanced, 'Lantern Waltz', 90, `
    d a f a e a | F d f A | g d a d a# d | A e f G |
    f c a c t c | B g f E | d a f d c# e | D- A |
    a f t a g f | E g a A# | a e g e f d | C# e g A |
    a# g d f a g | f d a f e c# | d e f g a c# | D- D`),
  piece(advanced, 'Night Train', 120, `
    e b g b f# b g b | e b a b g f# E | d a f# a e a f# a | d a g a f# e D |
    c g e g d g e g | c g a t b g E | f# d# a f# b a g f# | e b g b E- |
    b g e b a f# d a | g e c g f# d c d | e g b a g f# e d# | e b g f# E-`),
  piece(advanced, 'Copper Tango', 108, `
    a E f g# A e | b G# e f D c | d A f e F a | g E d c E g# |
    a T b a G f | e A g# b E d | f D c e G# b | a e c e A- |
    t A f a G e | b G d f E g# | a F d f E g# | a b t e A-`),
  piece(advanced, 'Glass Staircase', 144, `
    c e g d f a e g | t a f g e d C | d f# a e g b f# a | t b g a f# e D |
    e g b f a t g b | a g f e d c E | f a t g b d a f | e d c d G- |
    t g e c b g d c | a f d c g e d c | d f a t b g e d | c e g b T-`),
];
