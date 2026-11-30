# Ember Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/li123shengsheng-cyber/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/li123shengsheng-cyber/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original 2D fighting game for two players sharing one keyboard (with
mouse pads as a backup) — or solo against the CPU — running entirely from
static files and making no network requests at all.

**The fighters:** Kora the Ember Fox — fast, light, quick jabs — against
Bryn the Storm Badger — slow, heavy, harder hits. They meet in a
lantern-lit arena for a best-of-three, 60 seconds a round.

## How to play

Serve `game/` from any static server, e.g. `node serve.ts`, then open
http://localhost:8080.

On the title screen press **1** for a solo match against the CPU
(Bryn blocks, dashes back, closes in and throws fireballs on his own),
**2** for two players, or **Enter** for two players. P or pause, M mutes.

| | Player 1 (Kora) | Player 2 (Bryn) |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S | ↓ |
| Jab (fast, short) | F | , |
| Kick (longer, slower) | G | . |
| Uppercut (launcher) | R | / |
| Ember fireball (50 meter) | T | ' |
| Dash | Left Shift | Right Shift |

Mouse: click the on-screen pads in the bottom corners for jab / kick /
block. Enter starts or rematches, P pauses, M mutes.

## Depth

- Every move has its own reach, startup, recovery and knockback; the
  uppercut launches, the kick out-ranges the jab but recovers slowly.
- Solo mode: the CPU reads the gap, guards incoming blows, dashes back
  out of pressure and spends a full meter on a fireball from range.
- Blocking cuts damage to a quarter and builds meter; landing hits builds
  meter toward the 50-meter ember fireball projectile.
- Hitstop freezes both fighters on a landed blow, hit sparks and screen
  shake sell the impact, and fighters always face each other.
- Best of three rounds; a round ends by KO or on time (higher health wins,
  ties go to the judges).

## Files

- `game/index.html` — the page; `game/src/main.js` — game loop
- `game/src/config.js` — all tuning numbers and the seeded RNG
- `game/src/fighters.js` — fighter definitions and per-fighter state
- `game/src/combat.js` — rounds, movement, attacks, projectiles, KOs
- `game/src/cpu.js` — the solo opponent: Bryn's brain (approach, guard,
  back-dash, fireball) driving player 2's pad
- `game/src/input.js` — keyboard + mouse controls
- `game/src/audio.js` — synthesized WebAudio effects and title music
- `game/src/render.js` — stage, fighters, HUD, sparks, banners
- `game/src/shots.js` — deterministic staged scenes for screenshots
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 3 real renders of the game's own code (title, mid-fight, KO)

## Screenshots

`?shot=title|fight|ko|cpu` stages one deterministic frame from the real match
simulation (seeded, scripted inputs) and draws it once — that is how the
screenshots in `screenshots/` were taken. The scenes run from seed
20261129, so re-opening the same `?shot=` URL always shows the same
frame. The `cpu` scene plays the solo match, with Bryn driven by the CPU
brain.

## License

MIT — see `LICENSE`.
