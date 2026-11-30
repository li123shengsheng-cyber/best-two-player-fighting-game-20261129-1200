// Ember Clash — everything drawn: the lantern-lit arena, the two
// fighters (vector-drawn, no image files), health/meter HUD, hit sparks,
// projectiles, banners and the title / match-end screens.
//
// The file is one small painter per job. drawMatch is the only conductor:
// stage, then fighters and effects, then the banner and the controls.
import { ARENA, FIGHTER, ROUND } from './config.js';
import { POSE } from './fighters.js';
import { MATCH_PHASE } from './combat.js';

export const SCREEN = Object.freeze({ TITLE: 'title', PLAY: 'play', OVER: 'over' });

// A rounded rectangle path, traced corner by corner from a table so the
// four arcs never drift out of sync with each other.
function roundRect(ctx, x, y, w, h, r) {
  const corners = [
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
    [x, y, x + w, y],
  ];
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  for (const [cx, cy, nx, ny] of corners) ctx.arcTo(cx, cy, nx, ny, r);
  ctx.closePath();
}

// --- The stage -----------------------------------------------------------

function paintSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  sky.addColorStop(0, '#1b1030');
  sky.addColorStop(0.55, '#4a1e3a');
  sky.addColorStop(1, '#120a1e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
}

function paintRooftops(ctx) {
  // Distant rooftops — dark silhouettes, never busy.
  ctx.fillStyle = '#241338';
  for (let i = 0; i < 7; i += 1) {
    const x = 60 + i * 180;
    ctx.fillRect(x, 430, 130, 170);
    ctx.beginPath();
    ctx.moveTo(x - 12, 430);
    ctx.lineTo(x + 65, 392);
    ctx.lineTo(x + 142, 430);
    ctx.closePath();
    ctx.fill();
  }
}

