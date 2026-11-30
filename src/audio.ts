/** Tiny WebAudio sound kit — no audio files, everything is synthesised. */

let ctx: AudioContext | null = null;
let enabled = true;

const KEY = 'jahangosha.sound';

export function soundEnabled(): boolean {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored !== null) enabled = stored === '1';
  } catch {
    /* ignore */
  }
  return enabled;
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function context(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, duration: number, type: OscillatorType, gain = 0.06, slideTo?: number) {
  const audio = context();
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
  amp.gain.setValueAtTime(0.0001, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(gain, audio.currentTime + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration + 0.02);
}

export const sfx = {
  click: () => tone(520, 0.05, 'triangle', 0.035),
  select: () => tone(660, 0.07, 'sine', 0.04, 880),
  attack: () => {
    tone(180, 0.18, 'sawtooth', 0.05, 90);
    tone(90, 0.25, 'square', 0.035, 60);
  },
  capture: () => {
    tone(523, 0.1, 'triangle', 0.05);
    setTimeout(() => tone(659, 0.1, 'triangle', 0.05), 90);
    setTimeout(() => tone(880, 0.22, 'triangle', 0.055), 180);
  },
  fail: () => {
    tone(300, 0.12, 'sawtooth', 0.045, 150);
    setTimeout(() => tone(120, 0.25, 'sawtooth', 0.04, 70), 90);
  },
  turn: () => {
    tone(440, 0.08, 'sine', 0.04);
    setTimeout(() => tone(587, 0.12, 'sine', 0.04), 80);
  },
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.055), i * 130));
  },
  lose: () => {
    [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.05), i * 180));
  },
};
