/** Heuristic Splendor opponent. Always returns a legal action for the side to move. */
import { GEMS, GOLD, TOKENS, emptyTokens, tokenTotal } from './cards.js';
import {
  HAND_LIMIT,
  applyAction,
  canAfford,
  legalActions,
  paymentFor,
  prestigeOf,
} from './engine.js';

function bonusOf(player) {
  const b = { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 };
  for (const card of player.cards) b[card.bonus]++;
  return b;
}

function nobleNeed(state, player) {
  const bonus = bonusOf(player);
  let best = null;
  let bestGap = 99;
  for (const noble of state.nobles) {
    const gap = GEMS.reduce((n, g) => n + Math.max(0, noble.need[g] - bonus[g]), 0);
    if (gap < bestGap) {
      bestGap = gap;
      best = noble;
    }
  }
  return { noble: best, gap: bestGap, bonus };
}

function cardValue(state, player, card) {
  if (!card || card.hidden) return 0;
  const { noble, bonus } = nobleNeed(state, player);
  const pay = paymentFor(player, card);
  const gold = pay ? pay.gold : 9;
  let score = card.points * 14 + 6;
  if (noble && noble.need[card.bonus] > bonus[card.bonus]) score += 8;
  score += Math.max(0, 4 - gold);
  if (card.tier === 3) score += 3;
  if (prestigeOf(player) + card.points >= 15) score += 40;
  return score;
}

function wantedColors(state, player) {
  const want = { diamond: 0.2, sapphire: 0.2, emerald: 0.2, ruby: 0.2, onyx: 0.2 };
  const bonus = bonusOf(player);
  const targets = [];
  for (const tier of [1, 2, 3]) for (const card of state.market[tier]) if (card) targets.push(card);
  for (const card of player.reserved) if (!card.hidden) targets.push(card);
  targets.sort((a, b) => cardValue(state, player, b) - cardValue(state, player, a));
  for (const card of targets.slice(0, 5)) {
    for (const gem of GEMS) {
      const need = Math.max(0, card.cost[gem] - bonus[gem] - player.tokens[gem]);
      want[gem] += need * (1 + card.points * 0.35);
    }
  }
  const { noble } = nobleNeed(state, player);
  if (noble) for (const gem of GEMS) if (noble.need[gem] > bonus[gem]) want[gem] += 1.4;
  return want;
}

function discardChoice(state) {
  const player = state.players[state.turn];
  const extra = tokenTotal(player.tokens) - HAND_LIMIT;
  const want = wantedColors(state, player);
  const give = emptyTokens();
  let left = extra;
  const order = [...GEMS].sort((a, b) => want[a] - want[b] || player.tokens[b] - player.tokens[a]);
  for (const gem of order) {
    while (left > 0 && player.tokens[gem] - give[gem] > 0 && (want[gem] < 1.2 || player.tokens[gem] - give[gem] > 3)) {
      give[gem]++;
      left--;
    }
  }
  const dump = [...TOKENS].sort((a, b) => (a === GOLD ? 1 : 0) - (b === GOLD ? 1 : 0) || player.tokens[b] - player.tokens[a]);
  for (const token of dump) {
    while (left > 0 && player.tokens[token] - give[token] > 0) {
      give[token]++;
      left--;
    }
  }
  return { type: 'discard', tokens: give };
}

function scoreMove(state, move) {
  const player = state.players[state.turn];
  if (move.type === 'noble') {
    const noble = state.nobles.find((n) => n.id === move.id);
    return 100 + (noble?.points || 0);
  }
  if (move.type === 'buy') {
    const card =
      move.source === 'reserved'
        ? player.reserved.find((c) => c.id === move.cardId)
        : state.market[move.tier]?.find((c) => c && c.id === move.cardId);
    return 50 + cardValue(state, player, card);
  }
  if (move.type === 'reserve') {
    if (player.reserved.length >= 2 && prestigeOf(player) < 10) return 4;
    if (move.source === 'market') {
      const card = state.market[move.tier][move.index];
      const threat = card && card.points >= 2 ? 10 : 3;
      return 8 + threat + cardValue(state, player, card) * 0.15 + (state.bank.gold ? 2 : 0);
    }
    return 5 + (state.bank.gold ? 2 : 0);
  }
  if (move.type === 'take2') {
    const want = wantedColors(state, player);
    return 12 + want[move.color] * 3;
  }
  if (move.type === 'take3') {
    const want = wantedColors(state, player);
    return 10 + move.colors.reduce((n, c) => n + want[c], 0);
  }
  return 0;
}

export function chooseAction(state) {
  if (!state || state.phase === 'over') return null;
  if (state.phase === 'discard') return discardChoice(state);
  const moves = legalActions(state);
  if (!moves.length) return null;
  if (state.phase === 'noble') {
    return moves.slice().sort((a, b) => scoreMove(state, b) - scoreMove(state, a))[0];
  }
  const affordable = moves.filter((m) => m.type === 'buy');
  if (affordable.length) {
    affordable.sort((a, b) => scoreMove(state, b) - scoreMove(state, a));
    const best = affordable[0];
    if (scoreMove(state, best) >= 52) return best;
  }
  const ranked = moves
    .filter((m) => m.type !== 'discard-needed')
    .map((m) => ({ m, s: scoreMove(state, m) }))
    .sort((a, b) => b.s - a.s);
  for (const { m } of ranked) {
    const trial = applyAction(state, m);
    if (trial.ok) return m;
  }
  return ranked[0]?.m || null;
}

export function playTurn(state) {
  let current = state;
  for (let i = 0; i < 8; i++) {
    if (current.phase === 'over') return { ok: true, state: current };
    const seat = current.players[current.turn];
    if (!seat || seat.seat !== 'ai') return { ok: true, state: current };
    const action = chooseAction(current);
    if (!action) return { ok: false, error: 'AI found no move.', state: current };
    const next = applyAction(current, action);
    if (!next.ok) return next;
    current = next.state;
    if (current.phase === 'act' || current.phase === 'over') return { ok: true, state: current };
  }
  return { ok: false, error: 'AI turn exceeded step limit.', state: current };
}
