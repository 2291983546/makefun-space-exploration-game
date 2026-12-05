// Every pixel of Veilbound: the starfield and the star, the eight worlds with
// their own seas and storms, the ship and its flame, the HUD with fuel, hull,
// data, credits and chart progress, the discovery log, the minimap, and the
// title, pause, complete and game-over screens.

import { CONFIG, PALETTE } from './config.js';
import { mulberry32 } from './random.js';
import { chartedCount, planetPosition, stationPosition } from './world.js';
import { formatClock, recentLog } from './log.js';

function cameraFor(state) {
  const w = state.view.w;
  const h = state.view.h;
  const scale = Math.min(w / CONFIG.viewWidth, h / CONFIG.viewHeight);
  return { scale, x: state.ship.x - w / 2 / scale, y: state.ship.y - h / 2 / scale };
}

export function render(state) {
  const { ctx, view } = state;
  const cam = cameraFor(state);
  state.cam = cam;
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, view.w, view.h);

  ctx.save();
  const shakeX = state.ship.shake > 0 ? (Math.random() - 0.5) * 7 * state.ship.shake : 0;
  const shakeY = state.ship.shake > 0 ? (Math.random() - 0.5) * 7 * state.ship.shake : 0;
  ctx.translate(-cam.x * cam.scale + shakeX, -cam.y * cam.scale + shakeY);
  ctx.scale(cam.scale, cam.scale);
  drawStarfield(ctx, state);
  drawStar(ctx, state);
  drawOrbits(ctx, state);
  drawAnomalies(ctx, state);
  drawStation(ctx, state);
  drawCaches(ctx, state);
  drawAsteroids(ctx, state);
  drawPlanets(ctx, state);
  drawNavLine(ctx, state);
  drawShip(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  drawMinimap(ctx, state);
  if (state.phase === 'playing' || state.phase === 'paused') {
    drawHud(ctx, state);
    drawLogPanel(ctx, state);
    drawPrompt(ctx, state);
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
  if (state.phase === 'complete') drawComplete(ctx, state);
  if (state.phase === 'gameover') drawGameOver(ctx, state);
}

// ---- world ----

function drawStarfield(ctx, state) {
  const t = state.system.time;
  for (const s of state.system.stars) {
    const alpha = 0.45 + 0.35 * Math.sin(t * 0.8 + s.twinkle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, state) {
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, CONFIG.starRadius * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.starRadius * 3.2, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(-30, -30, 8, 0, 0, CONFIG.starRadius);
  body.addColorStop(0, '#fff7d6');
  body.addColorStop(0.55, '#ffd166');
  body.addColorStop(1, '#ff7b2f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.starRadius, 0, Math.PI * 2);
  ctx.fill();

  // The radiation zone: a warning ring around the star.
  ctx.strokeStyle = 'rgba(255, 90, 60, 0.35)';
  ctx.setLineDash([10, 14]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.radiationRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 120, 80, 0.75)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLAR RADIATION', 0, -CONFIG.radiationRadius - 12);
}

function drawOrbits(ctx, state) {
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of state.system.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlanets(ctx, state) {
  const t = state.system.time;
  for (const p of state.system.planets) {
    const pos = planetPosition(p, t);
    const rng = mulberry32(p.detailSeed);
    const grad = ctx.createRadialGradient(
      pos.x - p.size * 0.35, pos.y - p.size * 0.35, p.size * 0.1,
      pos.x, pos.y, p.size,
    );
    grad.addColorStop(0, p.color);
    grad.addColorStop(1, p.deep);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
    ctx.fill();

    // Surface detail: seeded patches, or storm bands on the gas giant.
    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
    ctx.clip();
    if (p.name === 'Nimbus') {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(40,10,80,0.25)';
        ctx.fillRect(pos.x - p.size, pos.y - p.size + (i * p.size * 2) / 5, p.size * 2, p.size * 0.32);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.beginPath();
        ctx.arc(pos.x + (rng() - 0.5) * p.size * 1.4, pos.y + (rng() - 0.5) * p.size * 1.4, p.size * (0.14 + rng() * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(pos.x - p.size * 0.3, pos.y - p.size * 0.3, p.size * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Atmosphere rim.
    ctx.strokeStyle = p.scanned ? 'rgba(74, 222, 128, 0.8)' : 'rgba(160, 200, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Name and chart state.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.scanned ? '#4ade80' : '#dce9ff';
    ctx.fillText(p.scanned ? `✓ ${p.name}` : p.name, pos.x, pos.y - p.size - 12);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c4';
    ctx.fillText(p.scanned ? 'CHARTED' : p.type, pos.x, pos.y + p.size + 18);

    // Scan in progress: a closing ring around the world.
    if (p.scanProgress > 0 && !p.scanned) {
      ctx.strokeStyle = '#5ee6ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.scanProgress);
      ctx.stroke();
      ctx.fillStyle = '#5ee6ff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`SCANNING ${Math.round(p.scanProgress * 100)}%`, pos.x, pos.y - p.size - 32);
    }
  }
}

function drawStation(ctx, state) {
  const pos = stationPosition(state.system.station, state.system.time);
  const t = state.system.time;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = '#5ee6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#0b1526';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5ee6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5ee6ff';
  ctx.fillText('WAYSTATION KESTREL', pos.x, pos.y - 42);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c4';
  ctx.fillText('dock · sell data · refuel · repair', pos.x, pos.y + 42);
}

function drawAnomalies(ctx, state) {
  const t = state.system.time;
  for (const a of state.system.anomalies) {
    if (a.scanned) continue;
    const pulse = 1 + 0.18 * Math.sin(t * 2.4);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = '#ff7ad9';
    ctx.lineWidth = 2;
    ctx.strokeRect(-11 * pulse, -11 * pulse, 22 * pulse, 22 * pulse);
    ctx.restore();
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7ad9';
    ctx.fillText(`◆ ${a.name}`, a.x, a.y - 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#8fa3c4';
    ctx.fillText('anomaly — scan for a bonus', a.x, a.y + 30);
  }
}

function drawCaches(ctx, state) {
  const t = state.system.time;
  for (const c of state.system.caches) {
    if (c.taken) continue;
    const bob = Math.sin(t * 2 + c.bob) * 4;
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(c.x - 8, c.y - 8 + bob, 16, 16);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(c.x - 12, c.y - 12 + bob, 24, 24);
    ctx.fillStyle = '#0b1526';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', c.x, c.y + 4 + bob);
  }
}

function drawAsteroids(ctx, state) {
  for (const rock of state.system.asteroids) {
    const rng = mulberry32(rock.seed);
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6b7280';
    ctx.strokeStyle = '#9aa7b5';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const points = 8;
    for (let i = 0; i < points; i++) {
      const ang = (i / points) * Math.PI * 2;
      const rad = rock.r * (0.72 + rng() * 0.5);
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawNavLine(ctx, state) {
  const ship = state.ship;
  if (!ship.autopilot) return;
  ctx.strokeStyle = 'rgba(94, 230, 255, 0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.autopilot.x, ship.autopilot.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#5ee6ff';
  ctx.beginPath();
  ctx.arc(ship.autopilot.x, ship.autopilot.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ship.autopilot.x - 18, ship.autopilot.y);
  ctx.lineTo(ship.autopilot.x + 18, ship.autopilot.y);
  ctx.moveTo(ship.autopilot.x, ship.autopilot.y - 18);
  ctx.lineTo(ship.autopilot.x, ship.autopilot.y + 18);
  ctx.stroke();
}

function drawShip(ctx, state) {
  const ship = state.ship;
  const blink = ship.invulnerable > 0 && Math.floor(state.system.time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting && !blink) {
    const flame = 16 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    grad.addColorStop(0, 'rgba(255, 200, 80, 0.95)');
    grad.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.fillStyle = '#e8f1ff';
  ctx.strokeStyle = '#5ee6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0b1526';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Scan-range ring, faint, so the pilot can feel the reach.
  ctx.strokeStyle = 'rgba(94, 230, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, CONFIG.scanRange, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / 1.6);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - (1.6 - f.life) * 34);
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#dce9ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y - 6);
}

function drawHud(ctx, state) {
  const { view } = state;
  const ship = state.ship;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, view.w, 46);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(view.w, 46.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  bar(ctx, 14, 26, 150, 10, ship.fuel / CONFIG.fuelMax, ship.fuel < 25 ? '#ff6b6b' : '#ffd166', 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 184, 26, 150, 10, ship.hull / CONFIG.hullMax, ship.hull < 30 ? '#ff6b6b' : '#4ade80', 'HULL', `${Math.round(ship.hull)}`);

  // bar() leaves textAlign at 'right' (its value labels); the counters below
  // are left-aligned, so reset it here or DATA lands on the HULL bar.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#5ee6ff';
  ctx.fillText(`DATA ${ship.data}`, 360, 34);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`CR ${ship.credits}`, 470, 34);
  const charted = chartedCount(state.system);
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`CHART ${charted}/8`, 570, 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#dce9ff';
  ctx.fillText(`T+ ${formatClock(state.elapsed)}`, view.w - 14, 34);
  ctx.fillStyle = '#8fa3c4';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD thrust · click to navigate · E scan · F dock · P pause', view.w - 120, 34);
}

function drawLogPanel(ctx, state) {
  const { view } = state;
  const w = 308;
  const x = view.w - w - 12;
  const y = 58;
  const lines = recentLog(state.log);
  const h = 30 + lines.length * 20;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▸ DISCOVERY LOG', x + 10, y + 20);
  ctx.font = '12.5px system-ui, sans-serif';
  lines.forEach((entry, i) => {
    const colors = { discovery: '#4ade80', danger: '#ff6b6b', dock: '#5ee6ff', info: '#dce9ff' };
    ctx.fillStyle = colors[entry.kind] ?? '#dce9ff';
    ctx.fillText(`${entry.time}  ${entry.text}`, x + 10, y + 44 + i * 20, w - 20);
  });
}

function drawPrompt(ctx, state) {
  const { view } = state;
  let text = null;
  if (state.scanTarget) {
    text = state.scanTarget.scanned
      ? null
      : `Press E to scan ${state.scanTarget.name} — ${state.scanTarget.type ?? 'anomaly'}`;
  } else if (state.nearStation) {
    text = 'Press F to dock at Waystation Kestrel — sell data · refuel · repair';
  } else if (state.ship.fuel <= 0) {
    text = 'OUT OF FUEL — drift to the station or a supply cache';
  } else if (state.inRadiation) {
    text = '⚠ SOLAR RADIATION — hull taking damage, pull away from the star';
  }
  if (!text) return;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(8, 14, 30, 0.85)';
  ctx.fillRect(view.w / 2 - tw / 2 - 16, view.h - 58, tw + 32, 34);
  ctx.strokeStyle = 'rgba(94, 230, 255, 0.5)';
  ctx.strokeRect(view.w / 2 - tw / 2 - 16, view.h - 58, tw + 32, 34);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(text, view.w / 2, view.h - 35);
}

function drawMinimap(ctx, state) {
  const { view } = state;
  const size = 148;
  const x = 14;
  const y = view.h - size - 14;
  const scale = size / 2 / (CONFIG.worldRadius + 60);
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x, y, size, size);
  const cx = x + size / 2;
  const cy = y + size / 2;
  const dot = (wx, wy) => [cx + wx * scale, cy + wy * scale];

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of state.system.planets) {
    const pos = planetPosition(p, state.system.time);
    const [mx, my] = dot(pos.x, pos.y);
    ctx.fillStyle = p.scanned ? '#4ade80' : '#dce9ff';
    ctx.beginPath();
    ctx.arc(mx, my, p.scanned ? 3 : 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const spos = stationPosition(state.system.station, state.system.time);
  const [sx, sy] = dot(spos.x, spos.y);
  ctx.fillStyle = '#5ee6ff';
  ctx.fillRect(sx - 3, sy - 3, 6, 6);
  for (const a of state.system.anomalies) {
    if (a.scanned) continue;
    const [ax, ay] = dot(a.x, a.y);
    ctx.fillStyle = '#ff7ad9';
    ctx.fillRect(ax - 2.5, ay - 2.5, 5, 5);
  }
  const [px, py] = dot(state.ship.x, state.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fa3c4';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VEIL SYSTEM', x + 4, y + 12);
}

// ---- screens ----

function overlay(ctx, view, alpha) {
  ctx.fillStyle = `rgba(3, 5, 12, ${alpha})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

function centerText(ctx, view, lines) {
  let y = view.h / 2 - (lines.length - 1) * 26;
  ctx.textAlign = 'center';
  for (const line of lines) {
    ctx.font = line.font;
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, view.w / 2, y);
    y += line.gap;
  }
}

function drawTitle(ctx, state) {
  const { view } = state;
  overlay(ctx, view, 0.62);
  centerText(ctx, view, [
    { text: 'V E I L B O U N D', font: 'bold 64px system-ui, sans-serif', color: '#ffd166', gap: 76 },
    { text: 'STAR CHART EXPEDITION', font: 'bold 22px system-ui, sans-serif', color: '#5ee6ff', gap: 44 },
    { text: 'Pilot a survey ship across the Veil system. Scan all eight worlds,', font: '17px system-ui, sans-serif', color: '#dce9ff', gap: 26 },
    { text: 'sell the data at Waystation Kestrel, and finish the star chart.', font: '17px system-ui, sans-serif', color: '#dce9ff', gap: 40 },
    { text: 'WASD / arrows — thrust      Click — set a nav course      E — scan      F — dock', font: '15px system-ui, sans-serif', color: '#8fa3c4', gap: 28 },
    { text: 'Fuel burns when you thrust. Asteroids hurt. The star burns hotter.', font: '15px system-ui, sans-serif', color: '#8fa3c4', gap: 52 },
    { text: '—  PRESS ENTER OR CLICK TO LAUNCH  —', font: 'bold 18px system-ui, sans-serif', color: '#4ade80', gap: 0 },
  ]);
}

function drawPaused(ctx, state) {
  const { view } = state;
  overlay(ctx, view, 0.55);
  centerText(ctx, view, [
    { text: 'PAUSED', font: 'bold 44px system-ui, sans-serif', color: '#dce9ff', gap: 40 },
    { text: 'Press P to keep flying', font: '16px system-ui, sans-serif', color: '#8fa3c4', gap: 0 },
  ]);
}

function drawComplete(ctx, state) {
  const { view } = state;
  overlay(ctx, view, 0.66);
  const s = state.score;
  centerText(ctx, view, [
    { text: '★  STAR CHART COMPLETE  ★', font: 'bold 46px system-ui, sans-serif', color: '#ffd166', gap: 60 },
    { text: 'All eight worlds of the Veil system are charted. The expedition is a triumph.', font: '17px system-ui, sans-serif', color: '#dce9ff', gap: 44 },
    { text: `SCORE  ${s.total}`, font: 'bold 30px system-ui, sans-serif', color: '#4ade80', gap: 40 },
    { text: `Survey data ${s.data}  ·  Credits ${s.credits}  ·  Time bonus ${s.timeBonus}  ·  Finished in ${formatClock(state.elapsed)}`, font: '16px system-ui, sans-serif', color: '#8fa3c4', gap: 52 },
    { text: '—  PRESS R TO FLY AGAIN  —', font: 'bold 18px system-ui, sans-serif', color: '#5ee6ff', gap: 0 },
  ]);
}

function drawGameOver(ctx, state) {
  const { view } = state;
  overlay(ctx, view, 0.66);
  centerText(ctx, view, [
    { text: 'SHIP LOST', font: 'bold 52px system-ui, sans-serif', color: '#ff6b6b', gap: 56 },
    { text: state.deathReason, font: '18px system-ui, sans-serif', color: '#dce9ff', gap: 40 },
    { text: `Worlds charted: ${chartedCount(state.system)} / 8      Data banked: ${state.ship.data}`, font: '16px system-ui, sans-serif', color: '#8fa3c4', gap: 52 },
    { text: '—  PRESS R TO TRY AGAIN  —', font: 'bold 18px system-ui, sans-serif', color: '#5ee6ff', gap: 0 },
  ]);
}
