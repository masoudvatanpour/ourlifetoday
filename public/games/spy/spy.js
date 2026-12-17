'use strict';

const objects = {
  balloon: '🎈', apple: '🍎', frog: '🐸', umbrella: '☂️', snail: '🐌', rainbow: '🌈',
  duck: '🦆', crown: '👑', butterfly: '🦋', lemon: '🍋', moon: '🌙', guitar: '🎸',
  pineapple: '🍍', turtle: '🐢', treasure: '💎', rocket: '🚀', castle: '🏰', cupcake: '🧁',
};

const rounds = [
  ['balloon', 'Something that floats when you let go of its string.', 'It starts with B.', ['frog', 'balloon', 'rainbow', 'umbrella', 'apple', 'snail']],
  ['turtle', 'An animal that carries a hard shell on its back.', 'Its name starts with T, and it can swim.', ['turtle', 'duck', 'frog', 'butterfly', 'crown', 'moon']],
  ['lemon', 'A yellow fruit that can make you pucker.', 'You can squeeze it to make lemonade.', ['guitar', 'pineapple', 'crown', 'apple', 'lemon', 'balloon']],
  ['rocket', 'Something that blasts off toward space.', 'Its name starts with R.', ['umbrella', 'moon', 'rocket', 'rainbow', 'treasure', 'castle']],
  ['butterfly', 'Something with colorful wings that used to be a caterpillar.', 'Its name starts with B and has three syllables.', ['snail', 'guitar', 'balloon', 'butterfly', 'duck', 'apple']],
  ['cupcake', 'A tiny cake with frosting, just the right size for one person.', 'Its name starts with C.', ['treasure', 'pineapple', 'umbrella', 'lemon', 'castle', 'cupcake']],
];

const get = (id) => document.getElementById('spy-' + id);
const scene = get('scene');
const feedback = get('feedback');
const hint = get('hint');
const hintButton = get('hint-button');
const reveal = get('reveal');
const next = get('next');
let index = 0;
let complete = false;
let totalFound = 0;

function showRound(moveFocus = false) {
  const [answer, clue, extra, choices] = rounds[index];
  complete = false;
  get('progress').textContent = `Clue ${index + 1} of ${rounds.length}`;
  get('clue').textContent = `I spy… ${clue}`;
  feedback.textContent = '';
  hint.textContent = `Hint: ${extra}`;
  hint.hidden = true;
  next.hidden = true;
  reveal.hidden = false;
  hintButton.hidden = false;
  scene.replaceChildren();
  for (const choice of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'spy-item';
    button.dataset.choice = choice;
    const emoji = document.createElement('span');
    emoji.className = 'spy-icon';
    emoji.setAttribute('aria-hidden', 'true');
    emoji.textContent = objects[choice];
    const label = document.createElement('span');
    label.textContent = choice;
    button.append(emoji, label);
    button.addEventListener('click', () => {
      if (complete) return;
      if (choice === answer) finish(true);
      else {
        button.dataset.state = 'wrong';
        feedback.textContent = `Not the ${choice}. Try another thing!`;
      }
    });
    scene.append(button);
  }
  if (moveFocus) {
    const clueText = get('clue');
    clueText.tabIndex = -1;
    clueText.focus();
  }
}

function finish(found) {
  if (complete) return;
  complete = true;
  if (found) totalFound++;
  const answer = rounds[index][0];
  const answerButton = [...scene.children].find((button) => button.dataset.choice === answer);
  answerButton.dataset.state = 'answer';
  for (const button of scene.children) button.disabled = true;
  hintButton.hidden = true;
  reveal.hidden = true;
  const last = index === rounds.length - 1;
  feedback.textContent = (found ? `You found the ${answer}!` : `The answer was the ${answer}.`) +
    (last ? ` You found ${totalFound} of ${rounds.length} clues. Want another round?` : '');
  next.textContent = last ? 'Play again' : 'Next clue';
  next.hidden = false;
  next.focus();
}

hintButton.addEventListener('click', () => {
  hint.hidden = false;
  feedback.textContent = hint.textContent;
});
reveal.addEventListener('click', () => finish(false));
next.addEventListener('click', () => {
  index = (index + 1) % rounds.length;
  if (index === 0) totalFound = 0;
  showRound(true);
});
showRound();
