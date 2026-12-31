/** Deterministic Splendor rules. No DOM, no network. Host and tests share this module. */
import {
  CARDS,
  GEMS,
  GOLD,
  NOBLES,
  TOKENS,
  cardById,
  clone,
  emptyGems,
  emptyTokens,
  nobleById,
  tokenTotal,
} from './cards.js';

export { CARDS, GEMS, GOLD, NOBLES, TOKENS, cardById, nobleById };
export { emptyGems, emptyTokens, tokenTotal } from './cards.js';

export const MAX_RESERVED = 3;
export const HAND_LIMIT = 10;
export const WIN_PRESTIGE = 15;

export function bankFor(playerCount) {
  const gems = playerCount === 2 ? 4 : playerCount === 3 ? 5 : 7;
  return { diamond: gems, sapphire: gems, emerald: gems, ruby: gems, onyx: gems, gold: 5 };
}

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function bonusesOf(player) {
  const b = emptyGems();
  for (const card of player.cards) b[card.bonus]++;
  return b;
}

export function prestigeOf(player) {
  return player.cards.reduce((n, c) => n + c.points, 0) + player.nobles.reduce((n, t) => n + t.points, 0);
}

export function paymentFor(player, card) {
  const bonus = bonusesOf(player);
  const pay = emptyTokens();
  let gold = 0;
  for (const gem of GEMS) {
    const need = Math.max(0, card.cost[gem] - bonus[gem]);
    const use = Math.min(need, player.tokens[gem]);
    pay[gem] = use;
    gold += need - use;
  }
  pay.gold = gold;
  return gold <= player.tokens.gold ? pay : null;
}

export function canAfford(player, card) {
  return !!card && paymentFor(player, card) !== null;
}

function availableColors(bank) {
  return GEMS.filter((g) => bank[g] > 0);
}

function refill(state, tier, slot) {
  const deck = state.decks[tier];
  state.market[tier][slot] = deck.length ? deck.pop() : null;
}

function findMarket(state, cardId) {
  for (const tier of [1, 2, 3]) {
    const index = state.market[tier].findIndex((c) => c && c.id === cardId);
    if (index >= 0) return { tier, index, card: state.market[tier][index] };
  }
  return null;
}

function qualifyingNobles(state, player) {
  const bonus = bonusesOf(player);
  return state.nobles.filter((n) => GEMS.every((g) => bonus[g] >= n.need[g]));
}

function finishTurn(state) {
  const player = state.players[state.turn];
  player.turns++;
  const scored = prestigeOf(player);
  if (!state.finalRound && scored >= WIN_PRESTIGE) {
    state.finalRound = true;
    state.closer = state.turn;
  }
  const next = (state.turn + 1) % state.players.length;
  if (state.finalRound && next === 0) {
    endGame(state);
    return;
  }
  state.turn = next;
  state.phase = 'act';
  state.pendingNobles = [];
}

function endGame(state) {
  state.phase = 'over';
  state.turn = -1;
  const ranked = state.players
    .map((p, i) => ({ i, prestige: prestigeOf(p), cards: p.cards.length }))
    .sort((a, b) => b.prestige - a.prestige || a.cards - b.cards);
  const best = ranked[0];
  state.winners = ranked.filter((r) => r.prestige === best.prestige && r.cards === best.cards).map((r) => r.i);
  state.result =
    state.winners.length > 1
      ? 'Shared victory · ' + state.winners.map((i) => state.players[i].name).join(' & ')
      : state.players[state.winners[0]].name + ' wins · ' + best.prestige + ' prestige';
}

function afterGain(state) {
  const player = state.players[state.turn];
  if (tokenTotal(player.tokens) > HAND_LIMIT) {
    state.phase = 'discard';
    return;
  }
  afterDiscard(state);
}

function afterDiscard(state) {
  const player = state.players[state.turn];
  const nobles = qualifyingNobles(state, player);
  if (nobles.length === 1) {
    takeNoble(state, nobles[0].id);
    return;
  }
  if (nobles.length > 1) {
    state.phase = 'noble';
    state.pendingNobles = nobles.map((n) => n.id);
    return;
  }
  finishTurn(state);
}

