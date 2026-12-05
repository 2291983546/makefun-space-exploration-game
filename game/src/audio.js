// Sound without assets: a few oscillator blips through the Web Audio API.
// The context only starts after the first user gesture, so the title screen
// stays silent until the pilot launches. M toggles it off.

export function createAudio() {
  return { ctx: null, muted: false };
}

function context(audio) {
  if (audio.muted) return null;
  if (!audio.ctx) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
  }
  if (audio.ctx.state === 'suspended') void audio.ctx.resume();
  return audio.ctx;
}

function tone(audio, freq, seconds, type, gain, slideTo) {
  const ctx = context(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

export function playThrustBlip(audio) {
  tone(audio, 90, 0.12, 'sawtooth', 0.02, 70);
}

export function playScanTick(audio) {
  tone(audio, 1180, 0.07, 'sine', 0.05);
}

export function playDiscovery(audio) {
  tone(audio, 523, 0.16, 'sine', 0.08);
  setTimeout(() => tone(audio, 784, 0.22, 'sine', 0.08), 110);
  setTimeout(() => tone(audio, 1046, 0.3, 'sine', 0.06), 240);
}

export function playAlarm(audio) {
  tone(audio, 220, 0.25, 'square', 0.06, 160);
}

export function playDock(audio) {
  tone(audio, 392, 0.14, 'triangle', 0.07);
  setTimeout(() => tone(audio, 587, 0.2, 'triangle', 0.07), 120);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
