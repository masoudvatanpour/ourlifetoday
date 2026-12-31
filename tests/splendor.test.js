import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, GEMS, NOBLES, cardsByTier } from '../src/games/splendor/cards.js';
import {
  HAND_LIMIT,
  applyAction,
  bankFor,
  canAfford,
  createGame,
  legalActions,
  paymentFor,
  prestigeOf,
  packBroadcast,
  payloadHexLength,
  unpackBroadcast,
  viewFor,
} from '../src/games/splendor/engine.js';
import { chooseAction, playTurn } from '../src/games/splendor/ai.js';
import { readFileSync } from 'node:fs';

function give(state, seat, tokens) {
  Object.assign(state.players[seat].tokens, tokens);
}

function forceCard(state, card) {
  state.market[card.tier][0] = card;
}

test('official deck has 90 cards, 40/30/20 tiers, five bonuses and 0–5 prestige', () => {
  assert.equal(CARDS.length, 90);
  assert.equal(cardsByTier(1).length, 40);
  assert.equal(cardsByTier(2).length, 30);
  assert.equal(cardsByTier(3).length, 20);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, 90);
  for (const card of CARDS) {
    assert.ok(GEMS.includes(card.bonus), card.id);
    assert.ok(card.points >= 0 && card.points <= 5);
    const cost = GEMS.reduce((n, g) => n + card.cost[g], 0);
    assert.ok(cost >= 3 && cost <= 14, card.id + ' cost ' + cost);
  }
  for (const bonus of GEMS) {
    assert.equal(CARDS.filter((c) => c.bonus === bonus).length, 18);
  }
  assert.equal(CARDS.filter((c) => c.tier === 1 && c.points === 1).length, 5);
  assert.equal(CARDS.filter((c) => c.tier === 3 && c.points === 5).length, 5);
});

test('ten official nobles each score 3 and use 4+4 or 3+3+3 bonuses', () => {
  assert.equal(NOBLES.length, 10);
  for (const noble of NOBLES) {
    assert.equal(noble.points, 3);
    const values = GEMS.map((g) => noble.need[g]).filter(Boolean).sort();
    assert.ok(
      (values.length === 2 && values[0] === 4 && values[1] === 4) ||
        (values.length === 3 && values.every((n) => n === 3)),
    );
  }
});

test('bank scales with player count and always keeps 5 gold', () => {
  assert.deepEqual(bankFor(2), { diamond: 4, sapphire: 4, emerald: 4, ruby: 4, onyx: 4, gold: 5 });
  assert.deepEqual(bankFor(3), { diamond: 5, sapphire: 5, emerald: 5, ruby: 5, onyx: 5, gold: 5 });
  assert.deepEqual(bankFor(4), { diamond: 7, sapphire: 7, emerald: 7, ruby: 7, onyx: 7, gold: 5 });
  for (const n of [2, 3, 4]) {
    const g = createGame({ playerCount: n, seed: 7 });
    assert.equal(g.players.length, n);
    assert.equal(g.nobles.length, n + 1);
    assert.deepEqual(g.bank, bankFor(n));
    for (const tier of [1, 2, 3]) {
      assert.equal(g.market[tier].filter(Boolean).length, 4);
      assert.equal(g.decks[tier].length, (tier === 1 ? 40 : tier === 2 ? 30 : 20) - 4);
    }
  }
});