function takeNoble(state, id) {
  const i = state.nobles.findIndex((n) => n.id === id);
  if (i < 0) return 'That noble is not available.';
  const [noble] = state.nobles.splice(i, 1);
  state.players[state.turn].nobles.push(noble);
  state.pendingNobles = [];
  if (state.last?.type === 'buy' && !state.loggedBuy) {
    state.log.push(state.last);
    state.loggedBuy = true;
  }
  state.last = { type: 'noble', id, player: state.turn };
  finishTurn(state);
  return null;
}

function payAndTake(state, player, card, from) {
  const pay = paymentFor(player, card);
  if (!pay) return 'You cannot afford that card.';
  for (const token of TOKENS) {
    player.tokens[token] -= pay[token];
    state.bank[token] += pay[token];
  }
  player.cards.push(card);
  state.last = { type: 'buy', card: card.id, from, pay, player: state.turn };
  state.loggedBuy = false;
  afterDiscard(state);
  return null;
}

export function createGame({ playerCount = 2, seed = 1, names, seats } = {}) {
  const n = Math.min(4, Math.max(2, playerCount | 0));
  const rand = rng(seed);
  const decks = {
    1: shuffle(
      CARDS.filter((c) => c.tier === 1),
      rand,
    ),
    2: shuffle(
      CARDS.filter((c) => c.tier === 2),
      rand,
    ),
    3: shuffle(
      CARDS.filter((c) => c.tier === 3),
      rand,
    ),
  };
  const market = { 1: [], 2: [], 3: [] };
  for (const tier of [1, 2, 3]) {
    for (let i = 0; i < 4; i++) market[tier].push(decks[tier].pop() || null);
  }
  const nobles = shuffle(NOBLES, rand).slice(0, n + 1);
  const players = Array.from({ length: n }, (_, i) => ({
    name: names?.[i] || 'Player ' + (i + 1),
    seat: seats?.[i] || 'human',
    tokens: emptyTokens(),
    cards: [],
    reserved: [],
    nobles: [],
    turns: 0,
  }));
  return {
    seed,
    playerCount: n,
    players,
    bank: bankFor(n),
    decks,
    market,
    nobles,
    turn: 0,
    phase: 'act',
    pendingNobles: [],
    finalRound: false,
    closer: -1,
    winners: [],
    result: '',
    last: null,
    log: [],
    loggedBuy: false,
    seq: 0,
  };
}

export function cloneGame(state) {
  return clone(state);
}

function fail(error) {
  return { ok: false, error };
}

function succeed(next) {
  next.seq = (next.seq || 0) + 1;
  return { ok: true, state: next };
}

