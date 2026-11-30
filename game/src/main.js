// Ember Clash — the live game loop: fixed-timestep simulation, keyboard
// + mouse input, synthesized sound, canvas rendering, and the title /
// fight / rematch flow. ?shot=title|fight|ko renders one staged frame
// instead (used for the screenshots) and then stops.
//
// Everything the loop needs lives in one game object built by
// createGame; the frame function only reads and advances it.
import { ARENA } from './config.js';
import { createMatch, startRound, stepMatch, MATCH_PHASE } from './combat.js';
import { createCpuBrain, cpuInput } from './cpu.js';
import { createInput, attachKeyboard, attachMousePads, pollInputs } from './input.js';
import { sfx, unlockAudio, toggleMute, startMusic, stopMusic } from './audio.js';
import { drawMatch, SCREEN } from './render.js';
import { stageShot, createShotMatch } from './shots.js';

const STEP = 1 / 60;

function createGame() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = ARENA.width;
  canvas.height = ARENA.height;
  const params = new URLSearchParams(location.search);
  const shotName = params.get('shot');
  const game = {
    canvas,
    ctx,
    statusEl: document.getElementById('status'),
    shotName,
    match: shotName ? createShotMatch() : createMatch((Date.now() % 100000) | 0),
    input: createInput(),
    mode: 'versus', // 'versus' = two players, 'cpu' = solo vs the CPU
    cpuBrain: createCpuBrain(),
    screen: SCREEN.TITLE,
    paused: false,
    lastHealth: [100, 100],
    lastTime: performance.now(),
    acc: 0,
  };
  attachKeyboard(game.input, window);
  attachMousePads(game.input, canvas);
  return game;
}

function announce(game, text) {
  if (game.statusEl) game.statusEl.textContent = text;
}

// A fresh match for a new fight, keeping the same game object: new
// fighters, round one, a fresh seeded stream, then the intro. `mode`
// picks the opponent: 'versus' for two players, 'cpu' for a solo match
// where Bryn is driven by the CPU brain.
function restartMatch(game, mode = game.mode) {
  const fresh = createMatch((Date.now() % 100000) | 0);
  game.mode = mode;
  game.cpuBrain = createCpuBrain();
  game.match.fighters = fresh.fighters;
  game.match.round = 1;
  game.match.rng = fresh.rng;
  game.match.mode = mode;
  startRound(game.match);
  game.screen = SCREEN.PLAY;
  stopMusic();
  sfx.round();
  announce(game, mode === 'cpu' ? 'Solo vs CPU. Round 1. Fight!' : 'Round 1. Fight!');
}

// Enter / pause / mute keys, read once per frame. 1 starts solo vs the
// CPU, 2 two-player; Enter starts with the mode already picked.
function handleMetaKeys(game) {
  const { input, match } = game;
  if (input.soloPressed) {
    input.soloPressed = false;
    unlockAudio();
    if (game.screen === SCREEN.TITLE || match.phase === MATCH_PHASE.MATCH_END) {
      restartMatch(game, 'cpu');
    }
  }
  if (input.versusPressed) {
    input.versusPressed = false;
    unlockAudio();
    if (game.screen === SCREEN.TITLE || match.phase === MATCH_PHASE.MATCH_END) {
      restartMatch(game, 'versus');
    }
  }
  if (input.startPressed) {
    input.startPressed = false;
    unlockAudio();
    if (game.screen === SCREEN.TITLE || match.phase === MATCH_PHASE.MATCH_END) {
      restartMatch(game);
    }
  }
  if (input.pausePressed) {
    input.pausePressed = false;
    game.paused = !game.paused;
    announce(game, game.paused ? 'Paused' : 'Resumed');
  }
  if (input.mutePressed) {
    input.mutePressed = false;
    announce(game, toggleMute() ? 'Sound off' : 'Sound on');
  }
}

// One fixed step, plus the sound cues for whatever just happened: a hit
// landed, a round ended, or the intro gave way to the fight.
function advanceSim(game) {
  const { match } = game;
  const inputs = pollInputs(game.input);
  // Solo mode: Bryn's pad comes from the CPU brain, not the keyboard.
  if (game.mode === 'cpu') {
    inputs[1] = cpuInput(match, match.fighters[1], match.fighters[0], game.cpuBrain, STEP);
  }
  const before = match.phase;
  stepMatch(match, inputs, STEP);
  const [a, b] = match.fighters;
  if (a.health < game.lastHealth[0] || b.health < game.lastHealth[1]) sfx.hit();
  if (match.phase === MATCH_PHASE.ROUND_END && before !== MATCH_PHASE.ROUND_END) sfx.ko();
  if (match.phase === MATCH_PHASE.FIGHT && before === MATCH_PHASE.INTRO) sfx.round();
  game.lastHealth = [a.health, b.health];
}

function frame(game, now) {
  requestAnimationFrame((t) => frame(game, t));
  let dt = (now - game.lastTime) / 1000;
  game.lastTime = now;
  if (dt > 0.1) dt = 0.1;

  handleMetaKeys(game);

  if (!game.paused && game.screen === SCREEN.PLAY) {
    game.acc += dt;
    while (game.acc >= STEP) {
      game.acc -= STEP;
      advanceSim(game);
    }
  } else {
    pollInputs(game.input);
  }

  const seconds = now / 1000;
  drawMatch(game.ctx, game.match, game.screen, seconds);
  if (game.screen === SCREEN.PLAY && game.match.phase === MATCH_PHASE.MATCH_END) {
    const name = game.match.winner ? game.match.winner.def.name : '';
    announce(game, `${name} wins the match. Press Enter for a rematch.`);
  }
}

// Screenshot mode: stage the scene, draw exactly one frame, stop.
function runShotMode(game) {
  const staged = stageShot(game.shotName, game.match);
  game.screen = staged.screen;
  drawMatch(game.ctx, game.match, game.screen, 1.25);
  document.title = `Ember Clash — ${game.shotName}`;
}

const game = createGame();
if (game.shotName) {
  runShotMode(game);
} else {
  startMusic();
  requestAnimationFrame((t) => frame(game, t));
}
