// The Veil system: build it once from a seed, then let it drift. Planets
// orbit the star, asteroids tumble through the dark, and supply caches wait
// where only a curious pilot looks.

import { ANOMALIES, CONFIG, PLANETS, STATION } from './config.js';
import { hashString, mulberry32, range } from './random.js';

export function buildSystem(seed) {
  const rng = mulberry32(seed);

  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      y: range(rng, -CONFIG.worldRadius, CONFIG.worldRadius),
      r: range(rng, 0.5, 1.9),
      twinkle: range(rng, 0, Math.PI * 2),
      tint: rng() < 0.72 ? '#ffffff' : rng() < 0.5 ? '#9ecbff' : '#ffd9a0',
    });
  }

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

  return { seed, stars, planets, asteroids, caches, station, anomalies, time: 0 };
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
