(() => {
  "use strict";

  const symbols = [
    ["🦋", "Butterfly"], ["🦁", "Lion"], ["🐸", "Frog"], ["🦊", "Fox"],
    ["🐼", "Panda"], ["🦄", "Unicorn"], ["🌈", "Rainbow"], ["⭐", "Star"],
    ["🐙", "Octopus"], ["🚀", "Rocket"], ["🍎", "Apple"], ["🐳", "Whale"],
    ["🍕", "Pizza"], ["🐝", "Bee"], ["⚽", "Soccer ball"], ["🎈", "Balloon"],
    ["🌻", "Sunflower"], ["🐢", "Turtle"],
  ];
  const byId = (id) => document.getElementById(id);
  const welcome = byId("welcome");
  const game = byId("game");
  const result = byId("result");
  const board = byId("board");
  const feedback = byId("feedback");
  const clock = byId("clock");

  const sizes = document.querySelectorAll(".board-sizes button");
  let size = 4;
  let pairCount;
  let open = [];
  let pairs = 0;
  let moves = 0;
  let timed = false;
  let deadline = 0;
  let interval = null;
  let reveal = null;
  let phase = "menu";

  function stopTimers() {
    clearTimeout(reveal);
    clearInterval(interval);
    reveal = interval = null;
  }

  function show(view) {
    document.querySelector(".olt-back-bar a").hidden = view !== welcome;
    byId("menu").hidden = view === welcome;
    for (const section of [welcome, game, result]) section.hidden = section !== view;
  }

  function menu() {
    stopTimers();
    phase = "menu";
    location.replace("./");
  }

  function shuffle() {
    const faces = symbols.slice(0, pairCount);
    const deck = [...faces, ...faces];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function score() {
    byId("pairs").textContent = `${pairs} / ${pairCount}`;
    byId("moves").textContent = moves;
  }

  function setCard(card, state) {
    card.state = state;
    card.button.dataset.state = state;
    card.glyph.textContent = state === "down" ? "✿" : card.emoji;
    const label = state === "down" ? "face down" : `${card.name}${state === "matched" ? ", matched" : ""}`;
    card.button.setAttribute("aria-label", `Card ${card.position}: ${label}`);
    card.button.setAttribute("aria-disabled", String(state === "matched"));
  }

  function startingCards() {
    return shuffle().map(([emoji, name], index) => {
      const button = document.createElement("button");
      const glyph = document.createElement("span");
      glyph.setAttribute("aria-hidden", "true");
      button.className = "card";
      button.type = "button";
      button.append(glyph);
      const card = { emoji, name, position: index + 1, button, glyph };
      setCard(card, "down");
      button.addEventListener("click", () => flip(card));
      return card;
    });
  }

  function finish(won) {
    stopTimers();
    phase = "result";
    byId("result-icon").textContent = won ? "🏆" : "⏰";
    byId("result-title").textContent = won ? "You found every pair!" : "Time’s up!";
    byId("result-summary").textContent = won
      ? `Amazing memory! You finished in ${moves} moves.`
      : `You found ${pairs} of ${pairCount} pairs. Try again whenever you like!`;
    show(result);
    byId("result-title").focus();
  }

  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    if (seconds === 0) finish(false);
  }

  function start(challenge) {
    stopTimers();
    timed = challenge;
    phase = "playing";
    open = [];
    pairCount = Math.floor(size * size / 2);
    pairs = moves = 0;
    feedback.textContent = "";
    score();
    byId("clock-field").hidden = !timed;
    board.style.setProperty("--size", size);
    const tiles = startingCards().map((card) => card.button);
    if (size === 5) {
      const center = document.createElement("span");
      center.className = "free-space";
      center.textContent = "Free";
      tiles.splice(pairCount, 0, center);
    }
    board.replaceChildren(...tiles);
    show(game);
    if (!document.activeElement.matches(".board-sizes button")) byId("game-title").focus();
    if (timed) {
      deadline = Date.now() + 5 * 60 * 1000;
      tick();
      interval = setInterval(tick, 250);
    }
  }

  function flip(card) {
    if (phase !== "playing" || open.length === 2 || card.state !== "down") return;
    if (timed && Date.now() >= deadline) {
      tick();
      return;
    }
    setCard(card, "up");
    open.push(card);
    if (open.length === 1) {
      feedback.textContent = `${card.name}! Pick another card.`;
      return;
    }

    moves++;
    score();
    const [first, second] = open;
    if (first.name === second.name) {
      setCard(first, "matched");
      setCard(second, "matched");
      open = [];
      pairs++;
      score();
      if (pairs === pairCount) finish(true);
      else feedback.textContent = `Match! ${pairs} of ${pairCount} pairs.`;
    } else {
      feedback.textContent = `${first.name} and ${second.name}. Try again!`;
      reveal = setTimeout(() => {
        setCard(first, "down");
        setCard(second, "down");
        open = [];
        reveal = null;
      }, 900);
    }
  }

  for (const button of sizes) {
    button.addEventListener("click", () => {
      if (size === Number(button.dataset.size)) return;
      size = Number(button.dataset.size);
      for (const option of sizes) option.setAttribute("aria-pressed", String(option === button));
      start(timed);
      feedback.textContent = `New round! Find ${pairCount} pairs.`;
    });
  }
  byId("again").addEventListener("click", () => start(timed));
  byId("menu").addEventListener("click", menu);

  const mode = new URLSearchParams(location.search).get("mode");
  if (mode === "free" || mode === "timed") start(mode === "timed");
})();
