// Efectos de sonido sintetizados (WebAudio, sin archivos) y vibración háptica. Todo opcional y a prueba de fallos.
let ctx = null, on = true, vol = 0.6, hap = true;
export function configure(o) { if (o.sound != null) on = !!o.sound; if (o.volume != null) vol = o.volume; if (o.haptics != null) hap = !!o.haptics; }
function ac() { if (!on) return null; try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } }
function tone(f, d, { type = 'sine', g = 0.2, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return; const t = c.currentTime + at; const o = c.createOscillator(), n = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  n.gain.setValueAtTime(0.0001, t); n.gain.exponentialRampToValueAtTime(g * vol, t + 0.01); n.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(n); n.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, { g = 0.2, at = 0, hp = 800 } = {}) {
  const c = ac(); if (!c) return; const t = c.currentTime + at; const len = Math.floor(c.sampleRate * d); const b = c.createBuffer(1, len, c.sampleRate); const ch = b.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const n = c.createGain(); n.gain.value = g * vol; s.connect(f); f.connect(n); n.connect(c.destination); s.start(t);
}
const vib = (p) => { if (hap) try { navigator.vibrate && navigator.vibrate(p); } catch { } };
const S = {
  click: () => { tone(520, 0.05, { type: 'triangle', g: 0.08 }); },
  select: () => { tone(660, 0.07, { type: 'triangle', g: 0.1 }); },
  turn: () => { tone(392, 0.16, { type: 'triangle', g: 0.14 }); tone(523, 0.22, { type: 'triangle', g: 0.14, at: 0.12 }); },
  move: () => { noise(0.12, { g: 0.07, hp: 300 }); },
  charge: () => { tone(110, 0.3, { type: 'sawtooth', g: 0.12, slide: 60 }); noise(0.25, { g: 0.1, hp: 200 }); vib(20); },
  shoot: () => { noise(0.14, { g: 0.12, hp: 2500 }); tone(900, 0.12, { type: 'sine', g: 0.05, slide: -500 }); },
  melee: () => { noise(0.1, { g: 0.18, hp: 1200 }); tone(180, 0.12, { type: 'square', g: 0.08, slide: -90 }); noise(0.08, { g: 0.14, at: 0.12, hp: 1500 }); vib(25); },
  kill: () => { tone(220, 0.35, { type: 'sawtooth', g: 0.1, slide: -140 }); vib([30, 40, 30]); },
  dice: () => { for (let i = 0; i < 5; i++) tone(700 + Math.random() * 500, 0.03, { type: 'square', g: 0.05, at: i * 0.05 }); },
  flee: () => { tone(330, 0.25, { type: 'sine', g: 0.1, slide: -150 }); },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, { type: 'triangle', g: 0.15, at: i * 0.14 })); vib([40, 60, 40]); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'sine', g: 0.14, at: i * 0.18 })); },
  err: () => { tone(160, 0.18, { type: 'square', g: 0.08 }); vib(60); },
};
export function play(n) { try { S[n] && S[n](); } catch { } }
export const kindSound = { charge: 'charge', shoot: 'shoot', jav: 'shoot', melee: 'melee', kill: 'kill', flee: 'flee', broke: 'flee', move: 'move', dice: 'dice' };
