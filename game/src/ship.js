// The survey ship: a little triangle with inertia. Thrust costs fuel, speed
// is capped, and the autopilot can hold a course while the pilot watches the
// scanner. The ship never teleports and never stops on a dime — drift is the
// whole feel of flying it.

import { CONFIG, SHIP_START } from './config.js';

export function createShip() {
  return {
    x: SHIP_START.x,
    y: SHIP_START.y,
    vx: 0,
    vy: 0,
    angle: SHIP_START.angle,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    data: 0,
    credits: 40,
    thrusting: false,
    autopilot: null,
    invulnerable: 0,
    shake: 0,
  };
}

export function resetShip(ship) {
  const fresh = createShip();
  Object.assign(ship, fresh);
}

// Fire the main engine along a bearing. Returns true while fuel lasts.
export function thrust(ship, bearing, dt) {
  if (ship.fuel <= 0) {
    ship.thrusting = false;
    return false;
  }
  ship.vx += Math.cos(bearing) * CONFIG.thrustAccel * dt;
  ship.vy += Math.sin(bearing) * CONFIG.thrustAccel * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelDrainPerSecond * dt);
  ship.thrusting = true;
  return true;
}

// Point the nose at a target and burn toward it, braking as it arrives.
// Returns the distance left; null when there is no target.
export function autopilotStep(ship, dt) {
  if (!ship.autopilot) return null;
  const dx = ship.autopilot.x - ship.x;
  const dy = ship.autopilot.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dist < 26) {
    // Arrived: kill the drift and cut the engine.
    ship.vx *= 0.86;
    ship.vy *= 0.86;
    if (speed < 12) {
      ship.autopilot = null;
      ship.thrusting = false;
    }
    return dist;
  }
  const desired = Math.atan2(dy, dx);
  ship.angle = turnToward(ship.angle, desired, CONFIG.turnRate * dt);
  // Brake when the stopping distance would overshoot the target.
  const stopDist = (speed * speed) / (2 * CONFIG.thrustAccel * 0.7);
  if (stopDist < dist * 0.85) thrust(ship, ship.angle, dt);
  else {
    ship.thrusting = false;
    ship.vx *= 0.995;
    ship.vy *= 0.995;
  }
  return dist;
}

export function turnToward(angle, target, maxStep) {
  let diff = target - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return angle + Math.sign(diff) * maxStep;
}

export function moveShip(ship, dt) {
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Veil has an edge: the ship bounces softly off the system's rim.
  const d = Math.hypot(ship.x, ship.y);
  const rim = CONFIG.worldRadius + 40;
  if (d > rim) {
    const nx = ship.x / d;
    const ny = ship.y / d;
    ship.x = nx * rim;
    ship.y = ny * rim;
    const into = ship.vx * nx + ship.vy * ny;
    if (into > 0) {
      ship.vx -= into * nx * 1.6;
      ship.vy -= into * ny * 1.6;
    }
  }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.shake > 0) ship.shake = Math.max(0, ship.shake - dt * 3);
}

export function damageShip(ship, amount) {
  if (ship.invulnerable > 0) return 0;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerable = 1.2;
  ship.shake = 1;
  return amount;
}

// Docking at the station: sell the survey data, fill the tanks, patch the
// hull. Each leg only runs when the pilot can afford it.
export function dockAtStation(ship) {
  const report = { sold: 0, earned: 0, fuelBought: 0, fuelCost: 0, repaired: 0, repairCost: 0 };
  if (ship.data > 0) {
    report.sold = ship.data;
    report.earned = ship.data * CONFIG.dataPrice;
    ship.credits += report.earned;
    ship.data = 0;
  }
  const fuelNeed = CONFIG.fuelMax - ship.fuel;
  const fuelAfford = Math.min(fuelNeed, Math.floor(ship.credits / CONFIG.fuelPrice));
  if (fuelAfford > 0) {
    report.fuelBought = fuelAfford;
    report.fuelCost = Math.round(fuelAfford * CONFIG.fuelPrice);
    ship.credits -= report.fuelCost;
    ship.fuel += fuelAfford;
  }
  const hullNeed = CONFIG.hullMax - ship.hull;
  const hullAfford = Math.min(hullNeed, Math.floor(ship.credits / CONFIG.repairPrice));
  if (hullAfford > 0) {
    report.repaired = hullAfford;
    report.repairCost = Math.round(hullAfford * CONFIG.repairPrice);
    ship.credits -= report.repairCost;
    ship.hull += hullAfford;
  }
  return report;
}
