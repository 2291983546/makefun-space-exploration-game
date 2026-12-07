// Every pixel of Veilbound: the starfield and the star, the eight worlds with
// their own seas and storms, the ship and its flame, the HUD with fuel, hull,
// data, credits and chart progress, the discovery log, the minimap, and the
// title, pause, complete and game-over screens.

import { COMET, CONFIG, PALETTE } from './config.js';
import { mulberry32 } from './random.js';
import { chartedCount, cometPosition, planetPosition, stationPosition } from './world.js';
import { formatClock, recentLog } from './log.js';

function cameraFor(state) {
  const w = state.view.w;
  const h = state.view.h;
  const scale = Math.min(w / CONFIG.viewWidth, h / CONFIG.viewHeight);
  return { scale, x: state.ship.x - w / 2 / scale, y: state.ship.y - h / 2 / scale };
}

// '#rrggbb' → 'rgba(r, g, b, alpha)', for tinting halos and rims from a
// planet's own colour.
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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
  drawNebulae(ctx, state);
  drawStarfield(ctx, state);
  drawStar(ctx, state);
  drawOrbits(ctx, state);
  drawComet(ctx, state);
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
    drawHints(ctx, state);
    drawLogPanel(ctx, state);
    drawPrompt(ctx, state);
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
  if (state.phase === 'complete') drawComplete(ctx, state);
  if (state.phase === 'gameover') drawGameOver(ctx, state);
}

// ---- world ----