function paintLanterns(ctx, t) {
  for (let i = 0; i < 9; i += 1) {
    const x = 90 + i * 140;
    const y = 300 + (i % 3) * 40;
    const sway = Math.sin(t * 0.8 + i * 1.7) * 4;
    const glow = ctx.createRadialGradient(x + sway, y, 4, x + sway, y, 46);
    glow.addColorStop(0, 'rgba(255,150,60,0.55)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x + sway - 46, y - 46, 92, 92);
    ctx.fillStyle = i % 2 ? '#ff7a3c' : '#ffb347';
    ctx.beginPath();
    ctx.ellipse(x + sway, y, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintFloor(ctx) {
  // Warm wooden boards with a painted centre circle.
  ctx.fillStyle = '#5a3220';
  ctx.fillRect(0, ARENA.floorY, ARENA.width, ARENA.height - ARENA.floorY);
  ctx.fillStyle = '#6d3d27';
  for (let x = 0; x < ARENA.width; x += 96) ctx.fillRect(x, ARENA.floorY, 3, ARENA.height - ARENA.floorY);
  // The painted centre circle sits low on the floor, well clear of the
  // controls text at the bottom of the screen (glyph tops ~657).
  ctx.strokeStyle = 'rgba(255,179,71,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(640, ARENA.floorY + 28, 330, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,179,71,0.25)';
  ctx.beginPath();
  ctx.ellipse(640, ARENA.floorY + 28, 250, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStage(ctx, t) {
  paintSky(ctx);
  paintRooftops(ctx);
  paintLanterns(ctx, t);
  paintFloor(ctx);
}

// --- One fighter ---------------------------------------------------------
//
// A fighter is drawn facing right in local space (the caller mirrors it
// with scale), from a fixed set of body parts so each pose — idle bob,
// walk, jump, punch, kick, uppercut, block, hit, KO — reads at a glance.
// Kora gets fox ears + tail, Bryn a badger stripe.

// The per-pose offsets every body part shares: vertical bob, crouch
// depth, whether the body lies flat, and whether a hit is flashing.
function poseMetrics(f, t) {
  const def = f.def;
  const bob = f.pose === POSE.WALK ? Math.sin(f.walkPhase) * def.walkBob
    : f.pose === POSE.IDLE ? Math.sin(t * 2.4 + (def.id === 'kora' ? 0 : 2)) * 3 : 0;
  const crouch = f.pose === POSE.CROUCH || f.pose === POSE.BLOCK ? 22 : 0;
  return { bob, crouch, ko: f.pose === POSE.KO, flash: f.flash > 0 };
}

function paintTail(ctx, f, m) {
  const def = f.def;
  const { bob } = m;
  ctx.fillStyle = m.flash ? def.body : def.dark;
  ctx.beginPath();
  if (def.id === 'kora') {
    // Fox: big and upright.
    ctx.moveTo(-34, -78 + bob);
    ctx.quadraticCurveTo(-86, -120 + bob, -70, -52 + bob);
    ctx.quadraticCurveTo(-52, -66 + bob, -34, -78 + bob);
  } else {
    // Badger: short and low.
    ctx.moveTo(-34, -60 + bob);
    ctx.quadraticCurveTo(-66, -66 + bob, -62, -44 + bob);
    ctx.quadraticCurveTo(-46, -48 + bob, -34, -60 + bob);
  }
  ctx.fill();
  if (def.id === 'kora') {
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.ellipse(-66, -88 + bob, 12, 16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintLegs(ctx, f, m) {
  const def = f.def;
  const { bob, crouch } = m;
  const step = f.pose === POSE.WALK ? Math.sin(f.walkPhase) * 14 : 0;
  ctx.fillStyle = m.flash ? def.body : def.dark;
  ctx.fillRect(-26 + step, -58 + crouch, 18, 58 - crouch);
  ctx.fillRect(8 - step, -58 + crouch, 18, 58 - crouch);
  ctx.fillStyle = def.trim;
  ctx.fillRect(-26 + step, -8, 18, 8);
  ctx.fillRect(8 - step, -8, 18, 8);
}

function paintTorso(ctx, f, m) {
  const def = f.def;
  const { bob, crouch } = m;
  // A hit tints the fighter toward their accent colour — a visible flash
  // that never hides who they are.
  const body = m.flash ? def.accent : def.body;
  ctx.fillStyle = body;
  roundRect(ctx, -34, -128 + bob + crouch * 0.4, 68, 76, 16);
  ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-20, -128 + bob + crouch * 0.4, 40, 10);
  return body;
}

// The reaching arm for jab and fireball: fist extended, back arm tucked.
function paintReachArm(ctx, body, armY, ext, accent) {
  ctx.fillStyle = body;
  ctx.fillRect(20, armY, 34 + ext, 16);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(58 + ext, armY + 8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.fillRect(-40, armY + 18, 18, 40);
}

// Roundhouse: the leg extends instead of the arm.
function paintKickLeg(ctx, f, m) {
  const def = f.def;
  const { crouch } = m;
  ctx.fillStyle = m.flash ? def.body : def.dark;
  ctx.fillRect(20, -66 + crouch, 86, 16);
  ctx.fillStyle = def.trim;
  ctx.fillRect(96, -66 + crouch, 14, 16);
}

// Uppercut: the arm drives straight up, fist glowing.
function paintUpperArm(ctx, body, armY, accent) {
  ctx.fillStyle = body;
  ctx.fillRect(16, armY - 52, 18, 56);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(25, armY - 56, 11, 0, Math.PI * 2);
  ctx.fill();
}

function paintArms(ctx, f, m, body, t) {
  const def = f.def;
  const { bob } = m;
  const armY = -112 + bob;
  if (f.attack) {
    const a = f.attack;
    if (a.name === 'kick') {
      paintKickLeg(ctx, f, m);
      ctx.fillStyle = body;
      ctx.fillRect(-40, armY, 18, 44);
    } else if (a.name === 'upper') {
      paintUpperArm(ctx, body, armY, def.accent);
    } else {
      const ext = a.name === 'jab' ? 58 : 34;
      paintReachArm(ctx, body, armY, ext, def.accent);
    }
    return;
  }
  ctx.fillStyle = body;
  if (f.pose === POSE.BLOCK) {
    ctx.fillRect(18, armY - 6, 16, 52);
    ctx.fillRect(30, armY - 30, 16, 52);
    ctx.fillStyle = def.accent;
    ctx.fillRect(30, armY - 30, 16, 8);
  } else if (f.pose === POSE.HIT) {
    ctx.fillRect(-44, armY - 14, 18, 44);
    ctx.fillRect(26, armY - 30, 18, 44);
  } else {
    const swing = f.pose === POSE.WALK ? Math.sin(f.walkPhase) * 8 : Math.sin(t * 2.4) * 3;
    ctx.fillRect(-40, armY + swing, 18, 46);
    ctx.fillRect(24, armY - swing, 18, 46);
  }
}

function paintHead(ctx, f, m) {
  const def = f.def;
  const { bob, ko } = m;
  // A hit tints the fighter toward their accent colour here too.
  const body = m.flash ? def.accent : def.body;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(6, -152 + bob, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.ear;
  ctx.beginPath();
  ctx.moveTo(-16, -172 + bob); ctx.lineTo(-10, -196 + bob); ctx.lineTo(0, -176 + bob); ctx.closePath();
  ctx.moveTo(12, -178 + bob); ctx.lineTo(22, -198 + bob); ctx.lineTo(30, -172 + bob); ctx.closePath();
  ctx.fill();
  if (def.id === 'bryn') {
    ctx.fillStyle = def.trim;
    ctx.fillRect(-2, -182 + bob, 14, 34);
  } else {
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.ellipse(26, -146 + bob, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes: determined glare, or X eyes when KO'd.
  ctx.fillStyle = '#14100c';
  if (ko) {
    ctx.strokeStyle = '#14100c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, -160 + bob); ctx.lineTo(20, -150 + bob);
    ctx.moveTo(20, -160 + bob); ctx.lineTo(8, -150 + bob);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(16, -156 + bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(17.5, -157.5 + bob, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFighter(ctx, f, t) {
  const m = poseMetrics(f, t);
  const baseY = ARENA.floorY - f.y;
  ctx.save();
  ctx.translate(f.x, baseY);
  ctx.scale(f.facing, 1);
  if (m.ko) {
    ctx.rotate(-Math.PI / 2 + 0.12);
    ctx.translate(0, -14);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  paintTail(ctx, f, m);
  paintLegs(ctx, f, m);
  const body = paintTorso(ctx, f, m);
  paintArms(ctx, f, m, body, t);
  paintHead(ctx, f, m);
  ctx.restore();
}

// --- HUD -----------------------------------------------------------------

function drawBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d12';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = frac < 0.25 ? '#ff3b30' : color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 3);
}

function paintPlates(ctx, match) {
  const [a, b] = match.fighters;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = a.def.accent;
  ctx.fillText(`P1 · ${a.def.name} — ${a.def.title}`, 48, 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = b.def.accent;
  // Solo mode: the second plate names the CPU, not a second player.
  ctx.fillText(match.mode === 'cpu' ? `CPU · ${b.def.name} — ${b.def.title}` : `${b.def.title} — ${b.def.name} · P2`, 1232, 52);
  ctx.textAlign = 'left';
  drawBar(ctx, 48, 64, 480, 26, a.health / 100, '#ff5a3c', false);
  drawBar(ctx, 752, 64, 480, 26, b.health / 100, '#4da3ff', true);
  drawBar(ctx, 48, 98, 300, 10, a.meter / 100, '#ffb347', false);
  drawBar(ctx, 932, 98, 300, 10, b.meter / 100, '#ffb347', true);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('METER — T / \' for EMBER FIREBALL (50)', 48, 134);
  ctx.textAlign = 'right';
  ctx.fillText('METER — T / \' for EMBER FIREBALL (50)', 1232, 134);
}

function paintTimer(ctx, match) {
  const [a, b] = match.fighters;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d0714';
  ctx.beginPath();
  ctx.arc(640, 78, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(Math.max(0, match.timer))), 640, 92);
  for (let i = 0; i < ROUND.winsToTake; i += 1) {
    ctx.fillStyle = i < a.roundsWon ? '#ffb347' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(560 - i * 26, 78, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.roundsWon ? '#ffb347' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(720 + i * 26, 78, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#e8d9ff';
  ctx.fillText(`ROUND ${match.round}`, 640, 140);
}

function drawHud(ctx, match) {
  paintPlates(ctx, match);
  paintTimer(ctx, match);
}

// --- Banner, effects, controls -------------------------------------------

function drawBanner(ctx, text, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,4,18,0.55)';
  ctx.fillRect(0, 268, ARENA.width, 120);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = '#ff5a3c';
  ctx.shadowBlur = 26;
  ctx.fillText(text, 640, 330);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(sub, 640, 368);
  }
  ctx.restore();
}

// Which banner, if any, the current screen and phase call for.
function bannerFor(match, screen) {
  if (screen === SCREEN.TITLE) {
    return ['EMBER CLASH', 'Two fighters. One lantern-lit arena. Best of three rounds.'];
  }
  if (match.phase === MATCH_PHASE.INTRO) {
    return [match.banner, 'First to 2 rounds — block, dash, read your rival'];
  }
  if (match.phase === MATCH_PHASE.ROUND_END) {
    const done = match.winner.roundsWon >= ROUND.winsToTake;
    return [match.banner, done ? 'Match over — press ENTER for a rematch' : 'Next round begins shortly'];
  }
  if (match.phase === MATCH_PHASE.MATCH_END) {
    return [match.banner, 'Press ENTER to fight again'];
  }
  if (match.banner === 'FIGHT!' && match.phaseTime < 0.5) {
    return ['FIGHT!', ''];
  }
  return null;
}

function paintProjectiles(ctx, match) {
  for (const p of match.projectiles) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 10);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(0.5, 'rgba(255,110,40,0.7)');
    g.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintSparks(ctx, match) {
  // Hit sparks, drawn as little starbursts so a landed blow reads even
  // when the contact sheet shrinks the frame.
  for (const s of match.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    const r = s.size + 4;
    ctx.beginPath();
    ctx.moveTo(s.x - r, s.y); ctx.lineTo(s.x + r, s.y);
    ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x, s.y + r);
    ctx.moveTo(s.x - r * 0.7, s.y - r * 0.7); ctx.lineTo(s.x + r * 0.7, s.y + r * 0.7);
    ctx.moveTo(s.x + r * 0.7, s.y - r * 0.7); ctx.lineTo(s.x - r * 0.7, s.y + r * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#fff7cc';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawControls(ctx, match) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · R uppercut · T fireball · Shift dash', 640, 668);
  // Solo mode: Bryn is the CPU, so the second line says so instead of
  // listing keys nobody presses.
  ctx.fillText(match.mode === 'cpu'
    ? 'CPU plays BRYN — he blocks, dashes back and throws fireballs on his own'
    : 'P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / uppercut · \' fireball · Shift dash', 640, 692);
  // Mouse pads. In solo mode the right pad belongs to the CPU, so it
  // says so instead of listing clicks nobody can make.
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 24, 636, 300, 60, 10);
  ctx.fill();
  roundRect(ctx, 956, 636, 300, 60, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('P1 CLICK: JAB · KICK · BLOCK', 174, 672);
  ctx.fillText(match.mode === 'cpu' ? 'CPU PLAYS BRYN' : 'P2 CLICK: JAB · KICK · BLOCK', 1106, 672);
  ctx.restore();
}

export function drawMatch(ctx, match, screen, t) {
  ctx.save();
  if (match.shake > 0) ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  drawStage(ctx, t);
  if (screen === SCREEN.TITLE) {
    drawHud(ctx, match);
    for (const f of match.fighters) drawFighter(ctx, f, t);
    const [title, sub] = bannerFor(match, screen);
    drawBanner(ctx, title, sub);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press 1 — SOLO vs CPU · Press 2 — TWO PLAYERS · ENTER — two players', 640, 430);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#e8d9ff';
    ctx.fillText('Jab, kick, uppercut and a 50-meter ember fireball — block to cut damage to a quarter.', 640, 462);
    ctx.restore();
    return;
  }
  drawHud(ctx, match);
  for (const f of match.fighters) drawFighter(ctx, f, t);
  paintProjectiles(ctx, match);
  paintSparks(ctx, match);
  const banner = bannerFor(match, screen);
  if (banner) drawBanner(ctx, banner[0], banner[1]);
  drawControls(ctx, match);
  ctx.restore();
}
