// The discovery log: every scan, sale and close call, stamped with the
// mission clock. The panel on the right of the screen shows the newest lines;
// the full log is the story of the expedition.

import { CONFIG } from './config.js';

export function createLog() {
  return { entries: [], clock: 0 };
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function addLog(log, text, kind = 'info') {
  log.entries.push({ time: formatClock(log.clock), text, kind });
  if (log.entries.length > 40) log.entries.shift();
}

export function recentLog(log, count = CONFIG.logLines) {
  return log.entries.slice(-count);
}

export function logScan(log, name, type, data) {
  addLog(log, `Charted ${name} — ${type}. +${data} DATA`, 'discovery');
}

export function logAnomaly(log, name, data, credits) {
  addLog(log, `${name} surveyed. +${data} DATA, +${credits} CR`, 'discovery');
}

export function logDock(log, report) {
  const parts = [];
  if (report.sold > 0) parts.push(`sold ${report.sold} DATA for ${report.earned} CR`);
  if (report.fuelBought > 0) parts.push(`refuelled ${report.fuelBought} for ${report.fuelCost} CR`);
  if (report.repaired > 0) parts.push(`repaired ${report.repaired} hull for ${report.repairCost} CR`);
  addLog(log, parts.length > 0 ? `Docked at Kestrel: ${parts.join(', ')}.` : 'Docked at Kestrel. Tanks and hull already full.', 'dock');
}

export function logCache(log) {
  addLog(log, 'Supply cache recovered. +30 FUEL', 'discovery');
}

export function logHit(log, damage) {
  addLog(log, `Asteroid strike! Hull -${damage}`, 'danger');
}

export function logRadiation(log) {
  addLog(log, 'WARNING: solar radiation is eating the hull', 'danger');
}
