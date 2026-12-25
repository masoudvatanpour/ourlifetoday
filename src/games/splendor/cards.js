/** Official Splendor development cards and nobles. Gem keys match the table:
 *  diamond (white), sapphire (blue), emerald (green), ruby (red), onyx (black).
 *  Card costs are listed as [diamond, sapphire, emerald, ruby, onyx]. */

export const GEMS = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'];
export const GOLD = 'gold';
export const TOKENS = [...GEMS, GOLD];

const BONUS = {
  White: 'diamond',
  Blue: 'sapphire',
  Green: 'emerald',
  Red: 'ruby',
  Black: 'onyx',
};

/** Level, bonus color, prestige, Black, Blue, Green, Red, White — official base game. */
const RAW = [
  [1, 'Black', 0, 0, 1, 1, 1, 1],
  [1, 'Black', 0, 0, 2, 1, 1, 1],
  [1, 'Black', 0, 0, 2, 0, 1, 2],
  [1, 'Black', 0, 1, 0, 1, 3, 0],
  [1, 'Black', 0, 0, 0, 2, 1, 0],
  [1, 'Black', 0, 0, 0, 2, 0, 2],
  [1, 'Black', 0, 0, 0, 3, 0, 0],
  [1, 'Black', 1, 0, 4, 0, 0, 0],
  [1, 'Blue', 0, 1, 0, 1, 1, 1],
  [1, 'Blue', 0, 1, 0, 1, 2, 1],
  [1, 'Blue', 0, 0, 0, 2, 2, 1],
  [1, 'Blue', 0, 0, 1, 3, 1, 0],
  [1, 'Blue', 0, 2, 0, 0, 0, 1],
  [1, 'Blue', 0, 2, 0, 2, 0, 0],
  [1, 'Blue', 0, 3, 0, 0, 0, 0],
  [1, 'Blue', 1, 0, 0, 0, 4, 0],
  [1, 'White', 0, 1, 1, 1, 1, 0],
  [1, 'White', 0, 1, 1, 2, 1, 0],
  [1, 'White', 0, 1, 2, 2, 0, 0],
  [1, 'White', 0, 1, 1, 0, 0, 3],
  [1, 'White', 0, 1, 0, 0, 2, 0],
  [1, 'White', 0, 2, 2, 0, 0, 0],
  [1, 'White', 0, 0, 3, 0, 0, 0],
  [1, 'White', 1, 0, 0, 4, 0, 0],
  [1, 'Green', 0, 1, 1, 0, 1, 1],
  [1, 'Green', 0, 2, 1, 0, 1, 1],
  [1, 'Green', 0, 2, 1, 0, 2, 0],
  [1, 'Green', 0, 0, 3, 1, 0, 1],
  [1, 'Green', 0, 0, 1, 0, 0, 2],
  [1, 'Green', 0, 0, 2, 0, 2, 0],
  [1, 'Green', 0, 0, 0, 0, 3, 0],
  [1, 'Green', 1, 4, 0, 0, 0, 0],
  [1, 'Red', 0, 1, 1, 1, 0, 1],
  [1, 'Red', 0, 1, 1, 1, 0, 2],
  [1, 'Red', 0, 2, 0, 1, 0, 2],
  [1, 'Red', 0, 3, 0, 0, 1, 1],
  [1, 'Red', 0, 0, 2, 1, 0, 0],
  [1, 'Red', 0, 0, 0, 0, 2, 2],
  [1, 'Red', 0, 0, 0, 0, 0, 3],
  [1, 'Red', 1, 0, 0, 0, 0, 4],
  [2, 'Black', 1, 0, 2, 2, 0, 3],
  [2, 'Black', 1, 2, 0, 3, 0, 3],
  [2, 'Black', 2, 0, 1, 4, 2, 0],
  [2, 'Black', 2, 0, 0, 5, 3, 0],
  [2, 'Black', 2, 0, 0, 0, 0, 5],
  [2, 'Black', 3, 6, 0, 0, 0, 0],
  [2, 'Blue', 1, 0, 2, 2, 3, 0],
  [2, 'Blue', 1, 3, 2, 3, 0, 0],
  [2, 'Blue', 2, 0, 3, 0, 0, 5],
  [2, 'Blue', 2, 4, 0, 0, 1, 2],
  [2, 'Blue', 2, 0, 5, 0, 0, 0],
  [2, 'Blue', 3, 0, 6, 0, 0, 0],
  [2, 'White', 1, 2, 0, 3, 2, 0],
  [2, 'White', 1, 0, 3, 0, 3, 2],
  [2, 'White', 2, 2, 0, 1, 4, 0],
  [2, 'White', 2, 3, 0, 0, 5, 0],
  [2, 'White', 2, 0, 0, 0, 5, 0],
  [2, 'White', 3, 0, 0, 0, 0, 6],
  [2, 'Green', 1, 0, 0, 2, 3, 3],
  [2, 'Green', 1, 2, 3, 0, 0, 2],
  [2, 'Green', 2, 1, 2, 0, 0, 4],
  [2, 'Green', 2, 0, 5, 3, 0, 0],
  [2, 'Green', 2, 0, 0, 5, 0, 0],
  [2, 'Green', 3, 0, 0, 6, 0, 0],
  [2, 'Red', 1, 3, 0, 0, 2, 2],
  [2, 'Red', 1, 3, 3, 0, 2, 0],
  [2, 'Red', 2, 0, 4, 2, 0, 1],
  [2, 'Red', 2, 5, 0, 0, 0, 3],
  [2, 'Red', 2, 5, 0, 0, 0, 0],
  [2, 'Red', 3, 0, 0, 0, 6, 0],
  [3, 'Black', 3, 0, 3, 5, 3, 3],
  [3, 'Black', 4, 0, 0, 0, 7, 0],
  [3, 'Black', 4, 3, 0, 3, 6, 0],
  [3, 'Black', 5, 3, 0, 0, 7, 0],
  [3, 'Blue', 3, 5, 0, 3, 3, 3],
  [3, 'Blue', 4, 0, 0, 0, 0, 7],
  [3, 'Blue', 4, 3, 3, 0, 0, 6],
  [3, 'Blue', 5, 0, 3, 0, 0, 7],
  [3, 'White', 3, 3, 3, 3, 5, 0],
  [3, 'White', 4, 7, 0, 0, 0, 0],
  [3, 'White', 4, 6, 0, 0, 3, 3],
  [3, 'White', 5, 7, 0, 0, 0, 3],
  [3, 'Green', 3, 3, 3, 0, 3, 5],
  [3, 'Green', 4, 0, 7, 0, 0, 0],
  [3, 'Green', 4, 0, 6, 3, 0, 3],
  [3, 'Green', 5, 0, 7, 3, 0, 0],
  [3, 'Red', 3, 3, 5, 3, 0, 3],
  [3, 'Red', 4, 0, 0, 7, 0, 0],
  [3, 'Red', 4, 0, 3, 6, 3, 0],
  [3, 'Red', 5, 0, 0, 7, 3, 0],
];

