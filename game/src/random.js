// Deterministic randomness for the Veil system: the same seed always builds
// the same starfield, asteroids and supply caches, so a screenshot can be
// reproduced exactly and two players can fly the same system.

// Mulberry32: a small, fast seeded PRNG with a good distribution.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A stable hash of a short string, for per-planet surface detail that never
// changes between runs.
export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Parse the seed from the page URL (?seed=12); fall back to a time-based one
// so every fresh visit still feels new.
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = Number.parseInt(params.get('seed') ?? '', 10);
  if (Number.isFinite(raw)) return raw >>> 0;
  return (Date.now() % 2147483647) >>> 0;
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return shot === 'start' || shot === 'play' || shot === 'end' || shot === 'dock' ? shot : null;
}