function drawNebulae(ctx, state) {
  for (const n of state.system.nebulae) {
    const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.colors[0]);
    grad.addColorStop(1, n.colors[1]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarfield(ctx, state) {
  const t = state.system.time;
  for (const s of state.system.stars) {
    const alpha = 0.55 + 0.35 * Math.sin(t * 0.8 + s.twinkle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    // Bright stars get a small cross sparkle so the sky has landmarks.
    if (s.bright) {
      const len = s.r * 4.2;
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = s.tint;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x - len, s.y);
      ctx.lineTo(s.x + len, s.y);
      ctx.moveTo(s.x, s.y - len);
      ctx.lineTo(s.x, s.y + len);
      ctx.stroke();
    }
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

    // Soft atmosphere halo: a coloured glow wider than the world itself,
    // stronger on unscanned worlds so they stand out against the dark.
    const halo = ctx.createRadialGradient(pos.x, pos.y, p.size * 0.7, pos.x, pos.y, p.size * 2.1);
    halo.addColorStop(0, hexToRgba(p.color, p.scanned ? 0.20 : 0.34));
    halo.addColorStop(1, hexToRgba(p.color, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Surface detail, distinct per world so each planet reads at a glance.
    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.size, 0, Math.PI * 2);
    ctx.clip();
    if (p.name === 'Nimbus') {
      // Gas giant: stronger storm bands plus a great storm spot.
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(40,10,80,0.30)';
        ctx.fillRect(pos.x - p.size, pos.y - p.size + (i * p.size * 2) / 7, p.size * 2, p.size * 0.30);
      }
      ctx.fillStyle = 'rgba(255, 120, 90, 0.75)';
      ctx.beginPath();
      ctx.ellipse(pos.x + p.size * 0.28, pos.y + p.size * 0.22, p.size * 0.30, p.size * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 200, 160, 0.55)';
      ctx.beginPath();
      ctx.ellipse(pos.x + p.size * 0.28, pos.y + p.size * 0.22, p.size * 0.16, p.size * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.name === 'Cinder') {
      // Volcanic world: glowing lava cracks braid across the dark crust.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(pos.x + (rng() - 0.5) * p.size * 1.4, pos.y + (rng() - 0.5) * p.size * 1.4, p.size * (0.14 + rng() * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 140, 40, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 10;
      for (let i = 0; i < 3; i++) {
        const y0 = pos.y - p.size * 0.6 + i * p.size * 0.55 + (rng() - 0.5) * 8;
        ctx.beginPath();
        ctx.moveTo(pos.x - p.size, y0);
        ctx.bezierCurveTo(pos.x - p.size * 0.3, y0 + (rng() - 0.5) * 18, pos.x + p.size * 0.3, y0 + (rng() - 0.5) * 18, pos.x + p.size, y0 + (rng() - 0.5) * 10);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else if (p.name === 'Glacies') {
      // Ice world: bright polar caps and pale crevasse lines.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - p.size * 0.82, p.size * 0.62, p.size * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + p.size * 0.84, p.size * 0.55, p.size * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190, 225, 255, 0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const y0 = pos.y - p.size * 0.3 + i * p.size * 0.3;
        ctx.beginPath();
        ctx.moveTo(pos.x - p.size * 0.8, y0);
        ctx.lineTo(pos.x + p.size * 0.8, y0 + (rng() - 0.5) * 10);
        ctx.stroke();
      }
    } else if (p.name === 'Verdant') {
      // Jungle world: pale cloud swirls over the green canopy.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(pos.x + (rng() - 0.5) * p.size * 1.4, pos.y + (rng() - 0.5) * p.size * 1.4, p.size * (0.16 + rng() * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y0 = pos.y - p.size * 0.5 + i * p.size * 0.5;
        ctx.beginPath();
        ctx.moveTo(pos.x - p.size * 0.9, y0);
        ctx.quadraticCurveTo(pos.x, y0 - p.size * 0.28, pos.x + p.size * 0.9, y0 + p.size * 0.08);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    } else if (p.name === 'Umbra') {
      // Twilight world: one face in dawn light, the other in night.
      ctx.fillStyle = 'rgba(255, 190, 120, 0.30)';
      ctx.beginPath();
      ctx.arc(pos.x - p.size * 0.25, pos.y, p.size * 0.75, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(5, 5, 25, 0.55)';
      ctx.beginPath();
      ctx.arc(pos.x + p.size * 0.3, pos.y, p.size * 0.7, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.arc(pos.x - p.size * 0.3, pos.y - p.size * 0.3, p.size * 0.2, 0, Math.PI * 2);
      ctx.fill();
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
    ctx.strokeStyle = p.scanned ? 'rgba(74, 222, 128, 0.9)' : hexToRgba(p.color, 0.75);
    ctx.lineWidth = 2.5;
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

function drawComet(ctx, state) {
  const comet = state.system.comet;
  if (comet.scanned) return;
  const pos = cometPosition(comet, state.system.time);
  const t = state.system.time;
  const ux = Math.cos(pos.heading);
  const uy = Math.sin(pos.heading);
  const pulse = 1 + 0.15 * Math.sin(t * 3);

  // Fading tail: a trail of shrinking, dimming puffs behind the head.
  const tailStep = COMET.tailLength / 10;
  for (let i = 1; i <= 10; i++) {
    const f = i / 10;
    const tx = pos.x - ux * tailStep * i + Math.sin(t * 2 + i) * 3 * f;
    const ty = pos.y - uy * tailStep * i + Math.cos(t * 1.7 + i) * 3 * f;
    const grad = ctx.createRadialGradient(tx, ty, 0, tx, ty, 14 * (1 - f * 0.6));
    grad.addColorStop(0, `rgba(160, 220, 255, ${0.34 * (1 - f)})`);
    grad.addColorStop(1, 'rgba(160, 220, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, 14 * (1 - f * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing head.
  const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 34 * pulse);
  glow.addColorStop(0, 'rgba(220, 245, 255, 0.85)');
  glow.addColorStop(0.35, 'rgba(140, 210, 255, 0.35)');
  glow.addColorStop(1, 'rgba(140, 210, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 34 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf7ff';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, COMET.headRadius * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8dcff';
  ctx.fillText(`☄ ${comet.name}`, pos.x, pos.y - 30);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#8fa3c4';
  ctx.fillText('comet — scan for a bonus', pos.x, pos.y + 32);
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

  // Faint engine trail: a fading streak behind the ship along its motion.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 25) {
    const tx = ship.x - (ship.vx / speed) * Math.min(90, speed * 0.45);
    const ty = ship.y - (ship.vy / speed) * Math.min(90, speed * 0.45);
    const trail = ctx.createLinearGradient(ship.x, ship.y, tx, ty);
    trail.addColorStop(0, 'rgba(94, 230, 255, 0.35)');
    trail.addColorStop(1, 'rgba(94, 230, 255, 0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Subtle engine glow around the hull so the ship reads at a glance.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 46);
  glow.addColorStop(0, 'rgba(94, 230, 255, 0.16)');
  glow.addColorStop(1, 'rgba(94, 230, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // The hull is drawn ~1.7x larger than before: it must read at a glance.
  ctx.scale(1.7, 1.7);
  if (ship.thrusting && !blink) {
    const flame = 22 + Math.random() * 14;
    const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    grad.addColorStop(0, 'rgba(255, 200, 80, 0.95)');
    grad.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 7);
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
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`T+ ${formatClock(state.elapsed)}`, view.w - 14, 34);
}

// The control hints live in the free bottom-right corner, never in the top
// bar: the old spot collided with the clock and crowded the discovery log.
function drawHints(ctx, state) {
  const { view } = state;
  const text = 'WASD thrust · Click nav · E scan · F dock · P pause · M mute';
  ctx.font = '12px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const x = view.w - 14 - tw - 12;
  const y = view.h - 30;
  // A solid pill behind the hints: world labels (planet names, the station
  // caption) drift under this corner, and the text must stay readable.
  ctx.fillStyle = 'rgba(8, 14, 30, 0.85)';
  ctx.fillRect(x, y, tw + 24, 22);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.25)';
  ctx.strokeRect(x, y, tw + 24, 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa3c4';
  ctx.fillText(text, view.w - 14, view.h - 14);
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
    // Long entries are ellipsised, never squished: fillText's maxWidth
    // argument would compress the glyphs and wreck readability.
    let text = `${entry.time}  ${entry.text}`;
    const maxW = w - 20;
    while (text.length > 4 && ctx.measureText(text).width > maxW) {
      text = text.slice(0, -4) + '…';
    }
    ctx.fillText(text, x + 10, y + 44 + i * 20);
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
  if (!state.system.comet.scanned) {
    const cpos = cometPosition(state.system.comet, state.system.time);
    const [cxm, cym] = dot(cpos.x, cpos.y);
    ctx.fillStyle = '#a8dcff';
    ctx.beginPath();
    ctx.arc(cxm, cym, 3, 0, Math.PI * 2);
    ctx.fill();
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