test('take 3 different colors, take 2 matching, and illegal gem grabs are rejected', () => {
  let g = createGame({ playerCount: 2, seed: 3 });
  assert.equal(applyAction(g, { type: 'take3', colors: ['diamond', 'diamond', 'ruby'] }).ok, false);
  assert.equal(applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire'] }).ok, false);
  assert.equal(applyAction(g, { type: 'take2', color: 'gold' }).ok, false);
  const two = applyAction(g, { type: 'take2', color: 'ruby' });
  assert.equal(two.ok, true);
  assert.equal(two.state.players[0].tokens.ruby, 2);
  assert.equal(two.state.bank.ruby, 2);
  g = two.state;
  const three = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'emerald'] });
  assert.equal(three.ok, true);
  assert.equal(three.state.turn, 0);
  assert.equal(three.state.players[1].tokens.diamond, 1);

  g = createGame({ playerCount: 4, seed: 4 });
  g.bank.diamond = 3;
  assert.equal(applyAction(g, { type: 'take2', color: 'diamond' }).ok, false);
  g.bank = { diamond: 1, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 5 };
  const few = applyAction(g, { type: 'take3', colors: ['diamond'] });
  assert.equal(few.ok, true);
  assert.equal(few.state.players[0].tokens.diamond, 1);
});

test('reserve takes gold when available, stays legal at 0 gold, caps at 3, and refills the market', () => {
  let g = createGame({ playerCount: 2, seed: 11 });
  const face = g.market[1][0];
  const reserved = applyAction(g, { type: 'reserve', source: 'market', cardId: face.id });
  assert.equal(reserved.ok, true);
  assert.equal(reserved.state.players[0].reserved[0].id, face.id);
  assert.equal(reserved.state.players[0].tokens.gold, 1);
  assert.equal(reserved.state.bank.gold, 4);
  assert.ok(reserved.state.market[1][0]);
  assert.notEqual(reserved.state.market[1][0].id, face.id);

  g = reserved.state;
  g.bank.gold = 0;
  const blind = applyAction(g, { type: 'reserve', source: 'deck', tier: 3 });
  assert.equal(blind.ok, true);
  assert.equal(blind.state.players[1].tokens.gold, 0);
  assert.equal(blind.state.players[1].reserved.length, 1);
  assert.equal(blind.state.players[1].reserved[0].hidden, true);

  g = createGame({ playerCount: 2, seed: 12 });
  for (let i = 0; i < 3; i++) {
    const step = applyAction(g, { type: 'reserve', source: 'deck', tier: 1 });
    assert.equal(step.ok, true);
    g = step.state;
    const other = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'emerald'] });
    assert.equal(other.ok, true);
    g = other.state;
  }
  assert.equal(g.players[0].reserved.length, 3);
  assert.equal(applyAction(g, { type: 'reserve', source: 'deck', tier: 2 }).ok, false);
});

test('buy uses bonuses, colored tokens and minimal gold, then returns payment to the bank', () => {
  const g = createGame({ playerCount: 2, seed: 5 });
  const card = {
    id: 'test-buy',
    tier: 1,
    bonus: 'ruby',
    points: 1,
    cost: { diamond: 2, sapphire: 1, emerald: 0, ruby: 0, onyx: 0 },
  };
  forceCard(g, card);
  g.players[0].cards.push({
    id: 'bonus-d',
    tier: 1,
    bonus: 'diamond',
    points: 0,
    cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
  });
  give(g, 0, { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 2 });
  const pay = paymentFor(g.players[0], card);
  assert.deepEqual(pay, { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 2 });
  const bought = applyAction(g, { type: 'buy', source: 'market', cardId: card.id });
  assert.equal(bought.ok, true);
  assert.equal(bought.state.players[0].cards.at(-1).id, card.id);
  assert.equal(bought.state.players[0].tokens.gold, 0);
  assert.equal(bought.state.bank.gold, 7);
  assert.equal(prestigeOf(bought.state.players[0]), 1);
  assert.equal(canAfford(bought.state.players[1], card), false);

  const poor = createGame({ playerCount: 2, seed: 5 });
  forceCard(poor, card);
  assert.equal(applyAction(poor, { type: 'buy', source: 'market', cardId: card.id }).ok, false);
});

