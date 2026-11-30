// Ember Clash — the fight itself: rounds, timer, movement, attacks,
// blocking, projectiles, hitstop, knockback, KOs and the match result.
// Pure simulation: no canvas, no sound, no input here, so the same code
// drives live play and the deterministic screenshot scenes.
//
// Shape of the file: one small helper per job — timers, steering, attack
// ticks, physics, projectiles, round judging — and a table of phase
// handlers that stepMatch dispatches through, so each phase reads alone.
import { ARENA, FIGHTER, MOVES, PROJECTILE, ROUND, makeRng } from './config.js';
import { POSE, createFighter, resetFighterForRound } from './fighters.js';

export const MATCH_PHASE = {
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

const EMBER_COST = 50;
const START_X = [380, 900];

export function createMatch(seed = 20261129) {
  const match = {
    rng: makeRng(seed),
    mode: 'versus', // 'versus' = two players, 'cpu' = solo vs the CPU
    phase: MATCH_PHASE.INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND.seconds,
    projectiles: [],
    sparks: [],
    shake: 0,
    hitstop: 0,
    banner: 'ROUND 1 — FIGHT!',
    winner: null,
    loser: null,
    log: [],
  };
  match.fighters = [createFighter(0, START_X[0], 1), createFighter(1, START_X[1], -1)];
  return match;
}

export function startRound(match) {
  const [a, b] = match.fighters;
  resetFighterForRound(a, START_X[0], 1);
  resetFighterForRound(b, START_X[1], -1);
  match.projectiles = [];
  match.sparks = [];
  match.timer = ROUND.seconds;
  match.phase = MATCH_PHASE.INTRO;
  match.phaseTime = 0;
  match.banner = `ROUND ${match.round}`;
  match.winner = null;
  match.loser = null;
}

// Starting a move. The fireball is the only gated one: it needs a full
// half-meter and spends it on the spot.
function beginAttack(f, name) {
  const move = MOVES[name];
  if (name === 'ember') {
    if (f.meter < EMBER_COST) return false;
    f.meter -= EMBER_COST;
  }
  f.attack = { move, name, hasHit: false, fired: false };
  f.attackTime = 0;
  f.pose = POSE.ATTACK;
  f.poseTime = 0;
  return true;
}

function burstSparks(match, x, y, color, big) {
  const count = big ? 14 : 8;
  for (let i = 0; i < count; i += 1) {
    const angle = match.rng() * Math.PI * 2;
    const speed = 120 + match.rng() * (big ? 420 : 240);
    match.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      life: 0.4 + match.rng() * 0.3,
      max: 0.7,
      color,
      size: big ? 7 : 5,
    });
  }
}

// A blow that meets a guard: quarter damage, a short guard stun, and a
// small shove back — the defender holds their ground.
function applyBlockedHit(match, defender) {
  defender.stun = 0.18;
  defender.pose = POSE.BLOCK;
  defender.vx = defender.facing * -140;
  burstSparks(match, defender.x + defender.facing * -40, 470, '#9fd8ff', false);
}

// A clean blow: stun scaled to the move, knockback, and a launch for the
// uppercut that lifts the victim off the floor.
function applyCleanHit(match, defender, move, name) {
  const stunByMove = { kick: 0.32, upper: 0.42 };
  defender.stun = stunByMove[name] ?? 0.22;
  defender.pose = POSE.HIT;
  defender.poseTime = 0;
  defender.vx = defender.facing * -move.knock;
  if (move.launch) {
    defender.vy = move.launch;
    defender.onGround = false;
  }
  burstSparks(match, defender.x, 470, '#ffd23f', name !== 'jab');
  match.shake = name === 'jab' ? 4 : 9;
}

const BLOCK_FRACTION = 0.25;

function resolveHit(match, attacker, defender, move, name) {
  const raw = Math.round(move.damage * attacker.def.damageMul);
  const blocked = defender.blocking && defender.onGround && defender.pose !== POSE.HIT;
  const dealt = blocked ? Math.max(1, Math.round(raw * BLOCK_FRACTION)) : raw;
  defender.health = Math.max(0, defender.health - dealt);
  defender.flash = 0.12;
  if (blocked) applyBlockedHit(match, defender);
  else applyCleanHit(match, defender, move, name);
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meter);
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + (blocked ? 4 : 6));
  match.hitstop = move.hitstop;
  match.log.push(`${attacker.def.name} ${name} hits ${defender.def.name} for ${dealt}${blocked ? ' (blocked)' : ''}`);
}

