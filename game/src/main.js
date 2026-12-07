// Veilbound entry point: boot the canvas, run the loop, own the state
// machine (title → playing → paused → complete / game over), and stage the
// four screenshot presets the maker shoots with ?shot=start|play|end|dock.

import { CONFIG } from './config.js';
import { seedFromUrl, shotFromUrl } from './random.js';
import { allCharted, buildSystem, chartedCount, cometPosition, planetPosition, stationPosition, updateSystem } from './world.js';
import { autopilotStep, createShip, damageShip, dockAtStation, moveShip, resetShip, thrust, turnToward } from './ship.js';
import { clickConsumed, createInput, endFrame, keyDown, keyPressed } from './input.js';
import { createAudio, playAlarm, playDiscovery, playDock, playScanTick, playThrustBlip, toggleMute } from './audio.js';
import { addLog, createLog, logAnomaly, logCache, logDock, logHit, logRadiation, logScan } from './log.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const state = {
  view: { w: 1280, h: 720 },
  ctx,
  system: buildSystem(seedFromUrl()),
  ship: createShip(),
  input: createInput(canvas),
  audio: createAudio(),
  log: createLog(),
  phase: 'title',
  elapsed: 0,
  scanTarget: null,
  nearStation: false,
  inRadiation: false,
  floaters: [],
  score: null,
  deathReason: '',
  lastHit: 'asteroid',
  radiationWarnedAt: -99,
  shot: shotFromUrl(),
  cam: null,
};

// Debug handle for play-testing: the whole live state, read-only by
// convention. Harmless in the shipped game; nothing in the game reads it.
window.__veilbound = state;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  state.view.w = window.innerWidth;
  state.view.h = window.innerHeight;
  canvas.width = Math.round(state.view.w * dpr);
  canvas.height = Math.round(state.view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  statusEl.textContent = text;
}

function addFloater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.6 });
}

function computeScore() {
  const charted = chartedCount(state.system);
  const timeBonus = Math.max(0, Math.round(600 - state.elapsed));
  return {
    data: state.ship.data * 2,
    credits: state.ship.credits,
    timeBonus,
    total: state.ship.data * 2 + state.ship.credits + charted * 100 + timeBonus,
  };
}

// ---- scanning ----