test('buy from reserve and reject buying an opponent reserved card', () => {
  let g = createGame({ playerCount: 2, seed: 9 });
  const face = g.market[1][0];
  g = applyAction(g, { type: 'reserve', source: 'market', cardId: face.id }).state;
  g = applyAction(g, { type: 'take3', colors: GEMS.filter((gem) => g.bank[gem] > 0).slice(0, 3) }).state;
  const reserved = g.players[0].reserved[0];
  give(g, 0, { diamond: 5, sapphire: 5, emerald: 5, ruby: 5, onyx: 5, gold: 5 });
  assert.equal(applyAction(g, { type: 'buy', source: 'reserved', cardId: reserved.id }).ok, true);
  const other = createGame({ playerCount: 2, seed: 9 });
  const taken = applyAction(other, { type: 'reserve', source: 'market', cardId: other.market[2][0].id }).state;
  assert.equal(applyAction(taken, { type: 'buy', source: 'reserved', cardId: taken.players[0].reserved[0].id }).ok, false);
});

test('holding more than 10 tokens forces a discard back to 10', () => {
  const g = createGame({ playerCount: 2, seed: 2 });
  give(g, 0, { diamond: 2, sapphire: 2, emerald: 2, ruby: 2, onyx: 0, gold: 0 });
  const over = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'onyx'] });
  assert.equal(over.ok, true);
  assert.equal(over.state.phase, 'discard');
  assert.equal(applyAction(over.state, { type: 'take3', colors: ['emerald', 'ruby', 'onyx'] }).ok, false);
  assert.equal(applyAction(over.state, { type: 'discard', tokens: { diamond: 2 } }).ok, false);
  const ok = applyAction(over.state, { type: 'discard', tokens: { onyx: 1 } });
  assert.equal(ok.ok, true);
  assert.equal(ok.state.players[0].tokens.diamond + ok.state.players[0].tokens.sapphire + ok.state.players[0].tokens.emerald + ok.state.players[0].tokens.ruby + ok.state.players[0].tokens.onyx + ok.state.players[0].tokens.gold, HAND_LIMIT);
  assert.equal(ok.state.phase, 'act');
  assert.equal(ok.state.turn, 1);
});

