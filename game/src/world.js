// The Veil system: build it once from a seed, then let it drift. Planets
// orbit the star, asteroids tumble through the dark, and supply caches wait
// where only a curious pilot looks.

import { ANOMALIES, COMET, CONFIG, PLANETS, STATION } from './config.js';
import { hashString, mulberry32, range } from './random.js';

export function buildSystem(seed) {
  const rng = mulberry32(seed);

  // A dense field: many dim stars, plus a few bright ones that sparkle.
  const stars = [];
  for (let i = 0; i < 950; i++) {
    stars.push({
      x: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      y: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      r: range(rng, 0.5, 1.9),
      twinkle: range(rng, 0, Math.PI * 2),
      tint: rng() < 0.72 ? '#ffffff' : rng() < 0.5 ? '#9ecbff' : '#ffd9a0',
      bright: false,
    });
  }
  for (let i = 0; i < 14; i++) {
    stars.push({
      x: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      y: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      r: range(rng, 2.2, 3.4),
      twinkle: range(rng, 0, Math.PI * 2),
      tint: rng() < 0.5 ? '#cfe6ff' : '#ffe9b8',
      bright: true,
    });
  }

  // Soft nebula clouds in muted colours, seeded so the same system always
  // wears the same sky. Drawn behind the planets.
  const nebulaPalette = [
    ['rgba(122, 92, 255, 0.32)', 'rgba(122, 92, 255, 0)'],   // violet
    ['rgba(46, 160, 190, 0.26)', 'rgba(46, 160, 190, 0)'],   // teal
    ['rgba(255, 110, 150, 0.22)', 'rgba(255, 110, 150, 0)'], // rose
    ['rgba(70, 110, 220, 0.30)', 'rgba(70, 110, 220, 0)'],   // blue
    ['rgba(255, 150, 80, 0.18)', 'rgba(255, 150, 80, 0)'],   // amber
  ];
  const nebulae = [];
  for (let i = 0; i < 10; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 250, CONFIG.worldRadius - 350);
    nebulae.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: range(rng, 380, 700),
      colors: nebulaPalette[Math.floor(rng() * nebulaPalette.length)],
    });
  }

  // The comet's fixed path: seeded endpoints on opposite edges of the
  // system, so every run of the same seed flies the same comet.
  const cometAngle = rng() * Math.PI * 2;
  const cometTilt = range(rng, -0.5, 0.5);
  const cometStart = {
    x: Math.cos(cometAngle) * -CONFIG.worldRadius,
    y: Math.sin(cometAngle) * -CONFIG.worldRadius + cometTilt * 500,
  };
  const cometEnd = {
    x: Math.cos(cometAngle) * CONFIG.worldRadius,
    y: Math.sin(cometAngle) * CONFIG.worldRadius - cometTilt * 500,
  };

  const planets = PLANETS.map((def) => ({
    ...def,
    // Surface detail seeded by name, so Theros always wears the same seas.
    detailSeed: hashString(def.name),
    scanned: false,
    scanProgress: 0,
  }));

  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidCount; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 380, CONFIG.worldRadius - 60);
    asteroids.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      vx: range(rng, -14, 14),
      vy: range(rng, -14, 14),
      r: range(rng, 8, 22),
      rot: rng() * Math.PI * 2,
      spin: range(rng, -0.4, 0.4),
      seed: Math.floor(rng() * 1e9),
    });
  }

  const caches = [];
  for (let i = 0; i < CONFIG.cacheCount; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 500, CONFIG.worldRadius - 200);
    caches.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      taken: false,
      bob: rng() * Math.PI * 2,
    });
  }

  const station = { ...STATION, scanned: false };
  const anomalies = ANOMALIES.map((a) => ({ ...a, scanned: false, scanProgress: 0 }));
  const comet = {
    ...COMET,
    start: cometStart,
    end: cometEnd,
    scanned: false,
    scanProgress: 0,
    scanning: false,
  };

  return { seed, stars, nebulae, planets, asteroids, caches, station, anomalies, comet, time: 0 };
}

export function planetPosition(planet, time) {
  const angle = planet.angle + planet.speed * time;
  return {
    x: Math.cos(angle) * planet.orbit,
    y: Math.sin(angle) * planet.orbit,
  };
}

export function stationPosition(station, time) {
  // The station holds its orbit and slowly circles the star.
  const angle = station.angle + 0.004 * time;
  return {
    x: Math.cos(angle) * station.orbit,
    y: Math.sin(angle) * station.orbit,
  };
}

// The comet drifts along its fixed path, edge to edge, then loops back to
// the start. Its position is a pure function of mission time, so the same
// seed always puts it in the same place at the same moment.
export function cometPosition(comet, time) {
  const frac = ((time / COMET.crossingSeconds) % 1 + 1) % 1;
  const x = comet.start.x + (comet.end.x - comet.start.x) * frac;
  const y = comet.start.y + (comet.end.y - comet.start.y) * frac;
  const dx = comet.end.x - comet.start.x;
  const dy = comet.end.y - comet.start.y;
  const heading = Math.atan2(dy, dx);
  return { x, y, heading, frac };
}

export function updateSystem(system, dt) {
  system.time += dt;
  for (const rock of system.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    // Rocks that drift out of the system fall back in on the far side.
    const d = Math.hypot(rock.x, rock.y);
    if (d > CONFIG.worldRadius + 80) {
      rock.x *= -0.96;
      rock.y *= -0.96;
    }
  }
  for (const cache of system.caches) cache.bob += dt;
}

export function chartedCount(system) {
  return system.planets.filter((p) => p.scanned).length;
}

export function allCharted(system) {
  return system.planets.every((p) => p.scanned);
}
