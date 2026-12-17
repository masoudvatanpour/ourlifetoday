(() => {
  "use strict";

  const animals = [
    { name: "Cheetah", icon: "🐆", clues: ["I live on land and have four legs.", "My coat is covered with dark spots.", "I’m the fastest runner on land over a short distance."], choices: ["Tiger", "Giraffe", "Lion"] },
    { name: "Hamster", icon: "🐹", clues: ["I’m small, furry, and have tiny feet.", "I like to fill my big cheek pouches with food.", "Some people keep me as a pet and give me a wheel to run on."], choices: ["Guinea pig", "Rabbit", "Hedgehog"] },
    { name: "Guinea pig", icon: "🐹", clues: ["I’m a small, furry animal with four legs.", "When I’m excited about food, I make a loud wheek sound.", "I’m bigger than most pet hamsters, and I don’t have a visible tail."], choices: ["Hamster", "Rabbit", "Squirrel"] },
    { name: "Octopus", icon: "🐙", clues: ["I live in the ocean and have no bones.", "I can squeeze through surprisingly small spaces.", "I have eight arms with suckers."], choices: ["Jellyfish", "Starfish", "Dolphin"] },
    { name: "Penguin", icon: "🐧", clues: ["I’m a bird that spends lots of time in the water.", "I can’t fly through the air, but I use my flippers to swim.", "Some of us huddle together on the ice to stay warm."], choices: ["Duck", "Ostrich", "Puffin"] },
    { name: "Elephant", icon: "🐘", clues: ["I have four legs, and I’m very big.", "I flap my large ears to help cool down.", "I can pick things up with my long trunk."], choices: ["Giraffe", "Rhinoceros", "Hippopotamus"] },
    { name: "Hedgehog", icon: "🦔", clues: ["I’m a little animal that often comes out at night.", "My back is covered with short spines.", "When I get scared, I can curl up into a prickly ball."], choices: ["Hamster", "Rabbit", "Guinea pig"] },
    { name: "Giraffe", icon: "🦒", clues: ["I have four legs and live in parts of Africa.", "My coat has a pattern of large patches.", "I have a very long neck for reaching leaves high in trees."], choices: ["Zebra", "Elephant", "Cheetah"] },
    { name: "Kangaroo", icon: "🦘", clues: ["I live on land in Australia.", "My strong back legs help me hop instead of run.", "A mother can carry her baby in a pouch."], choices: ["Koala", "Platypus", "Emu"] },
    { name: "Platypus", icon: "🐾", clues: ["I’m a furry animal that swims in streams in Australia.", "I lay eggs, even though I’m a mammal.", "I have a bill like a duck and a broad, flat tail."], choices: ["Otter", "Beaver", "Duck"] },
    { name: "Polar bear", icon: "🐻‍❄️", clues: ["I’m a big mammal and a strong swimmer.", "I live where the ocean freezes in the Arctic.", "I have thick, pale fur and huge paws for walking on ice."], choices: ["Wolf", "Penguin", "Walrus"] },
    { name: "Sea turtle", icon: "🐢", clues: ["I live mostly in the ocean but breathe air.", "I use flippers to swim and lay my eggs on a beach.", "I carry a strong shell on my back."], choices: ["Dolphin", "Crab", "Sea lion"] },
    { name: "Woodpecker", icon: "🐦", clues: ["I’m a bird that often clings to tree trunks.", "I make a loud drumming sound without using my voice.", "I tap wood with my beak and look for insects."], choices: ["Owl", "Sparrow", "Parrot"] },
    { name: "Zebra", icon: "🦓", clues: ["I’m an animal with four hooves and a mane.", "I live in Africa and like to eat grass.", "My black-and-white stripes are different from everyone else’s."], choices: ["Donkey", "Giraffe", "Horse"] },
    { name: "Owl", icon: "🦉", clues: ["I have feathers and fly to look for food.", "Many of us hunt at night and can fly very quietly.", "I have big eyes, and some of us say “hoo!”"], choices: ["Bat", "Eagle", "Woodpecker"] },
    { name: "Red fox", icon: "🦊", clues: ["I have four paws and hunt small animals.", "I have pointed ears and a big bushy tail.", "My coat is often rusty orange, and my tail can have a white tip."], choices: ["Wolf", "Coyote", "Raccoon"] },
  ];

  const byId = (id) => document.getElementById(id);
  const clues = byId("clues");
  const choices = byId("choices");
  const nextClue = byId("next-clue");
  const letter = byId("letter");
  const next = byId("next");
  const feedback = byId("feedback");
  let order = [];
  let target;
  let round = 0;
  let clueCount = 0;
  let solved = false;

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function addClue(text) {
    const item = document.createElement("li");
    item.textContent = text;
    clues.append(item);
  }

  function revealClue() {
    if (solved || clueCount >= target.clues.length) return;
    addClue(target.clues[clueCount++]);
    if (clueCount === target.clues.length) {
      nextClue.disabled = true;
      nextClue.textContent = "All clues shown";
      if (document.activeElement === nextClue) {
        (letter.disabled ? choices.querySelector("button:not([disabled])") : letter)?.focus();
      }
    }
  }

  function revealLetter() {
    if (solved || letter.disabled) return;
    addClue(`I start with the letter ${target.name[0]}.`);
    letter.disabled = true;
    letter.textContent = "First letter shown";
    if (document.activeElement === letter) {
      (nextClue.disabled ? choices.querySelector("button:not([disabled])") : nextClue)?.focus();
    }
  }

  function guess(button, name) {
    if (solved || button.disabled) return;

    if (name !== target.name) {
      button.disabled = true;
      button.dataset.guess = "incorrect";
      feedback.textContent = `Not ${name.toLowerCase()}. You can guess again or ask for a clue!`;
      (choices.querySelector("button:not([disabled])") || next).focus();
      return;
    }

    solved = true;
    button.dataset.guess = "correct";
    choices.querySelectorAll("button").forEach((choice) => { choice.disabled = true; });
    nextClue.disabled = true;
    letter.disabled = true;
    feedback.textContent = `${target.icon} You got it! It’s ${target.name === "Elephant" || target.name === "Octopus" || target.name === "Owl" ? "an" : "a"} ${target.name.toLowerCase()}.`;
    next.textContent = "Next animal";
    next.focus();
  }

  function start(focus) {
    if (!order.length) {
      order = shuffle(animals);
      if (order.at(-1) === target) [order[0], order[order.length - 1]] = [order.at(-1), order[0]];
    }
    target = order.pop();
    round += 1;
    clueCount = 0;
    solved = false;
    clues.replaceChildren();
    choices.replaceChildren();
    feedback.textContent = "";
    byId("round").textContent = `Round ${round}`;
    next.textContent = "Skip to another animal";
    nextClue.textContent = "Another clue";
    letter.textContent = "First letter";
    nextClue.disabled = letter.disabled = false;
    revealClue();
    for (const name of shuffle([target.name, ...target.choices])) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "game-secondary";
      button.textContent = name;
      button.addEventListener("click", () => guess(button, name));
      choices.append(button);
    }
    if (focus) byId("clue-heading").focus();
  }

  nextClue.addEventListener("click", revealClue);
  letter.addEventListener("click", revealLetter);
  next.addEventListener("click", () => start(true));
  start(false);
})();