export function applyAction(state, action) {
  if (!state || state.phase === 'over') return fail('The game is over.');
  if (!action || typeof action !== 'object') return fail('Missing action.');
  const next = clone(state);
  const player = next.players[next.turn];
  if (!player) return fail('No active player.');

  if (next.phase === 'discard') {
    if (action.type !== 'discard') return fail('Return tokens until you hold 10.');
    const give = action.tokens || {};
    let returned = 0;
    for (const token of TOKENS) {
      const n = give[token] | 0;
      if (n < 0 || n > player.tokens[token]) return fail('You cannot return tokens you do not hold.');
      returned += n;
    }
    if (tokenTotal(player.tokens) - returned !== HAND_LIMIT)
      return fail('Return tokens until you hold exactly 10.');
    for (const token of TOKENS) {
      const n = give[token] | 0;
      player.tokens[token] -= n;
      next.bank[token] += n;
    }
    next.last = { type: 'discard', tokens: { ...emptyTokens(), ...give }, player: next.turn };
    afterDiscard(next);
    next.log.push(next.last);
    return succeed(next);
  }

  if (next.phase === 'noble') {
    if (action.type !== 'noble') return fail('Choose a noble.');
    if (!next.pendingNobles.includes(action.id)) return fail('That noble is not visiting.');
    const err = takeNoble(next, action.id);
    if (err) return fail(err);
    next.log.push(next.last);
    return succeed(next);
  }

  if (next.phase !== 'act') return fail('Wait for the current step to finish.');

  if (action.type === 'take3') {
    const colors = [...new Set(action.colors || [])];
    if (colors.some((c) => !GEMS.includes(c))) return fail('Choose gem colors only.');
    const avail = availableColors(next.bank);
    const need = Math.min(3, avail.length);
    if (need === 0) return fail('No gem tokens remain.');
    if (colors.length !== need) return fail('Take ' + need + ' different gem color' + (need === 1 ? '' : 's') + '.');
    if (colors.some((c) => next.bank[c] < 1)) return fail('That color is gone from the bank.');
    for (const c of colors) {
      next.bank[c]--;
      player.tokens[c]++;
    }
    next.last = { type: 'take3', colors, player: next.turn };
    afterGain(next);
    next.log.push(next.last);
    return succeed(next);
  }

  if (action.type === 'take2') {
    const color = action.color;
    if (!GEMS.includes(color)) return fail('Choose a gem color.');
    if (next.bank[color] < 4) return fail('Need at least 4 tokens of that color.');
    next.bank[color] -= 2;
    player.tokens[color] += 2;
    next.last = { type: 'take2', color, player: next.turn };
    afterGain(next);
    next.log.push(next.last);
    return succeed(next);
  }

  if (action.type === 'reserve') {
    if (player.reserved.length >= MAX_RESERVED) return fail('You already hold 3 reserved cards.');
    let card = null;
    if (action.source === 'deck') {
      const tier = action.tier | 0;
      if (![1, 2, 3].includes(tier) || !next.decks[tier].length) return fail('That deck is empty.');
      card = next.decks[tier].pop();
      card = { ...card, hidden: true };
    } else if (action.source === 'market') {
      const found = action.cardId ? findMarket(next, action.cardId) : null;
      const tier = found ? found.tier : action.tier | 0;
      const index = found ? found.index : action.index | 0;
      card = next.market[tier]?.[index];
      if (!card) return fail('That card is not in the market.');
      refill(next, tier, index);
    } else return fail('Reserve a market card or a deck.');
    player.reserved.push(card);
    let gold = 0;
    if (next.bank.gold > 0) {
      next.bank.gold--;
      player.tokens.gold++;
      gold = 1;
    }
    next.last = { type: 'reserve', card: card.id, source: action.source, gold, player: next.turn };
    afterGain(next);
    next.log.push(next.last);
    return succeed(next);
  }

  if (action.type === 'buy') {
    if (action.source === 'reserved') {
      const index = player.reserved.findIndex((c) => c.id === action.cardId);
      if (index < 0) return fail('That reserved card is not yours.');
      const [card] = player.reserved.splice(index, 1);
      const err = payAndTake(next, player, card, 'reserved');
      if (err) {
        player.reserved.splice(index, 0, card);
        return fail(err);
      }
      next.log.push(next.last);
      if (next.last?.type === 'buy') next.loggedBuy = true;
      return succeed(next);
    }
    const found = action.cardId
      ? findMarket(next, action.cardId)
      : next.market[action.tier]
        ? { tier: action.tier, index: action.index, card: next.market[action.tier][action.index] }
        : null;
    if (!found?.card) return fail('That card is not in the market.');
    const card = found.card;
    next.market[found.tier][found.index] = null;
    const err = payAndTake(next, player, card, 'market');
    if (err) {
      next.market[found.tier][found.index] = card;
      return fail(err);
    }
    refill(next, found.tier, found.index);
    next.log.push(next.last);
    if (next.last?.type === 'buy') next.loggedBuy = true;
    return succeed(next);
  }

  return fail('Unknown action.');
}

