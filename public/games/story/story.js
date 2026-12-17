'use strict';

const prompts = [
  'A tiny dragon rang the doorbell and asked for a pancake.',
  'Suddenly, all the socks started singing.',
  'A snail in a top hat offered to show them a shortcut.',
  'The moon fell into a puddle and asked for a towel.',
  'A suitcase popped open, and out rolled a parade of ducks.',
  'One of the pillows began telling jokes.',
  'Inside the teacup was an island with one shiny button.',
  'A penguin delivered a pizza with an extra slice for a friend.',
];

const byId = (id) => document.getElementById(id);
const sentence = byId('sentence');
const recap = byId('recap');
const recapContent = byId('recap-content');
const reset = byId('reset');
const confirmation = byId('reset-confirmation');
const feedback = byId('feedback');
const story = [];
let turn = 1;
let lastPrompt = -1;

function render() {
  byId('turn-title').textContent = 'Turn ' + turn;
  byId('last-line').textContent = story.length ? 'Last line: ' + story.at(-1) : 'How does your story begin?';
  sentence.placeholder = story.length ? 'And then…' : 'Once upon a time…';
  recap.disabled = story.length === 0;
  reset.disabled = story.length === 0 && turn === 1 && !sentence.value.trim();
  const lines = story.map((line) => {
    const item = document.createElement('li');
    item.textContent = line;
    return item;
  });
  byId('lines').replaceChildren(...lines);
}

function closeConfirmation() {
  confirmation.hidden = true;
}

function setRecap(open) {
  recapContent.hidden = !open;
  recap.setAttribute('aria-expanded', String(open));
  recap.textContent = open ? 'Hide recap' : 'Show recap';
}

byId('story-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const next = sentence.value.trim();
  if (!next) {
    feedback.textContent = 'Type a line, choose an idea, or pass.';
    sentence.focus();
    return;
  }
  story.push(next);
  sentence.value = '';
  turn++;
  closeConfirmation();
  render();
  feedback.textContent = 'Line added. Next player’s turn!';
  sentence.focus();
});

sentence.addEventListener('input', () => {
  reset.disabled = story.length === 0 && turn === 1 && !sentence.value.trim();
});

byId('prompt').addEventListener('click', () => {
  if (sentence.value.trim()) {
    feedback.textContent = 'Your draft is still here. Clear it first if you want a new idea.';
    sentence.focus();
    return;
  }
  const offset = Math.floor(Math.random() * (prompts.length - 1)) + 1;
  lastPrompt = (lastPrompt + offset) % prompts.length;
  sentence.value = prompts[lastPrompt];
  reset.disabled = false;
  feedback.textContent = 'Use this idea as it is, or change it before adding.';
  sentence.focus();
});

byId('pass').addEventListener('click', () => {
  if (sentence.value.trim()) {
    feedback.textContent = 'Add or clear your draft before passing.';
    sentence.focus();
    return;
  }
  turn++;
  closeConfirmation();
  render();
  feedback.textContent = 'Passed. Next player’s turn!';
  sentence.focus();
});

recap.addEventListener('click', () => {
  setRecap(recapContent.hidden);
  feedback.textContent = '';
});

reset.addEventListener('click', () => {
  confirmation.hidden = false;
  byId('keep').focus();
});

byId('keep').addEventListener('click', () => {
  closeConfirmation();
  reset.focus();
});

byId('clear').addEventListener('click', () => {
  story.length = 0;
  turn = 1;
  sentence.value = '';
  closeConfirmation();
  setRecap(false);
  render();
  feedback.textContent = 'Your next story is ready to begin.';
  sentence.focus();
});