// Axis-aligned attack box vs the defender's body box. High moves connect
// on their own; low ones only catch a grounded or crouching foe.
function moveReaches(attacker, defender, move) {
  const edge = attacker.x + attacker.facing * (FIGHTER.width / 2);
  const tip = edge + attacker.facing * move.reach;
  const lo = Math.min(edge, tip);
  const hi = Math.max(edge, tip);
  const bodyLo = defender.x - FIGHTER.width / 2;
  const bodyHi = defender.x + FIGHTER.width / 2;
  const highEnough = move.height >= 140 || defender.y < 90;
  return hi > bodyLo && lo < bodyHi && highEnough;
}

// Pose clock, hit flash, and the stun slide: knockback decays with
// friction, so a hit victim stops drifting instead of sliding away
// forever and making the next blow whiff.
function tickFighterTimers(f, dt) {
  f.poseTime += dt;
  if (f.flash > 0) f.flash -= dt;
  if (f.stun > 0) {
    f.stun -= dt;
    f.vx *= Math.max(0, 1 - 7 * dt);
    if (f.stun <= 0 && f.pose === POSE.HIT) f.pose = POSE.IDLE;
  }
}

function fighterBusy(f) {
  return f.attack !== null || f.stun > 0 || f.pose === POSE.KO;
}

// Free movement: face the rival, dash backwards on demand, walk, jump,
// and trigger attacks in priority order (jab beats kick beats uppercut
// beats fireball when several buttons land on the same frame).
function steerFighter(f, foe, input, dt) {
  const speed = FIGHTER.walkSpeed * f.def.speedMul;
  let move = 0;
  if (input.left) move -= 1;
  if (input.right) move += 1;
  f.facing = foe.x >= f.x ? 1 : -1;
  if (move !== 0 && f.facing * move < 0 && input.dash) {
    f.dashTime = FIGHTER.dashSeconds;
    f.dashDir = move;
  }
  if (f.dashTime > 0) {
    f.dashTime -= dt;
    f.vx = f.dashDir * FIGHTER.dashSpeed;
  } else if (move !== 0 && !f.blocking) {
    f.vx = move * speed;
    f.pose = POSE.WALK;
    f.walkPhase += dt * 12;
  } else {
    f.vx = 0;
    f.pose = f.blocking ? POSE.BLOCK : (input.down ? POSE.CROUCH : POSE.IDLE);
  }
  if (input.jump && f.onGround && !f.blocking) {
    f.vy = FIGHTER.jumpSpeed;
    f.onGround = false;
    f.pose = POSE.JUMP;
  }
  if (input.jab) beginAttack(f, 'jab');
  else if (input.kick) beginAttack(f, 'kick');
  else if (input.upper) beginAttack(f, 'upper');
  else if (input.ember) beginAttack(f, 'ember');
}

// An attack in progress: frozen in place, fireball released at startup,
// melee checked through the active window, pose released at the end.
function tickAttack(match, f, foe, dt) {
  const a = f.attack;
  f.attackTime += dt;
  f.vx = 0;
  if (a.name === 'ember' && !a.fired && f.attackTime >= a.move.startup) {
    a.fired = true;
    match.projectiles.push({
      x: f.x + f.facing * 70,
      y: 470,
      vx: f.facing * PROJECTILE.speed,
      owner: f,
      life: PROJECTILE.lifeSeconds,
      radius: PROJECTILE.radius,
    });
  }
  const inWindow = f.attackTime >= a.move.startup && f.attackTime <= a.move.startup + a.move.active;
  if (!a.hasHit && a.name !== 'ember' && inWindow && moveReaches(f, foe, a.move)) {
    a.hasHit = true;
    resolveHit(match, f, foe, a.move, a.name);
  }
  const total = a.move.startup + a.move.active + a.move.recover;
  if (f.attackTime >= total) {
    f.attack = null;
    f.pose = POSE.IDLE;
  }
}

// Gravity, floor, walls, and never walking through the foe: bodies keep a
// gap while both are near the ground.
function integrateFighter(f, foe, dt) {
  if (!f.onGround || f.vy !== 0) {
    f.vy -= FIGHTER.gravity * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      if (f.pose === POSE.JUMP) f.pose = POSE.IDLE;
    }
  }
  f.x += f.vx * dt;
  f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
  const gap = FIGHTER.width * 0.82;
  if (Math.abs(f.x - foe.x) < gap && f.y < 120 && foe.y < 120) {
    f.x = foe.x + (f.x < foe.x ? -gap : gap);
    f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
  }
}