function costFromRaw(black, blue, green, red, white) {
  return { diamond: white, sapphire: blue, emerald: green, ruby: red, onyx: black };
}

export const CARDS = RAW.map((row, i) => {
  const [tier, color, points, black, blue, green, red, white] = row;
  return {
    id: 'c' + String(i).padStart(2, '0'),
    tier,
    bonus: BONUS[color],
    points,
    cost: costFromRaw(black, blue, green, red, white),
  };
});

export const NOBLES = [
  { id: 'n0', points: 3, need: { diamond: 4, sapphire: 4, emerald: 0, ruby: 0, onyx: 0 } },
  { id: 'n1', points: 3, need: { diamond: 0, sapphire: 4, emerald: 4, ruby: 0, onyx: 0 } },
  { id: 'n2', points: 3, need: { diamond: 0, sapphire: 0, emerald: 4, ruby: 4, onyx: 0 } },
  { id: 'n3', points: 3, need: { diamond: 0, sapphire: 0, emerald: 0, ruby: 4, onyx: 4 } },
  { id: 'n4', points: 3, need: { diamond: 4, sapphire: 0, emerald: 0, ruby: 0, onyx: 4 } },
  { id: 'n5', points: 3, need: { diamond: 3, sapphire: 3, emerald: 3, ruby: 0, onyx: 0 } },
  { id: 'n6', points: 3, need: { diamond: 0, sapphire: 3, emerald: 3, ruby: 3, onyx: 0 } },
  { id: 'n7', points: 3, need: { diamond: 0, sapphire: 0, emerald: 3, ruby: 3, onyx: 3 } },
  { id: 'n8', points: 3, need: { diamond: 3, sapphire: 0, emerald: 0, ruby: 3, onyx: 3 } },
  { id: 'n9', points: 3, need: { diamond: 3, sapphire: 3, emerald: 0, ruby: 0, onyx: 3 } },
];

export const TIER_COUNTS = { 1: 40, 2: 30, 3: 20 };

export function cardsByTier(tier) {
  return CARDS.filter((c) => c.tier === tier);
}

export function cardById(id) {
  return CARDS.find((c) => c.id === id) || null;
}

export function nobleById(id) {
  return NOBLES.find((n) => n.id === id) || null;
}

export function emptyGems() {
  return { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 };
}

export function emptyTokens() {
  return { ...emptyGems(), gold: 0 };
}

export function gemTotal(bag) {
  return GEMS.reduce((n, g) => n + (bag[g] || 0), 0);
}

export function tokenTotal(bag) {
  return gemTotal(bag) + (bag.gold || 0);
}

export function clone(value) {
  return structuredClone(value);
}