test('a single qualifying noble visits automatically; two nobles require a choice', () => {
  const g = createGame({ playerCount: 2, seed: 1 });
  g.nobles = [
    { id: 'n0', points: 3, need: { diamond: 4, sapphire: 4, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'n5', points: 3, need: { diamond: 3, sapphire: 3, emerald: 3, ruby: 0, onyx: 0 } },
  ];
  g.players[0].cards = Array.from({ length: 4 }, (_, i) => ({
    id: 'd' + i,
    tier: 1,
    bonus: 'diamond',
    points: 0,
    cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
  })).concat(
    Array.from({ length: 4 }, (_, i) => ({
      id: 's' + i,
      tier: 1,
      bonus: 'sapphire',
      points: 0,
      cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
    })),
  );
  const auto = applyAction(g, { type: 'take3', colors: ['emerald', 'ruby', 'onyx'] });
  assert.equal(auto.ok, true);
  assert.equal(auto.state.players[0].nobles.length, 1);
  assert.equal(auto.state.players[0].nobles[0].id, 'n0');
  assert.equal(prestigeOf(auto.state.players[0]), 3);

  const multi = createGame({ playerCount: 2, seed: 1 });
  multi.nobles = [
    { id: 'n0', points: 3, need: { diamond: 3, sapphire: 3, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'n4', points: 3, need: { diamond: 3, sapphire: 0, emerald: 0, ruby: 0, onyx: 3 } },
  ];
  multi.players[0].cards = ['diamond', 'diamond', 'diamond', 'sapphire', 'sapphire', 'sapphire', 'onyx', 'onyx', 'onyx'].map(
    (bonus, i) => ({
      id: 'b' + i,
      tier: 1,
      bonus,
      points: 0,
      cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
    }),
  );
  const wait = applyAction(multi, { type: 'take3', colors: ['emerald', 'ruby', 'onyx'] });
  assert.equal(wait.state.phase, 'noble');
  assert.deepEqual(wait.state.pendingNobles.sort(), ['n0', 'n4']);
  assert.equal(applyAction(wait.state, { type: 'noble', id: 'n5' }).ok, false);
  const pick = applyAction(wait.state, { type: 'noble', id: 'n4' });
  assert.equal(pick.ok, true);
  assert.equal(pick.state.players[0].nobles[0].id, 'n4');
  assert.equal(pick.state.nobles.some((n) => n.id === 'n0'), true);
  assert.equal(pick.state.turn, 1);
});

test('15 prestige starts the final round so every player finishes the same number of turns', () => {
  let g = createGame({ playerCount: 3, seed: 8 });
  g.players[0].cards = [
    { id: 'p15', tier: 3, bonus: 'diamond', points: 15, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  const first = applyAction(g, { type: 'take3', colors: ['sapphire', 'emerald', 'ruby'] });
  assert.equal(first.ok, true);
  assert.equal(first.state.finalRound, true);
  assert.equal(first.state.phase, 'act');
  assert.equal(first.state.turn, 1);
  g = applyAction(first.state, { type: 'take3', colors: ['diamond', 'emerald', 'onyx'] }).state;
  assert.equal(g.phase, 'act');
  g = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'onyx'] }).state;
  assert.equal(g.phase, 'over');
  assert.deepEqual(g.players.map((p) => p.turns), [1, 1, 1]);
  assert.deepEqual(g.winners, [0]);
});

test('tiebreaker prefers fewest development cards and can share a victory', () => {
  let g = createGame({ playerCount: 2, seed: 6 });
  g.players[0].cards = [
    { id: 'a', tier: 3, bonus: 'ruby', points: 8, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'b', tier: 3, bonus: 'onyx', points: 7, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  g.players[1].cards = [
    { id: 'c', tier: 3, bonus: 'diamond', points: 5, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'd', tier: 3, bonus: 'sapphire', points: 5, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'e', tier: 3, bonus: 'emerald', points: 5, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  g = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'emerald'] }).state;
  g = applyAction(g, { type: 'take3', colors: ['ruby', 'onyx', 'diamond'] }).state;
  assert.equal(g.phase, 'over');
  assert.deepEqual(g.winners, [0]);

  g = createGame({ playerCount: 2, seed: 6 });
  g.players[0].cards = [
    { id: 'a', tier: 3, bonus: 'ruby', points: 15, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  g.players[1].cards = [
    { id: 'c', tier: 3, bonus: 'diamond', points: 15, cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  g = applyAction(g, { type: 'take3', colors: ['diamond', 'sapphire', 'emerald'] }).state;
  g = applyAction(g, { type: 'take3', colors: ['ruby', 'onyx', 'diamond'] }).state;
  assert.equal(g.winners.length, 2);
  assert.match(g.result, /Shared victory/);
});

test('hidden view conceals decks and opponent reserved cards', () => {
  let g = createGame({ playerCount: 2, seed: 13 });
  g = applyAction(g, { type: 'reserve', source: 'deck', tier: 2 }).state;
  const view = viewFor(g, 1);
  assert.equal(view.decks[1].every((c) => c.hidden), true);
  assert.equal(view.players[0].reserved[0].hidden, true);
  assert.equal(view.players[0].reserved[0].cost, undefined);
  assert.equal(view.players[0].reserved[0].id, undefined);
  const own = viewFor(g, 0);
  assert.equal(own.players[0].reserved[0].hidden, false);
  assert.ok(own.players[0].reserved[0].cost);
  assert.ok(own.players[0].reserved[0].id);
});

test('AI only plays legal moves and finishes full 2–4 player games', () => {
  for (const n of [2, 3, 4]) {
    let g = createGame({
      playerCount: n,
      seed: 20 + n,
      seats: Array(n).fill('ai'),
      names: Array.from({ length: n }, (_, i) => 'AI ' + (i + 1)),
    });
    for (let step = 0; step < 400 && g.phase !== 'over'; step++) {
      const action = chooseAction(g);
      assert.ok(action, 'AI produced a move at step ' + step);
      if (g.phase === 'act') {
        const legal = legalActions(g);
        const match = legal.some((m) => JSON.stringify(m) === JSON.stringify(action) || sameMove(m, action));
        assert.ok(match, 'illegal AI action ' + JSON.stringify(action));
      }
      const next = applyAction(g, action);
      assert.equal(next.ok, true, next.error);
      g = next.state;
    }
    assert.equal(g.phase, 'over', n + 'p AI game finished');
    assert.ok(g.winners.length >= 1);
    assert.ok(g.players.every((p) => p.turns === g.players[0].turns));
  }
});

test('playTurn completes an AI seat through discard and noble phases', () => {
  let g = createGame({ playerCount: 2, seed: 21, seats: ['ai', 'human'] });
  const turn = playTurn(g);
  assert.equal(turn.ok, true);
  assert.equal(turn.state.turn, 1);
});

test('owner can inspect and buy a deck-reserved card, and AI buys its own blind reserve', () => {
  let g = createGame({ playerCount: 2, seed: 31, seats: ['human', 'ai'] });
  g = applyAction(g, { type: 'reserve', source: 'deck', tier: 1 }).state;
  const own = viewFor(g, 0);
  assert.equal(own.players[0].reserved[0].hidden, false);
  assert.ok(own.players[0].reserved[0].cost);
  const reserved = g.players[0].reserved[0];
  g.turn = 0;
  g.phase = 'act';
  give(g, 0, { diamond: 7, sapphire: 7, emerald: 7, ruby: 7, onyx: 7, gold: 5 });
  const bought = applyAction(g, { type: 'buy', source: 'reserved', cardId: reserved.id });
  assert.equal(bought.ok, true, bought.error);
  assert.equal(bought.state.players[0].cards.at(-1).id, reserved.id);

  let ai = createGame({ playerCount: 2, seed: 32, seats: ['ai', 'human'] });
  ai = applyAction(ai, { type: 'reserve', source: 'deck', tier: 1 }).state;
  ai.turn = 0;
  ai.phase = 'act';
  give(ai, 0, { diamond: 7, sapphire: 7, emerald: 7, ruby: 7, onyx: 7, gold: 5 });
  for (const tier of [1, 2, 3]) ai.market[tier] = [null, null, null, null];
  const move = chooseAction(ai);
  assert.equal(move.type, 'buy');
  assert.equal(move.source, 'reserved');
  assert.equal(applyAction(ai, move).ok, true);
});

test('host Start match closes the room sheet before the table opens', () => {
  const play = readFileSync(new URL('../src/games/splendor/play.js', import.meta.url), 'utf8');
  assert.match(play, /'Start match'[\s\S]*closeSheet\(\);[\s\S]*startLocal\(/);
  assert.match(play, /function startLocal[\s\S]*closeSheet\(\);/);
});

test('buy log survives a single automatic noble visit', () => {
  const g = createGame({ playerCount: 2, seed: 33 });
  g.nobles = [{ id: 'n0', points: 3, need: { diamond: 1, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } }];
  const card = {
    id: 'noble-buy',
    tier: 1,
    bonus: 'diamond',
    points: 0,
    cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
  };
  forceCard(g, card);
  const next = applyAction(g, { type: 'buy', source: 'market', cardId: card.id });
  assert.equal(next.ok, true);
  assert.equal(next.state.players[0].nobles[0].id, 'n0');
  assert.equal(next.state.log.some((e) => e.type === 'buy' && e.card === card.id), true);
  assert.equal(next.state.log.some((e) => e.type === 'noble' && e.id === 'n0'), true);

  const multi = createGame({ playerCount: 2, seed: 34 });
  multi.nobles = [
    { id: 'n0', points: 3, need: { diamond: 1, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
    { id: 'n4', points: 3, need: { diamond: 1, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } },
  ];
  forceCard(multi, card);
  const waiting = applyAction(multi, { type: 'buy', source: 'market', cardId: card.id });
  assert.equal(waiting.state.phase, 'noble');
  const chosen = applyAction(waiting.state, { type: 'noble', id: 'n0' });
  assert.equal(chosen.state.log.filter((e) => e.type === 'buy' && e.card === card.id).length, 1);
  assert.equal(chosen.state.log.some((e) => e.type === 'noble' && e.id === 'n0'), true);
});

test('two consecutive buys still log the second buy when it triggers an automatic noble', () => {
  const g = createGame({ playerCount: 2, seed: 35 });
  g.nobles = [{ id: 'n0', points: 3, need: { diamond: 2, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 } }];
  const first = {
    id: 'buy-one',
    tier: 1,
    bonus: 'diamond',
    points: 0,
    cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
  };
  const second = {
    id: 'buy-two',
    tier: 1,
    bonus: 'diamond',
    points: 0,
    cost: { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 },
  };
  forceCard(g, first);
  const boughtFirst = applyAction(g, { type: 'buy', source: 'market', cardId: first.id });
  assert.equal(boughtFirst.ok, true, boughtFirst.error);
  assert.equal(boughtFirst.state.players[0].nobles.length, 0);
  assert.equal(boughtFirst.state.log.filter((e) => e.type === 'buy').length, 1);

  const opponent = applyAction(boughtFirst.state, { type: 'take3', colors: ['sapphire', 'emerald', 'ruby'] });
  assert.equal(opponent.ok, true, opponent.error);
  forceCard(opponent.state, second);
  const boughtSecond = applyAction(opponent.state, { type: 'buy', source: 'market', cardId: second.id });
  assert.equal(boughtSecond.ok, true, boughtSecond.error);
  assert.equal(boughtSecond.state.players[0].nobles[0].id, 'n0');
  assert.equal(boughtSecond.state.log.filter((e) => e.type === 'buy' && e.card === first.id).length, 1);
  assert.equal(boughtSecond.state.log.filter((e) => e.type === 'buy' && e.card === second.id).length, 1);
  assert.equal(boughtSecond.state.log.some((e) => e.type === 'noble' && e.id === 'n0'), true);
});

test('compact 4-player late-game broadcast stays under the relay cap and reconstructs seat views', () => {
  let g = createGame({
    playerCount: 4,
    seed: 44,
    seats: ['human', 'human', 'ai', 'ai'],
    names: ['A', 'B', 'C', 'D'],
  });
  g = applyAction(g, { type: 'reserve', source: 'deck', tier: 2 }).state;
  g = applyAction(g, { type: 'reserve', source: 'deck', tier: 3 }).state;
  let turns = 0;
  while (g.phase !== 'over' && turns < 240) {
    const action = chooseAction(g);
    const next = applyAction(g, action);
    assert.equal(next.ok, true, next.error);
    g = next.state;
    turns++;
    if (turns >= 20) {
      const packet = packBroadcast(g);
      assert.ok(payloadHexLength(packet) < 48000, 'payload hex ' + payloadHexLength(packet));
      const view = unpackBroadcast(packet, 0);
      assert.equal(view.players[0].reserved.every((c) => !c.hidden && c.cost && c.id), true);
      for (let seat = 1; seat < 4; seat++) {
        for (const card of view.players[seat].reserved) {
          assert.equal(card.hidden, true);
          assert.equal(card.id, undefined);
          assert.equal(card.cost, undefined);
        }
      }
    }
  }
  assert.ok(turns >= 20);
  assert.equal(g.phase, 'over');
});

function sameMove(a, b) {
  if (a.type !== b.type) return false;
  if (a.type === 'take3') return a.colors.slice().sort().join() === b.colors.slice().sort().join();
  if (a.type === 'take2') return a.color === b.color;
  if (a.type === 'reserve') return a.source === b.source && (a.cardId ? a.cardId === b.cardId : a.tier === b.tier);
  if (a.type === 'buy') return a.cardId === b.cardId && a.source === b.source;
  if (a.type === 'noble') return a.id === b.id;
  return false;
}
