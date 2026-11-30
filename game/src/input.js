// Ember Clash — keyboard and mouse input.
// Player 1 (left): A/D move, W jump, S block/crouch, F jab, G kick,
// R uppercut, T ember fireball (50 meter), Shift dash.
// Player 2 (right): Arrow keys move/jump/block, "," jab, "." kick,
// "/" uppercut, "'" ember fireball, Right-Shift dash.
// Mouse: click the on-screen buttons to jab/kick/block, or click a
// fighter to nudge them. Enter starts / restarts, P pauses, M mutes.
// 1 starts a solo match against the CPU, 2 a two-player match.
import { emptyInput } from './combat.js';

// One row per key: [event.code, player, action]. The map below is built
// from this table, so adding a binding never means touching the handlers.
const BINDINGS = [
  ['KeyA', 0, 'left'], ['KeyD', 0, 'right'], ['KeyW', 0, 'jump'], ['KeyS', 0, 'down'],
  ['KeyF', 0, 'jab'], ['KeyG', 0, 'kick'], ['KeyR', 0, 'upper'], ['KeyT', 0, 'ember'],
  ['ShiftLeft', 0, 'dash'],
  ['ArrowLeft', 1, 'left'], ['ArrowRight', 1, 'right'], ['ArrowUp', 1, 'jump'], ['ArrowDown', 1, 'down'],
  ['Comma', 1, 'jab'], ['Period', 1, 'kick'], ['Slash', 1, 'upper'], ['Quote', 1, 'ember'],
  ['ShiftRight', 1, 'dash'],
];
const KEY_MAP = new Map(BINDINGS.map(([code, player, action]) => [code, { player, action }]));

// Keys the browser would otherwise scroll or activate with.
const SWALLOWED = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

export function createInput() {
  const pair = () => [new Set(), new Set()];
  return {
    held: pair(),
    pressed: pair(),
    blockHeld: [false, false],
    pausePressed: false,
    mutePressed: false,
    startPressed: false,
    soloPressed: false,
    versusPressed: false,
  };
}

export function attachKeyboard(input, target) {
  target.addEventListener('keydown', (event) => {
    if (SWALLOWED.includes(event.code)) event.preventDefault();
    const binding = KEY_MAP.get(event.code);
    if (binding) {
      if (!event.repeat) input.pressed[binding.player].add(binding.action);
      input.held[binding.player].add(binding.action);
      if (binding.action === 'down') input.blockHeld[binding.player] = true;
    }
    if (event.code === 'Enter') input.startPressed = true;
    if (event.code === 'KeyP') input.pausePressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'Digit1') input.soloPressed = true;
    if (event.code === 'Digit2') input.versusPressed = true;
  });
  target.addEventListener('keyup', (event) => {
    const binding = KEY_MAP.get(event.code);
    if (binding) {
      input.held[binding.player].delete(binding.action);
      if (binding.action === 'down') input.blockHeld[binding.player] = false;
    }
  });
}

// Read one player's held/pressed keys into a combat input, then clear the
// edge-triggered presses so a jab fires exactly once. Held keys map
// straight across; pressed keys map straight across; block comes from the
// held-down state, which the mouse pads can also set.
const HELD_KEYS = ['left', 'right', 'down'];
const PRESSED_KEYS = ['jump', 'dash', 'jab', 'kick', 'upper', 'ember'];

function readPad(input, p) {
  const held = input.held[p];
  const pressed = input.pressed[p];
  const pad = emptyInput();
  for (const key of HELD_KEYS) pad[key] = held.has(key);
  for (const key of PRESSED_KEYS) pad[key] = pressed.has(key);
  pad.block = input.blockHeld[p];
  input.pressed[p].clear();
  return pad;
}

export function pollInputs(input) {
  return [readPad(input, 0), readPad(input, 1)];
}

// Clickable on-screen pads so the game is playable with a mouse alone.
// Each half of the bottom strip belongs to one fighter; within it, the
// first slice jabs, the second kicks, and the rest holds block.
const PAD_ZONES = [
  { edge: 0.14, action: 'jab' },
  { edge: 0.28, action: 'kick' },
];

export function attachMousePads(input, canvas) {
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (y < 0.86) return;
    const p = x < 0.5 ? 0 : 1;
    const zone = PAD_ZONES.find((z) => (x % 0.5) < z.edge);
    if (zone) input.pressed[p].add(zone.action);
    else input.blockHeld[p] = true;
  });
  canvas.addEventListener('pointerup', () => {
    input.blockHeld[0] = input.held[0].has('down');
    input.blockHeld[1] = input.held[1].has('down');
  });
}
