'use strict';
const byId = (id) => document.getElementById(id);
const sets = [
  [['CAT','A furry pet that says meow.'],['SUN','It lights up the sky in the daytime.'],['BUG','A little creature with six legs, like an ant.']],
  [['FROG','It hops near ponds and says ribbit.'],['KITE','It flies on a string when the wind blows.'],['MOON','It shines in the night sky.']],
  [['CLOUD','It floats in the sky and can bring rain.'],['WHALE','A huge animal that lives in the ocean and comes up to breathe.'],['PLANT','It grows roots and leaves.']],
  [['ROCKET','It blasts off into space.'],['TURTLE','This animal carries a shell on its back.'],['PLANET','A big round world that travels around a star.']],
];
let rounds = [], round = 0, letters = [], answer = [], mode = 'idle';
function shuffle(items) {
 const output = items.slice();
 for (let i = output.length - 1; i > 0; --i) {
  const j = Math.floor(Math.random() * (i + 1));
  [output[j],output[i]] = [output[i],output[j]];
 }
 return output;
}
function buttons(container, ids, picked) {
 const nodes = ids.map(i => {
   const tile = document.createElement('button');
   tile.type = 'button'; tile.className = 'letter'; tile.textContent = letters[i];
   tile.setAttribute('aria-label', (picked ? 'Remove ' : 'Add ') + letters[i]);
   tile.disabled = mode !== 'play' || (!picked && answer.includes(i));
   tile.addEventListener('click', () => {
     if (mode !== 'play') return;
     answer = picked ? answer.filter(j => j !== i) : [...answer, i];
     render('');
     const target = (!picked ? byId('letters').querySelector('button:not(:disabled)') : byId('letters').children[i]) || byId('check');
     target.focus();
   });
   return tile;
 });
 container.replaceChildren(...nodes);
}
function render(message) {
 const playing = mode === 'play';
 byId('round').textContent = 'Round ' + Math.min(round + 1, 8) + ' of 8';
 byId('level').textContent = rounds.length ? rounds[round][0].length + ' letters' : '3 to 6 letters';
 byId('clue').textContent = rounds.length ? 'Clue: ' + rounds[round][1] : '';
 byId('status').textContent = message;
 byId('start').hidden = !['idle', 'done'].includes(mode);
 byId('start').textContent = mode === 'done' ? 'Play again' : 'Start';
 byId('check').hidden = byId('hint').hidden = byId('retry').hidden = !playing;
 byId('check').disabled = answer.length !== letters.length;
 byId('retry').disabled = !answer.length;
 byId('next').hidden = mode !== 'won';
 buttons(byId('answer'), answer, true);
 buttons(byId('letters'), letters.map((_,i) => i), false);
}
function newWord() {
 const word = rounds[round][0];
 letters = shuffle([...word]);
 if (letters.join('') === word) {
   const swap = letters.findIndex(letter => letter !== letters[0]);
   [letters[0],letters[swap]] = [letters[swap],letters[0]];
 }
 answer = []; mode = 'play';
 render('Tap the letters in order.');
 byId('letters').firstElementChild.focus();
}
byId('start').addEventListener('click', () => {
 rounds = sets.flatMap(set => shuffle(set).slice(0,2));
 round = 0;
 newWord();
});
byId('check').addEventListener('click', () => {
 if (mode !== 'play' || answer.length !== letters.length) return;
 if (answer.map(i => letters[i]).join('') !== rounds[round][0]) {
  answer = []; render('Not quite. The letters are back so you can try again.');
  byId('letters').firstElementChild.focus();
  return;
 }
 mode = round === 7 ? 'done' : 'won';
 render(mode === 'done' ? 'Word wizard! You solved all eight words.' : 'You solved it!');
 byId(mode === 'done' ? 'start' : 'next').focus();
});
byId('hint').addEventListener('click', () => { byId('status').textContent = 'It starts with ' + rounds[round][0][0] + '.'; });
byId('retry').addEventListener('click', () => { answer = []; render('Try the letters in another order.'); byId('letters').firstElementChild.focus(); });
byId('next').addEventListener('click', () => { round++; newWord(); });
render('Press Start to get a clue.');