function nearestScannable() {
  const ship = state.ship;
  let best = null;
  let bestDist = CONFIG.scanRange;
  for (const p of state.system.planets) {
    if (p.scanned) continue;
    const pos = planetPosition(p, state.system.time);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y) - p.size;
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  for (const a of state.system.anomalies) {
    if (a.scanned) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  // The comet scans like an anomaly: once, for a data and credit bonus.
  const comet = state.system.comet;
  if (!comet.scanned) {
    const cpos = cometPosition(comet, state.system.time);
    const d = Math.hypot(cpos.x - ship.x, cpos.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = comet;
    }
  }
  return best;
}

function finishScan(target) {
  const ship = state.ship;
  if (target.orbit !== undefined) {
    target.scanned = true;
    target.scanProgress = 0;
    ship.data += target.data;
    logScan(state.log, target.name, target.type, target.data);
    addFloater(ship.x, ship.y - 30, `+${target.data} DATA`, '#4ade80');
    announce(`Charted ${target.name}. ${target.blurb}`);
  } else {
    target.scanned = true;
    target.scanProgress = 0;
    ship.data += target.data;
    ship.credits += target.credits;
    logAnomaly(state.log, target.name, target.data, target.credits);
    addFloater(ship.x, ship.y - 30, `+${target.data} DATA  +${target.credits} CR`, '#ff7ad9');
    announce(`${target.name} surveyed. ${target.blurb}`);
  }
  playDiscovery(state.audio);
}

function updateScanning(dt) {
  const target = nearestScannable();
  state.scanTarget = target;
  if (!target) return;
  // The screenshot preset holds its scan ring still: a staged render of the
  // same code, not a different game.
  if (state.shot === 'play') return;
  if (target.scanning) {
    target.scanProgress += dt / CONFIG.scanSeconds;
    if (Math.floor(target.scanProgress * 10) !== Math.floor((target.scanProgress - dt / CONFIG.scanSeconds) * 10)) {
      playScanTick(state.audio);
    }
    if (target.scanProgress >= 1) {
      target.scanning = false;
      finishScan(target);
      if (allCharted(state.system)) {
        state.score = computeScore();
        state.phase = 'complete';
        announce('Star chart complete.');
      }
    }
  }
}

// ---- hazards and pickups ----

function updateHazards(dt) {
  const ship = state.ship;
  const system = state.system;

  for (const rock of system.asteroids) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (d < rock.r + 12) {
      const damage = Math.round(8 + rock.r * 0.3);
      if (damageShip(ship, damage) > 0) {
        state.lastHit = 'asteroid';
        logHit(state.log, damage);
        playAlarm(state.audio);
        // Bounce the ship away from the rock.
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx = nx * 190;
        ship.vy = ny * 190;
        ship.autopilot = null;
      }
    }
  }

  const starDist = Math.hypot(ship.x, ship.y);
  state.inRadiation = starDist < CONFIG.radiationRadius;
  if (state.inRadiation) {
    ship.hull = Math.max(0, ship.hull - 4 * dt);
    if (state.elapsed - state.radiationWarnedAt > 5) {
      state.radiationWarnedAt = state.elapsed;
      logRadiation(state.log);
      playAlarm(state.audio);
    }
    if (ship.hull <= 0) state.lastHit = 'radiation';
  }

  for (const cache of system.caches) {
    if (cache.taken) continue;
    if (Math.hypot(cache.x - ship.x, cache.y - ship.y) < 28) {
      cache.taken = true;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.cacheFuel);
      logCache(state.log);
      addFloater(cache.x, cache.y - 20, `+${CONFIG.cacheFuel} FUEL`, '#ffd166');
      playDock(state.audio);
    }
  }
}

// ---- per-frame update ----

