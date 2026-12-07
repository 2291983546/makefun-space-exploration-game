// Veilbound configuration: every tunable number and every world in the system
// lives here, so balancing the game means editing this file alone.

export const CONFIG = {
  worldRadius: 1650,
  starRadius: 120,
  radiationRadius: 300,
  thrustAccel: 170,
  maxSpeed: 270,
  turnRate: 4.6,
  fuelMax: 100,
  fuelDrainPerSecond: 5.5,
  hullMax: 100,
  scanRange: 110,
  scanSeconds: 1.4,
  dockRange: 130,
  dataPrice: 2,
  fuelPrice: 0.5,
  repairPrice: 0.8,
  asteroidCount: 42,
  cacheCount: 5,
  cacheFuel: 30,
  logLines: 7,
  // Camera: how much of the system fits on screen at once.
  viewWidth: 1980,
  viewHeight: 1140,
};

// The eight worlds of the Veil system. orbit is the distance from the star,
// angle the starting bearing, speed the orbital drift, size the drawn radius,
// data the survey value, blurb the line the log prints when it is charted.
export const PLANETS = [
  { name: 'Theros',  type: 'Ocean World',  orbit: 310,  angle: 0.6,  speed: 0.021, size: 34, color: '#3f8cff', deep: '#123a7a', data: 40, blurb: 'Endless blue seas under a thin, breathable sky.' },
  { name: 'Cinder',  type: 'Volcanic World', orbit: 450,  angle: 2.4,  speed: 0.017, size: 26, color: '#ff5a2a', deep: '#7a1e05', data: 35, blurb: 'Rivers of lava braid the night side.' },
  { name: 'Verdant', type: 'Jungle World', orbit: 590,  angle: 4.1,  speed: 0.014, size: 30, color: '#37c978', deep: '#0d5c30', data: 45, blurb: 'A green canopy that hides rivers, ruins and rain.' },
  { name: 'Kargath', type: 'Desert World', orbit: 730,  angle: 5.5,  speed: 0.012, size: 28, color: '#e0a458', deep: '#8a5a1d', data: 30, blurb: 'Dunes like a frozen sea, and old roads beneath them.' },
  { name: 'Glacies', type: 'Ice World',    orbit: 880,  angle: 1.3,  speed: 0.010, size: 27, color: '#bfe9ff', deep: '#4d7ea6', data: 38, blurb: 'Glaciers groan over a black, warm ocean.' },
  { name: 'Nimbus',  type: 'Gas Giant',    orbit: 1050, angle: 3.0,  speed: 0.008, size: 58, color: '#b48ce8', deep: '#4a2d80', data: 50, blurb: 'Storm bands wider than continents, lightning like roots.' },
  { name: 'Ferrum',  type: 'Metallic World', orbit: 1230, angle: 5.9,  speed: 0.007, size: 24, color: '#9aa7b5', deep: '#3d4750', data: 32, blurb: 'Iron plains, magnetic storms, a dead foundry.' },
  { name: 'Umbra',   type: 'Twilight World', orbit: 1420, angle: 2.0,  speed: 0.006, size: 29, color: '#7a5cff', deep: '#241a5e', data: 55, blurb: 'One face forever dawn, the other forever night.' },
];

// Fixed sites worth reaching: the station sells, repairs and refuels; the
// anomalies pay a bonus of data and credits when scanned once.
export const STATION = {
  name: 'Waystation Kestrel',
  orbit: 660,
  angle: 3.8,
  size: 22,
};

export const ANOMALIES = [
  { name: 'Derelict Ark',   x: -1150, y: -620,  kind: 'derelict', data: 60, credits: 90,  blurb: 'A generation ship, cold for a century. Its archive survives.' },
  { name: 'Signal Echo',    x: 980,   y: -1050, kind: 'signal',   data: 45, credits: 120, blurb: 'A repeating signal in no known language. It counts down.' },
  { name: 'Crystal Field',  x: -420,  y: 1290,  kind: 'crystal',  data: 50, credits: 70,  blurb: 'Crystals hum in harmony with the ship’s own reactor.' },
];

// The comet: one bright wanderer on a fixed seeded path across the system.
// It drifts slowly from one edge to the other and loops; scanning it once
// pays a small bonus of data and credits, like the fixed anomalies.
export const COMET = {
  name: 'Comet Halcyon',
  type: 'Comet',
  data: 25,
  credits: 50,
  blurb: 'A bright comet, its tail full of ancient ice and dust.',
  headRadius: 10,
  // Seconds for one full crossing of the system, edge to edge.
  crossingSeconds: 300,
  tailLength: 150,
};

export const SHIP_START = { x: 0, y: 560, angle: -Math.PI / 2 };

export const PALETTE = {
  space: '#05070f',
  panel: 'rgba(8, 14, 30, 0.82)',
  panelEdge: 'rgba(120, 180, 255, 0.35)',
  text: '#dce9ff',
  dim: '#8fa3c4',
  gold: '#ffd166',
  green: '#4ade80',
  red: '#ff6b6b',
  cyan: '#5ee6ff',
};
