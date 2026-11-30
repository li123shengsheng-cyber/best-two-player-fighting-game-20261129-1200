// Ember Clash — the solo opponent: Bryn (player 2) played by the
// computer when the match is solo. One small brain per match: it
// re-decides a plan a few times a second from the gap, its meter and
// what the rival is doing, then turns the plan into the same pad input
// a human player would press, so the simulation never knows the
// difference. Deterministic: every choice draws from the match's seeded
// stream, so a scripted solo bout always unfolds the same way.
import { emptyInput } from './combat.js';

export function createCpuBrain() {
  return {
    rethinkIn: 0,   // seconds until the next decision
    plan: 'approach', // approach | dash | jab | kick | upper | block | ember
    planUntil: 0,   // seconds the current plan runs
    jumpIn: 2,      // seconds until a hop is allowed again
  };
}

// What Bryn does next: guard an incoming blow, throw a fireball from
// range when the meter is full, close the gap, or trade up close —
// blocking, dashing back and the odd hop included, so the solo match
// plays like a rival who reads you back.
function pickPlan(match, me, foe, brain) {
  const gap = Math.abs(foe.x - me.x);
  const foeAttacking = foe.attack !== null;
  if (foeAttacking && gap < 260 && match.rng() < 0.5) return 'block';
  if (foeAttacking && gap < 150 && match.rng() < 0.3) return 'dash';
  if (me.meter >= 50 && gap > 240 && match.rng() < 0.8) return 'ember';
  if (gap > 170) return 'approach';
  const roll = match.rng();
  if (roll < 0.4) return 'jab';
  if (roll < 0.65) return 'kick';
  if (roll < 0.8) return 'upper';
  return 'block';
}

// One step of the brain: refresh the plan when its time is up, then
// press the pad for it. Attacks are edge-triggered, so holding a plan
// for a few steps lands one blow and then pressures again.
export function cpuInput(match, me, foe, brain, dt) {
  const pad = emptyInput();
  brain.rethinkIn -= dt;
  brain.planUntil -= dt;
  brain.jumpIn -= dt;
  if (brain.rethinkIn <= 0 || brain.planUntil <= 0) {
    brain.plan = pickPlan(match, me, foe, brain);
    brain.rethinkIn = 0.22 + match.rng() * 0.16;
    brain.planUntil = brain.plan === 'block' ? 0.45 : 0.3;
  }
  const gap = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = foe.x > me.x ? 'left' : 'right';
  switch (brain.plan) {
    case 'approach':
      pad[toward] = true;
      if (gap > 320 && brain.jumpIn <= 0 && match.rng() < 0.25) {
        pad.jump = true;
        brain.jumpIn = 2.5;
      }
      break;
    case 'dash': // back-dash: step away from the rival, fast
      pad[away] = true;
      pad.dash = true;
      break;
    case 'jab': pad.jab = true; break;
    case 'kick': pad.kick = true; break;
    case 'upper': pad.upper = true; break;
    case 'ember': pad.ember = true; break;
    case 'block':
      pad.block = true;
      pad.down = true;
      break;
  }
  return pad;
}