function update(dt) {
  const ship = state.ship;
  const input = state.input;

  if (keyPressed(input, 'KeyM')) toggleMute(state.audio);
  if (keyPressed(input, 'KeyP') && state.phase === 'playing') {
    state.phase = 'paused';
    announce('Paused.');
  } else if (keyPressed(input, 'KeyP') && state.phase === 'paused') {
    state.phase = 'playing';
  }

  if (state.phase === 'title') {
    updateSystem(state.system, dt);
    if (keyPressed(input, 'Enter', 'Space') || clickConsumed(input)) launch();
    return;
  }
  if (state.phase === 'paused') return;
  if (state.phase === 'complete' || state.phase === 'gameover') {
    updateSystem(state.system, dt);
    if (keyPressed(input, 'KeyR')) restart();
    return;
  }

  // Playing.
  state.elapsed += dt;
  state.log.clock = state.elapsed;
  updateSystem(state.system, dt);

  // The 'play' screenshot preset is a staged still: re-pose the ship beside
  // Nimbus every frame with its engine lit, so the capture delay can never
  // drift it behind the scan ring or off the planet. (updateScanning already
  // holds the scan ring at 55% for this shot.)
  if (state.shot === 'play') {
    const nimbus = state.system.planets.find((p) => p.name === 'Nimbus');
    const pos = planetPosition(nimbus, state.system.time);
    ship.x = pos.x - 100;
    ship.y = pos.y + 55;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
    ship.thrusting = true;
    for (const f of state.floaters) f.life -= dt;
    state.floaters = state.floaters.filter((f) => f.life > 0);
    return;
  }

  const click = clickConsumed(input);
  if (click && state.cam) {
    // Clicks land in world space: set an autopilot course for that point.
    ship.autopilot = {
      x: state.cam.x + click.x / state.cam.scale,
      y: state.cam.y + click.y / state.cam.scale,
    };
    ship.thrusting = false;
  }
  if (keyPressed(input, 'Escape')) ship.autopilot = null;

  // Manual thrust: WASD or arrows, nose follows the burn.
  let tx = 0;
  let ty = 0;
  if (keyDown(input, 'KeyW', 'ArrowUp')) ty -= 1;
  if (keyDown(input, 'KeyS', 'ArrowDown')) ty += 1;
  if (keyDown(input, 'KeyA', 'ArrowLeft')) tx -= 1;
  if (keyDown(input, 'KeyD', 'ArrowRight')) tx += 1;
  if (tx !== 0 || ty !== 0) {
    ship.autopilot = null;
    const bearing = Math.atan2(ty, tx);
    ship.angle = turnToward(ship.angle, bearing, 10 * dt);
    if (thrust(ship, bearing, dt)) playThrustBlip(state.audio);
  } else if (ship.autopilot) {
    autopilotStep(ship, dt);
  } else {
    ship.thrusting = false;
  }
  moveShip(ship, dt);

  // Scan: E starts it on the nearest scannable world right now (recomputed
  // on the press itself, so a press that lands the same frame the ship
  // arrives in range still counts), the ring then closes while the ship
  // holds range.
  if (keyPressed(input, 'KeyE')) {
    const target = nearestScannable();
    if (target && !target.scanned) target.scanning = true;
  }
  updateScanning(dt);

  // Dock: F at the station sells data, refuels and repairs in one stop.
  const spos = stationPosition(state.system.station, state.system.time);
  state.nearStation = Math.hypot(spos.x - ship.x, spos.y - ship.y) < CONFIG.dockRange;
  if (keyPressed(input, 'KeyF') && state.nearStation) {
    const report = dockAtStation(ship);
    logDock(state.log, report);
    playDock(state.audio);
    announce('Docked at Waystation Kestrel.');
  }

  updateHazards(dt);

  if (ship.hull <= 0) {
    state.phase = 'gameover';
    state.deathReason = state.lastHit === 'radiation'
      ? 'Solar radiation burned through the hull — the star does not forgive.'
      : 'The hull gave out under the asteroid storm.';
    announce('Ship lost.');
  }
  if (ship.fuel <= 0 && ship.autopilot) ship.autopilot = null;

  for (const f of state.floaters) f.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function launch() {
  state.phase = 'playing';
  state.elapsed = 0;
  state.log = createLog();
  addLog(state.log, 'Expedition launched from Waystation Kestrel. Chart all 8 worlds.', 'info');
  announce('Expedition launched. Chart all eight worlds.');
}

function restart() {
  state.system = buildSystem(state.system.seed);
  resetShip(state.ship);
  state.log = createLog();
  state.floaters = [];
  state.score = null;
  state.elapsed = 0;
  state.scanTarget = null;
  state.nearStation = false;
  state.inRadiation = false;
  state.phase = 'title';
}

// ---- screenshot presets: staged states of the same game ----

function applyShotPreset() {
  const shot = state.shot;
  if (!shot) return;
  if (shot === 'start') {
    state.phase = 'title';
    return;
  }
  if (shot === 'play') {
    state.phase = 'playing';
    state.elapsed = 272;
    state.log.clock = 272;
    const ship = state.ship;
    const system = state.system;
    // Four worlds already charted, the fifth mid-scan.
    const order = ['Theros', 'Cinder', 'Verdant', 'Kargath'];
    for (const p of system.planets) {
      if (order.includes(p.name)) p.scanned = true;
    }
    const nimbus = system.planets.find((p) => p.name === 'Nimbus');
    nimbus.scanProgress = 0.55;
    nimbus.scanning = true;
    // Parked just outside the scan ring, nose on the planet, engine lit:
    // the update loop re-poses the ship beside Nimbus every frame, so the
    // capture delay can never drift it behind the ring or off the planet.
    const pos = planetPosition(nimbus, 0);
    ship.x = pos.x - 100;
    ship.y = pos.y + 55;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
    ship.autopilot = null;
    ship.thrusting = true;
    ship.fuel = 62;
    ship.hull = 88;
    ship.data = 168;
    ship.credits = 240;
    state.scanTarget = nimbus;
    addLog(state.log, 'Expedition launched from Waystation Kestrel. Chart all 8 worlds.', 'info');
    addLog(state.log, 'Charted Theros — Ocean World. +40 DATA', 'discovery');
    addLog(state.log, 'Charted Cinder — Volcanic World. +35 DATA', 'discovery');
    addLog(state.log, 'Supply cache recovered. +30 FUEL', 'discovery');
    addLog(state.log, 'Charted Verdant — Jungle World. +45 DATA', 'discovery');
    addLog(state.log, 'Charted Kargath — Desert World. +30 DATA', 'discovery');
    addLog(state.log, 'Asteroid strike! Hull -11', 'danger');
    addFloater(ship.x + 40, ship.y - 40, '+45 DATA', '#4ade80');
    return;
  }
  if (shot === 'dock') {
    // A quiet moment just after docking: two worlds charted, the data sold,
    // tanks and hull mid-range, the ship parked beside the station.
    state.phase = 'playing';
    state.elapsed = 341;
    state.log.clock = 341;
    const ship = state.ship;
    const system = state.system;
    const order = ['Theros', 'Cinder'];
    for (const p of system.planets) {
      if (order.includes(p.name)) p.scanned = true;
    }
    const spos = stationPosition(system.station, 0);
    // Parked down-right of the ring, clear of the station's caption line.
    ship.x = spos.x + 95;
    ship.y = spos.y + 75;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(spos.y - ship.y, spos.x - ship.x);
    ship.autopilot = null;
    ship.thrusting = false;
    ship.fuel = 58;
    ship.hull = 82;
    ship.data = 0;
    ship.credits = 176;
    state.scanTarget = null;
    addLog(state.log, 'Expedition launched from Waystation Kestrel. Chart all 8 worlds.', 'info');
    addLog(state.log, 'Charted Theros — Ocean World. +40 DATA', 'discovery');
    addLog(state.log, 'Charted Cinder — Volcanic World. +35 DATA', 'discovery');
    addLog(state.log, 'Supply cache recovered. +30 FUEL', 'discovery');
    addLog(state.log, 'Docked at Kestrel: sold 75 DATA for 150 CR, repaired 18 hull for 14 CR.', 'dock');
    return;
  }
  // shot === 'end'
  state.phase = 'complete';
  state.elapsed = 594;
  state.log.clock = 594;
  for (const p of state.system.planets) p.scanned = true;
  state.ship.data = 26;
  state.ship.credits = 620;
  state.ship.fuel = 41;
  state.ship.hull = 76;
  const spos = stationPosition(state.system.station, 0);
  state.ship.x = spos.x + 90;
  state.ship.y = spos.y + 60;
  state.ship.angle = Math.atan2(spos.y - state.ship.y, spos.x - state.ship.x);
  state.score = computeScore();
  addLog(state.log, 'Expedition launched from Waystation Kestrel. Chart all 8 worlds.', 'info');
  addLog(state.log, 'Charted Theros — Ocean World. +40 DATA', 'discovery');
  addLog(state.log, 'Charted Umbra — Twilight World. +55 DATA', 'discovery');
  addLog(state.log, 'Derelict Ark surveyed. +60 DATA, +90 CR', 'discovery');
  addLog(state.log, 'Docked at Kestrel: sold 212 DATA for 424 CR, refuelled 58 for 29 CR.', 'dock');
  addLog(state.log, 'Charted Nimbus — Gas Giant. +50 DATA', 'discovery');
  addLog(state.log, '★ Star chart complete. All 8 worlds charted.', 'discovery');
}

// ---- loop ----

applyShotPreset();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(state);
  endFrame(state.input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
