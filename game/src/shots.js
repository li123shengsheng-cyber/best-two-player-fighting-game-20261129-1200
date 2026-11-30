// Ember Clash — screenshot scenes. Each scene plays the real match
// forward from a fresh, seeded world with scripted inputs, so every frame
// is what a real game looks like and the same seed always gives the same
// frame. ?shot=title | fight | ko | cpu picks the scene; anything else is
// title. The cpu scene plays the solo match: Bryn is driven by the CPU
// brain, so the frame shows the mode a lone player actually gets.
//
// A script is a table of [until-seconds, buttons] rows, read top to
// bottom: the first row whose time has not arrived yet wins. A button
// value of `true` holds it down; `{ every: n }` taps it once every n
// steps, for the rhythms (fireball, jabs) that repeat.
import { createMatch, startRound, stepMatch, emptyInput } from './combat.js';
import { createCpuBrain, cpuInput } from './cpu.js';
import { SCREEN } from './render.js';

const STEP = 1 / 60;

// Kora closes in, then works jab / kick / uppercut in a rhythm.
const P1_SCRIPT = [
  [1.2, { right: true }],
  [1.35, { jab: true }],
  [2.2, { right: true }],
  [2.35, { kick: true }],
  [3.0, { right: true }],
  [3.15, { upper: true }],
  [3.6, { right: true }],
  [3.75, { jab: true }],
  [4.6, { ember: { every: 60 } }],
  [5.2, { right: true }],
  [5.35, { kick: true }],
  [6.0, { ember: { every: 60 } }],
  [6.6, { right: true }],
  [6.75, { kick: true }],
  [Infinity, { jab: { every: 45 } }],
];

// Bryn closes in, blocks the first flurry, then answers with kicks.
const P2_SCRIPT = [
  [1.2, { left: true }],
  [2.0, { block: true }],
  [2.5, { left: true }],
  [2.65, { kick: true }],
  [3.4, { block: true }],
  [3.9, { left: true }],
  [4.05, { jab: true }],
  [4.8, { block: true }],
  [5.3, { kick: { every: 40 } }],
  [Infinity, { block: true }],
];

function scriptedInput(table, step) {
  const t = step * STEP;
  const pad = emptyInput();
  for (const [until, buttons] of table) {
    if (t < until) {
      for (const [key, value] of Object.entries(buttons)) {
        if (value === true) pad[key] = true;
        else if (value && step % value.every === 0) pad[key] = true;
      }
      return pad;
    }
  }
  return pad;
}

// Step the match with no inputs for a stretch — used both to skip the
// intro and to hold a finished round in place for its screenshot.
function stepIdle(match, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepMatch(match, [emptyInput(), emptyInput()], STEP);
  }
}

// Step through the intro so the fight phase is live.
function skipIntro(match, seconds = 1.5) {
  stepIdle(match, seconds);
}

function stageFightScene(match) {
  startRound(match);
  // Start in range so the bout is already trading blows. Stop on the
  // frame that reads best: a fireball in flight, or a kick landing with
  // the fighters still separated and sparks in the air — never the
  // point-blank clinch where the two sprites merge into one blob.
  match.fighters[0].x = 520;
  match.fighters[1].x = 760;
  skipIntro(match);
  let step = 0;
  for (; step < 12 / STEP; step += 1) {
    if (match.phase !== 'fight') break;
    stepMatch(match, [scriptedInput(P1_SCRIPT, step), scriptedInput(P2_SCRIPT, step)], STEP);
    const gap = Math.abs(match.fighters[1].x - match.fighters[0].x);
    if (match.projectiles.length > 0) break;
    const attacker = match.fighters.find((f) => f.attack !== null);
    const kickLanding = attacker && attacker.attack.name === 'kick' && match.sparks.length > 0;
    const hurt = match.fighters[1].health <= 90 || match.fighters[0].health <= 92;
    if (kickLanding && hurt && gap > 95) break;
    if (hurt && step > 9 / STEP) break;
  }
  return { screen: SCREEN.PLAY };
}

// The solo match, staged: Kora attacks on the script while Bryn is
// driven by the CPU brain, so the frame shows a real solo bout — the
// CPU closing in, blocking, or throwing a fireball back.
function stageCpuScene(match) {
  match.mode = 'cpu';
  startRound(match);
  match.fighters[0].x = 520;
  match.fighters[1].x = 780;
  skipIntro(match);
  const brain = createCpuBrain();
  let step = 0;
  for (; step < 12 / STEP; step += 1) {
    if (match.phase !== 'fight') break;
    const p1 = scriptedInput(P1_SCRIPT, step);
    const p2 = cpuInput(match, match.fighters[1], match.fighters[0], brain, STEP);
    stepMatch(match, [p1, p2], STEP);
    const gap = Math.abs(match.fighters[1].x - match.fighters[0].x);
    if (match.projectiles.length > 0) break;
    const attacker = match.fighters.find((f) => f.attack !== null);
    const kickLanding = attacker && attacker.attack.name === 'kick' && match.sparks.length > 0;
    const hurt = match.fighters[1].health <= 90 || match.fighters[0].health <= 92;
    if (kickLanding && hurt && gap > 95) break;
    if (hurt && step > 9 / STEP) break;
  }
  return { screen: SCREEN.PLAY };
}

function stageKoScene(match) {
  startRound(match);
  // Stage the finish: Bryn already hurt and in range, so the scripted
  // flurry ends the round by KO well inside the 60-second timer.
  match.fighters[0].x = 540;
  match.fighters[1].x = 700;
  match.fighters[1].health = 30;
  skipIntro(match);
  // Kora attacks relentlessly; Bryn never blocks. Loop until the KO
  // banner is up, then hold it so the frame shows the winner standing.
  let step = 0;
  for (; step < 30 / STEP; step += 1) {
    if (match.phase === 'roundEnd') break;
    const p1 = emptyInput();
    const gap = Math.abs(match.fighters[1].x - match.fighters[0].x);
    const busy = match.fighters[0].attack !== null;
    // Chase until in kick range, then kick on a steady rhythm.
    if (!busy && gap > 170) p1.right = true;
    else if (!busy && step % 34 === 0) p1.kick = true;
    else if (!busy && step % 34 === 17) p1.jab = true;
    stepMatch(match, [p1, emptyInput()], STEP);
  }
  stepIdle(match, 0.4);
  return { screen: SCREEN.PLAY };
}

function stageTitleScene(match) {
  startRound(match);
  skipIntro(match, 0.5);
  return { screen: SCREEN.TITLE };
}

const SCENES = {
  fight: stageFightScene,
  ko: stageKoScene,
  cpu: stageCpuScene,
  title: stageTitleScene,
};

/** Put `match` into the named scene and say which screen to draw. */
export function stageShot(name, match) {
  const stage = SCENES[name] || SCENES.title;
  return stage(match);
}

export function createShotMatch() {
  return createMatch(20261129);
}
