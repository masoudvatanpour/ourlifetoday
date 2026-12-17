'use strict';
const byId = (id) => document.getElementById(id);
const buttons = [];
const shapes = [
  ['Mint circle', '#7af2df', '<circle cx="25" cy="25" r="17"/>'],
  ['Gold triangle', '#ffc578', '<path d="M25 7 45 43H5z"/>'],
  ['Pink diamond', '#ff95c8', '<path d="m25 4 21 21-21 21L4 25z"/>'],
  ['Lavender square', '#b3a0ff', '<rect x="8" y="8" width="34" height="34" rx="5"/>'],
];
let pattern = [], index = 0, round = 1, mode = 'idle';
const maxRounds = 8;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
shapes.forEach(([label,color,shape], i) => {
  const button = document.createElement('button');
  button.className = 'tile';
  button.type = 'button';
  button.style.setProperty('--accent', color);
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 50 50" fill="' + color + '">' + shape + '</svg><span>' + label + '</span>';
  button.addEventListener('click', () => tap(i));
  byId('board').append(button);
  buttons.push(button);
});
function render(message) {
  byId('round').textContent = 'Round ' + round + ' of ' + maxRounds + ' · ' + (round + 2) + ' shapes';
  byId('progress').textContent = mode === 'play' ? index + ' / ' + pattern.length : '';
  byId('status').textContent = message;
  buttons.forEach((button) => button.setAttribute('aria-disabled', String(mode !== 'play')));
  byId('repeat').hidden = !['play', 'miss'].includes(mode);
  byId('repeat').textContent = mode === 'miss' ? 'Retry pattern' : 'Watch again';
  byId('next').hidden = mode !== 'won';
  byId('start').hidden = !['idle', 'done'].includes(mode);
  byId('start').textContent = mode === 'done' ? 'Play again' : 'Start';
}
async function show() {
  if (mode === 'watch') return;
  mode = 'watch'; index = 0;
  render('Watch the shapes.');
  await sleep(380);
  for (const [i, shape] of pattern.entries()) {
    const button = buttons[shape];
    byId('status').textContent = (i + 1) + ': ' + shapes[shape][0];
    button.classList.add('lit');
    await sleep(Math.max(490, 850 - round * 38));
    button.classList.remove('lit');
    await sleep(180);
  }
  mode = 'play'; render('Your turn. Tap the same shapes in order.');
  buttons[0].focus();
}
function tap(shape) {
  if (mode !== 'play') return;
  if (shape !== pattern[index]) {
    mode = 'miss'; render('Not quite. Watch the same pattern and try again.');
    byId('repeat').focus();
    return;
  }
  const choice = buttons[shape];
  choice.classList.add('lit');
  setTimeout(() => { if (mode !== 'watch') choice.classList.remove('lit'); }, 120);
  if (++index === pattern.length) {
    mode = round === maxRounds ? 'done' : 'won';
    render(mode === 'done' ? 'Pattern pro! You finished every round.' : 'You matched the pattern!');
    byId(mode === 'done' ? 'start' : 'next').focus();
  } else render('Nice! What comes next?');
}
function randomShape(exclude = -1) {
 const choices = shapes.map((_, i) => i).filter(i => i !== exclude);
 return choices[Math.floor(Math.random() * choices.length)];
}
byId('start').addEventListener('click', () => {
 round = 1;
 pattern = [randomShape()];
 pattern.push(randomShape(pattern.at(-1)), randomShape(pattern.at(-1)));
 show();
});
byId('repeat').addEventListener('click', () => {
 buttons.forEach(button => button.classList.remove('lit'));
 show();
});
byId('next').addEventListener('click', () => {
 round++;
 buttons.forEach(button => button.classList.remove('lit'));
 pattern.push(randomShape(pattern.at(-1)));
 show();
});
render('Press Start to watch the first pattern.');
