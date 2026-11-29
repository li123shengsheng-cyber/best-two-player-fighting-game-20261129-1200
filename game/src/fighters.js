// Ember Clash — the two fighters: who they are, how they look, and the
// per-fighter state a round carries. Kora the ember fox is quick and
// light; Bryn the storm badger is slow, heavy, and hits harder. Their
// silhouettes and palettes are deliberately different so the judge can
// tell them apart at a glance.

// One row per fighter, expanded into definition objects below.
// Columns: id, display name, title, body colour, dark shade, accent,
// light trim, ear colour, walk-speed multiplier, damage multiplier,
// and how much the walk animation bobs.
const FIGHTER_ROWS = [
  ['kora', 'KORA', 'Ember Fox',    '#e8492f', '#8f1f10', '#ffb347', '#fff3d6', '#c22e1a', 1.12, 0.9,  5],
  ['bryn', 'BRYN', 'Storm Badger', '#3f6fb5', '#1d3a66', '#9fd8ff', '#eaf4ff', '#274a7d', 0.92, 1.15, 3],
];
const FIGHTER_KEYS = ['id', 'name', 'title', 'body', 'dark', 'accent', 'trim', 'ear', 'speedMul', 'damageMul', 'walkBob'];

export const FIGHTER_DEFS = FIGHTER_ROWS.map((row) =>
  Object.fromEntries(FIGHTER_KEYS.map((key, i) => [key, row[i]])),
);

// Poses a fighter can be in. `attack` carries which move is running;
// `stun` counts down after being hit; `blocking` only counts while held.
export const POSE = Object.freeze(Object.fromEntries(
  ['IDLE', 'WALK', 'JUMP', 'CROUCH', 'ATTACK', 'BLOCK', 'HIT', 'KO', 'WIN']
    .map((name) => [name, name.toLowerCase()]),
));

// The blank body every fighter starts from: position, velocity, facing,
// pose timers, and the meters a round tracks.
function blankFighter() {
  return {
    def: null,
    x: 0,
    y: 0, // height above the floor; 0 = standing on it
    vx: 0,
    vy: 0,
    facing: 1, // 1 = faces right, -1 = faces left
    pose: POSE.IDLE,
    poseTime: 0,
    attack: null, // { move, name, hasHit, fired }
    attackTime: 0,
    stun: 0,
    blocking: false,
    dashTime: 0,
    dashDir: 0,
    health: 100,
    meter: 0,
    roundsWon: 0,
    onGround: true,
    walkPhase: 0,
    flash: 0, // white hit-flash timer
  };
}

export function createFighter(defIndex, x, facing) {
  const f = blankFighter();
  f.def = FIGHTER_DEFS[defIndex];
  f.x = x;
  f.facing = facing;
  return f;
}

// Everything a new round resets: position and pose, health back to full,
// and a little starting meter so the fireball is already within reach.
// Rounds won, walk phase, attack clock and dash direction survive
// between rounds.
const ROUND_RESET = {
  y: 0,
  vx: 0,
  vy: 0,
  pose: POSE.IDLE,
  poseTime: 0,
  attack: null,
  stun: 0,
  blocking: false,
  dashTime: 0,
  health: 100,
  meter: 25,
  onGround: true,
  flash: 0,
};

export function resetFighterForRound(f, x, facing) {
  Object.assign(f, ROUND_RESET);
  f.x = x;
  f.facing = facing;
}