function updateFighter(match, f, foe, input, dt) {
  tickFighterTimers(f, dt);
  const busy = fighterBusy(f);
  f.blocking = !busy && !!input.block && f.onGround;
  if (!busy) steerFighter(f, foe, input, dt);
  if (f.attack) tickAttack(match, f, foe, dt);
  integrateFighter(f, foe, dt);
}

function tickProjectiles(match, dt) {
  for (const p of match.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    const foe = match.fighters.find((f) => f !== p.owner);
    const inBody = Math.abs(p.x - foe.x) < FIGHTER.width / 2 + p.radius;
    if (inBody && foe.y < 110 && foe.pose !== POSE.KO) {
      resolveHit(match, p.owner, foe, MOVES.ember, 'ember');
      p.life = 0;
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < ARENA.width);
}

function closeRound(match, winner, loser, reason, draw = false) {
  winner.roundsWon += 1;
  winner.pose = POSE.WIN;
  winner.poseTime = 0;
  winner.attack = null;
  loser.pose = draw ? POSE.HIT : POSE.KO;
  loser.poseTime = 0;
  loser.attack = null;
  loser.stun = draw ? 0.8 : 0;
  match.winner = winner;
  match.loser = loser;
  match.banner = reason;
  match.phase = MATCH_PHASE.ROUND_END;
  match.phaseTime = 0;
  match.log.push(`${winner.def.name} takes round ${match.round} (${reason})`);
}

// Health and the clock, read after a step: double KO goes to the
// healthier fighter (Kora on a tie), and a tied clock goes to the judges,
// who always pick Kora — the house favourite.
function judgeRoundEnd(match) {
  const [a, b] = match.fighters;
  if (a.health <= 0 && b.health <= 0) {
    const first = a.health >= b.health ? a : b;
    closeRound(match, first, first === a ? b : a, 'DOUBLE K.O.!');
  } else if (a.health <= 0) {
    closeRound(match, b, a, 'K.O.!');
  } else if (b.health <= 0) {
    closeRound(match, a, b, 'K.O.!');
  } else if (match.timer <= 0) {
    match.timer = 0;
    if (a.health === b.health) closeRound(match, a, b, 'DRAW — JUDGES PICK KORA', true);
    else if (a.health > b.health) closeRound(match, a, b, 'TIME UP — KORA WINS');
    else closeRound(match, b, a, 'TIME UP — BRYN WINS');
  }
}

// What each phase does with one step. FIGHT is the only phase that runs
// the simulation; the others count down and hand over.
const PHASE_STEPS = {
  [MATCH_PHASE.INTRO](match) {
    if (match.phaseTime >= ROUND.introSeconds) {
      match.phase = MATCH_PHASE.FIGHT;
      match.phaseTime = 0;
      match.banner = 'FIGHT!';
    }
  },
  [MATCH_PHASE.FIGHT](match, inputs, dt) {
    if (match.hitstop > 0) {
      match.hitstop -= dt;
      return;
    }
    match.timer -= dt;
    updateFighter(match, match.fighters[0], match.fighters[1], inputs[0], dt);
    updateFighter(match, match.fighters[1], match.fighters[0], inputs[1], dt);
    tickProjectiles(match, dt);
    judgeRoundEnd(match);
  },
  [MATCH_PHASE.ROUND_END](match) {
    if (match.phaseTime >= ROUND.koHoldSeconds) {
      if (match.winner.roundsWon >= ROUND.winsToTake) {
        match.phase = MATCH_PHASE.MATCH_END;
        match.phaseTime = 0;
        match.banner = `${match.winner.def.name} WINS THE MATCH!`;
      } else {
        match.round += 1;
        startRound(match);
      }
    }
  },
  [MATCH_PHASE.MATCH_END]() {},
};

// One fixed step of the match. `inputs` is [p1Input, p2Input].
export function stepMatch(match, inputs, dt) {
  match.phaseTime += dt;
  if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 30);
  for (const s of match.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 900 * dt;
    s.life -= dt;
  }
  match.sparks = match.sparks.filter((s) => s.life > 0);
  PHASE_STEPS[match.phase](match, inputs, dt);
}

const INPUT_FIELDS = ['left', 'right', 'jump', 'down', 'block', 'dash', 'jab', 'kick', 'upper', 'ember'];

export function emptyInput() {
  const input = {};
  for (const field of INPUT_FIELDS) input[field] = false;
  return input;
}
