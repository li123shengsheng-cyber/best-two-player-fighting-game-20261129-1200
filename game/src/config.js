// Ember Clash — the tuning bible. Every number that decides how the
// fight feels lives in this one file: the arena, the round rules, the
// fighters' bodies, and the move list. Balance work means editing here
// and nowhere else, so the simulation code never hard-codes a feeling.

// One seeded stream per match, so a scripted bout — and therefore a
// screenshot — always unfolds the same way. Classic LCG; the state is
// kept in a closure and advanced by one tiny step function.
export function makeRng(seed) {
  let state = seed >>> 0;
  const step = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return step;
}

const freeze = (table) => Object.freeze(table);

export const ARENA = freeze({
  width: 1280,
  height: 720,
  floorY: 600,
  leftWall: 70,
  rightWall: 1210,
});

export const ROUND = freeze({
  seconds: 60,
  winsToTake: 2,
  introSeconds: 1.4,
  koHoldSeconds: 2.2,
});

export const FIGHTER = freeze({
  width: 92,
  height: 168,
  walkSpeed: 330,
  dashSpeed: 780,
  dashSeconds: 0.16,
  jumpSpeed: 980,
  gravity: 2600,
  maxHealth: 100,
  maxMeter: 100,
});

// The move list as compact rows, expanded into objects by the builder
// below — one row per attack, in the order the game teaches them.
// Columns: name, reach, damage, startup, active, recovery, knockback,
// meter gained on hit, hitstop, hit height, and launch velocity (uppercut
// only; the fireball spends meter instead of gaining it).
const MOVE_ROWS = [
  ['jab',   108, 6,  0.07, 0.06, 0.16, 120, 8,   0.05, 96],
  ['kick',  158, 11, 0.13, 0.08, 0.26, 260, 12,  0.08, 84],
  ['upper', 96,  14, 0.16, 0.10, 0.34, 180, 14,  0.09, 150, 520],
  ['ember', 0,   9,  0.20, 0.05, 0.38, 200, -50, 0.07, 60],
];
const MOVE_FIELDS = ['reach', 'damage', 'startup', 'active', 'recover', 'knock', 'meter', 'hitstop', 'height'];

function buildMoves(rows) {
  const moves = {};
  for (const row of rows) {
    const [name, ...values] = row;
    const move = {};
    MOVE_FIELDS.forEach((field, i) => { move[field] = values[i]; });
    // A row longer than the field list carries a launch velocity (uppercut).
    const extra = values[MOVE_FIELDS.length];
    if (extra !== undefined) move.launch = extra;
    moves[name] = freeze(move);
  }
  return freeze(moves);
}

export const MOVES = buildMoves(MOVE_ROWS);

export const PROJECTILE = freeze({
  speed: 620,
  radius: 22,
  damage: 9,
  lifeSeconds: 1.6,
});
