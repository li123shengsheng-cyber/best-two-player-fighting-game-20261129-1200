// Ember Clash — entry program (main.ts).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts (the kit's copy, unchanged).
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Node 22.18+ runs this TypeScript as-is; nothing is installed.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The kit's limits for what an entry may hand in.
const GAME_LIMITS = { entries: 993, bytes: 48 * 1024 * 1024 };
const SHOT_LIMITS = { min: 3, max: 4, bytes: 256 * 1024 };

// The dossier options the kit's buildDossier expects.
const DOSSIER_OPTIONS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Walk a tree without recursion: count every entry and add up file sizes.
function treeStats(rootDir) {
  const total = { entries: 0, bytes: 0 };
  const stack = [rootDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const st = statSync(path);
      total.entries += 1;
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) total.bytes += st.size;
      else throw new Error(`main.ts: ${path} is not a plain file or directory`);
    }
  }
  return total;
}

function checkGame() {
  const problems = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  if (existsSync(gameDir)) {
    const { entries, bytes } = treeStats(gameDir);
    if (entries > GAME_LIMITS.entries) problems.push(`game/ has ${entries} entries (max ${GAME_LIMITS.entries})`);
    if (bytes > GAME_LIMITS.bytes) problems.push(`game/ is ${bytes} bytes (max 48 MiB)`);
  }
  return problems;
}

function checkScreenshots() {
  const problems = [];
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (shots.length < SHOT_LIMITS.min || shots.length > SHOT_LIMITS.max) {
      problems.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
    }
    for (const name of shots) {
      if (statSync(join(shotsDir, name)).size > SHOT_LIMITS.bytes) {
        problems.push(`screenshots/${name} is over 256 KiB`);
      }
    }
  }
  return problems;
}

function publish() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier() {
  try {
    writeFileSync(
      join(out, 'dossier.json'),
      buildDossier(out, DOSSIER_OPTIONS),
    );
    console.log('main.ts: wrote dossier.json');
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}

const problems = [...checkGame(), ...checkScreenshots()];
if (problems.length > 0) {
  console.error(`main.ts: entry refused before copying:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exitCode = 1;
} else {
  publish();
  writeDossier();
}