export function legalActions(state) {
  if (!state || state.phase === 'over') return [];
  const player = state.players[state.turn];
  if (state.phase === 'discard') {
    const extra = tokenTotal(player.tokens) - HAND_LIMIT;
    return extra > 0 ? [{ type: 'discard-needed', extra }] : [];
  }
  if (state.phase === 'noble') return state.pendingNobles.map((id) => ({ type: 'noble', id }));
  const moves = [];
  const avail = availableColors(state.bank);
  const need = Math.min(3, avail.length);
  if (need > 0) {
    const pick = (start, chosen) => {
      if (chosen.length === need) {
        moves.push({ type: 'take3', colors: chosen.slice() });
        return;
      }
      for (let i = start; i < avail.length; i++) {
        chosen.push(avail[i]);
        pick(i + 1, chosen);
        chosen.pop();
      }
    };
    pick(0, []);
  }
  for (const gem of GEMS) if (state.bank[gem] >= 4) moves.push({ type: 'take2', color: gem });
  if (player.reserved.length < MAX_RESERVED) {
    for (const tier of [1, 2, 3]) {
      state.market[tier].forEach((card, index) => {
        if (card) moves.push({ type: 'reserve', source: 'market', tier, index, cardId: card.id });
      });
      if (state.decks[tier].length) moves.push({ type: 'reserve', source: 'deck', tier });
    }
  }
  for (const tier of [1, 2, 3]) {
    for (const card of state.market[tier]) {
      if (card && canAfford(player, card)) moves.push({ type: 'buy', source: 'market', cardId: card.id, tier: card.tier });
    }
  }
  for (const card of player.reserved) {
    if (canAfford(player, card)) moves.push({ type: 'buy', source: 'reserved', cardId: card.id });
  }
  return moves;
}

export function viewFor(state, seat) {
  const view = clone(state);
  for (const tier of [1, 2, 3]) {
    view.decks[tier] = view.decks[tier].map(() => ({ hidden: true, tier }));
  }
  view.players = view.players.map((p, i) => {
    if (i === seat) {
      p.reserved = p.reserved.map((c) => ({ ...c, hidden: false }));
      return p;
    }
    p.reserved = p.reserved.map((c) => ({ tier: c.tier, hidden: true }));
    return p;
  });
  return view;
}

function hiddenReserved(card) {
  return { tier: card.tier, hidden: true };
}

export function packBroadcast(state) {
  const pub = clone(state);
  pub.decks = {
    1: state.decks[1].length,
    2: state.decks[2].length,
    3: state.decks[3].length,
  };
  pub.log = (state.log || []).slice(-15);
  pub.players = state.players.map((p) => ({
    ...clone(p),
    reserved: p.reserved.map(hiddenReserved),
  }));
  return {
    seq: state.seq || 0,
    pub,
    reserved: Object.fromEntries(
      state.players.map((p, i) => [i, p.reserved.map((c) => ({ ...clone(c), hidden: false }))]),
    ),
  };
}

export function unpackBroadcast(packet, seat) {
  const view = clone(packet.pub);
  view.decks = {
    1: Array.from({ length: packet.pub.decks[1] || 0 }, () => ({ hidden: true, tier: 1 })),
    2: Array.from({ length: packet.pub.decks[2] || 0 }, () => ({ hidden: true, tier: 2 })),
    3: Array.from({ length: packet.pub.decks[3] || 0 }, () => ({ hidden: true, tier: 3 })),
  };
  view.players = packet.pub.players.map((p, i) => {
    const next = clone(p);
    next.reserved = i === seat ? clone(packet.reserved[i] || packet.reserved[String(i)] || []) : p.reserved.map(hiddenReserved);
    return next;
  });
  view.seq = packet.seq || 0;
  return view;
}

export function payloadHexLength(packet) {
  return JSON.stringify(packet).length * 2;
}

export function summarize(state) {
  return state.players.map((p, i) => ({
    i,
    name: p.name,
    prestige: prestigeOf(p),
    cards: p.cards.length,
    reserved: p.reserved.length,
    tokens: tokenTotal(p.tokens),
    nobles: p.nobles.length,
  }));
}
