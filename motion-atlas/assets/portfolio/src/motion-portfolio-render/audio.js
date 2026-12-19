// node audio.js <events.json> <out.wav> — синтез саундтрека, синхронного с роликом
const fs = require('fs');
const [evPath, out] = process.argv.slice(2);
const SR = 48000, DUR = 15, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N), SEND = new Float32Array(N);
let seed = 42; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const events = fs.existsSync(evPath) ? JSON.parse(fs.readFileSync(evPath, 'utf8')) : [];
const add = (i, v, pan = 0, send = 0) => { if (i < 0 || i >= N) return; L[i] += v * (1 - pan) ; R[i] += v * (1 + pan); SEND[i] += v * send; };
const env = (x, a, d) => x < 0 ? 0 : x < a ? x / a : Math.exp(-(x - a) / d);

// --- пэд: Dm9 → Bbmaj9 → Gm9 → Dm(add9)
const chords = [
  [0, [73.42, 110, 174.61, 261.63, 329.63]],
  [5.5, [58.27, 116.54, 174.61, 220, 261.63]],
  [11, [49, 98, 146.83, 233.08, 293.66]],
  [13, [73.42, 146.83, 220, 293.66, 329.63, 440]],
];
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let ci = 0; for (let c = 0; c < chords.length; c++) if (t >= chords[c][0]) ci = c;
  const xf = Math.min(1, (t - chords[ci][0]) / 0.35);
  let v = 0;
  const voice = (fr, k) => { let s = 0; for (const f of fr) for (const d of [-0.35, 0.35]) s += Math.sin(2 * Math.PI * (f + d) * t + k) * 0.5 + 0.12 * Math.sin(4 * Math.PI * (f + d) * t); return s / fr.length; };
  v = voice(chords[ci][1], 0) * xf + (ci > 0 ? voice(chords[ci - 1][1], 0) * (1 - xf) : 0);
  const amp = 0.055 * Math.min(1, t / 1.2) * (t > 14.4 ? Math.max(0, (15 - t) / 0.6) : 1) * (t > 13 ? 1.5 : 1);
  add(i, v * amp, Math.sin(t * 0.7) * 0.2, 0.3);
}

// --- барабаны
function kick(t0, g = 1) { const s = Math.floor(t0 * SR); let ph = 0; for (let j = 0; j < SR * 0.5; j++) { const x = j / SR; const f = 45 + 110 * Math.exp(-x * 28); ph += 2 * Math.PI * f / SR; add(s + j, Math.sin(ph) * env(x, 0.002, 0.16) * 0.55 * g); } }
function hat(t0, g = 1) { const s = Math.floor(t0 * SR); let lp = 0; for (let j = 0; j < SR * 0.08; j++) { const x = j / SR; const n = rnd() * 2 - 1; const hp = n - lp; lp += (n - lp) * 0.3; add(s + j, hp * env(x, 0.001, 0.018) * 0.09 * g, 0.3, 0.1); } }
function clap(t0, g = 1) { const s = Math.floor(t0 * SR); let lp = 0; for (let j = 0; j < SR * 0.25; j++) { const x = j / SR; const n = rnd() * 2 - 1; lp += (n - lp) * 0.35; const e = (env(x, 0.001, 0.008) + env(x - 0.012, 0.001, 0.008) + env(x - 0.024, 0.001, 0.06)); add(s + j, (n - lp) * e * 0.16 * g, -0.1, 0.5); } }
function impact(t0, g = 1) {
  kick(t0, 1.5 * g);
  const s = Math.floor(t0 * SR); let lp = 0, ph = 0;
  for (let j = 0; j < SR * 1.4; j++) { const x = j / SR; const n = rnd() * 2 - 1; lp += (n - lp) * 0.08; ph += 2 * Math.PI * (36 + 20 * Math.exp(-x * 6)) / SR;
    add(s + j, (lp * 1.4 * env(x, 0.002, 0.25) + Math.sin(ph) * 0.35 * env(x, 0.003, 0.5)) * 0.5 * g, (rnd() - 0.5) * 0.2, 0.6); }
}
function riser(t0, t1, g = 1) { const s = Math.floor(t0 * SR), n = Math.floor((t1 - t0) * SR); let lp = 0, ph = 0;
  for (let j = 0; j < n; j++) { const x = j / n; const c = 0.02 + 0.5 * x * x; const nz = rnd() * 2 - 1; lp += (nz - lp) * c; ph += 2 * Math.PI * (200 + 1400 * x * x) / SR;
    add(s + j, (lp * 0.5 + Math.sin(ph) * 0.05) * x * x * 0.4 * g, Math.sin(x * 20) * 0.4, 0.5); } }
function whoosh(t0, d, g = 1) { const s = Math.floor(t0 * SR), n = Math.floor(d * SR); let lp = 0;
  for (let j = 0; j < n; j++) { const x = j / n; const c = 0.03 + 0.3 * Math.sin(Math.PI * x); const nz = rnd() * 2 - 1; lp += (nz - lp) * c; add(s + j, lp * Math.sin(Math.PI * x) * 0.35 * g, (x - 0.5) * 1.2, 0.4); } }
function bell(t0, f, g = 1, pan = 0) { const s = Math.floor(t0 * SR); for (let j = 0; j < SR * 1.2; j++) { const x = j / SR;
  const v = Math.sin(2 * Math.PI * f * x) * env(x, 0.003, 0.35) + 0.4 * Math.sin(2 * Math.PI * f * 2.76 * x) * env(x, 0.002, 0.12) + 0.2 * Math.sin(2 * Math.PI * f * 5.4 * x) * env(x, 0.001, 0.05);
  add(s + j, v * 0.07 * g, pan, 0.6); } }
function thud(t0, g = 1) { const s = Math.floor(t0 * SR); let ph = 0; for (let j = 0; j < SR * 0.3; j++) { const x = j / SR; ph += 2 * Math.PI * (70 + 90 * Math.exp(-x * 40)) / SR;
  add(s + j, Math.sin(ph) * env(x, 0.001, 0.08) * 0.5 * g, 0, 0.2); } }
function pluck(t0, f, g = 1) { // Карплус-Стронг
  const s = Math.floor(t0 * SR), p = Math.round(SR / f), buf = new Float32Array(p); for (let i = 0; i < p; i++) buf[i] = rnd() * 2 - 1;
  let idx = 0; for (let j = 0; j < SR * 2.2; j++) { const a = buf[idx], b = buf[(idx + 1) % p]; buf[idx] = (a + b) * 0.4985; idx = (idx + 1) % p; add(s + j, a * 0.32 * g * Math.min(1, j / 40), 0, 0.4); } }
function tick(t0, g = 1, pan = 0) { const s = Math.floor(t0 * SR); for (let j = 0; j < SR * 0.04; j++) { const x = j / SR; add(s + j, Math.sin(2 * Math.PI * 2400 * x) * env(x, 0.0005, 0.006) * 0.12 * g, pan, 0.2); } }

// 01 ФОРМА — рождение
bell(0.02, 587.33, 1.2); bell(0.02, 880, 0.6, 0.3);
for (const [t, f] of [[0.9, 659.25], [1.35, 880], [1.8, 987.77], [2.15, 1174.66]]) bell(t, f, 0.5, (rnd() - 0.5));
riser(1.6, 3.0, 1.1);
// 02 ДВИЖЕНИЕ — взрыв
impact(3.0, 1.1); whoosh(3.0, 1.2, 1.2);
for (let b = 3.5; b < 5.5; b += 0.5) kick(b, 0.8);
for (let b = 3.25; b < 5.5; b += 0.25) hat(b, b % 0.5 ? 1 : 0.5);
whoosh(5.1, 0.8, 0.9);
// 03 ТИПОГРАФИКА
impact(5.5, 0.7);
for (let b = 6.0; b < 8.5; b += 0.5) kick(b, 0.85);
for (let b = 5.75; b < 8.5; b += 0.25) hat(b, b % 0.5 ? 1 : 0.5);
clap(6.5); clap(7.5);
for (const [t0, n] of [[7.2, 4], [7.9, 5]]) for (let i = 0; i < n; i++) tick(t0 + i * 0.035 + 0.05, 1, (i / n - 0.5));
tick(7.05, 0.8); tick(7.75, 0.8);
// 04 ФИЗИКА
impact(8.5, 0.6); whoosh(8.5, 0.5, 0.7);
for (const e of events.filter(e => e.type === 'hit')) thud(e.t, Math.min(1.1, e.v / 1400));
for (let b = 9.0; b < 11; b += 0.5) hat(b + 0.25, 0.7);
pluck(10.2, 110, 1.2); pluck(10.2, 165, 0.6); whoosh(10.2, 0.7, 1);
// 05 ГЕНЕРАЦИЯ
impact(11.0, 0.6);
const arp = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880, 1046.5];
for (let i = 0; i < 16; i++) bell(11.0 + i * 0.125, arp[(i * 3) % arp.length], 0.6, Math.sin(i) * 0.6);
riser(12.1, 13.0, 0.9);
// финал
impact(13.0, 1.2); bell(13.0, 587.33, 1.4); bell(13.0, 880, 1, -0.3); bell(13.06, 1174.66, 0.7, 0.3);
bell(13.6, 659.25, 0.5, 0.4); bell(14.0, 440, 0.6, -0.4);

// --- реверб: несколько гребёнчатых фильтров + allpass
function reverb(src, delays, fb) { const out = new Float32Array(N); for (const d of delays) { const buf = new Float32Array(d); let k = 0; for (let i = 0; i < N; i++) { const y = buf[k]; buf[k] = src[i] + y * fb; out[i] += y / delays.length; k = (k + 1) % d; } } return out; }
const rvL = reverb(SEND, [1557, 1617, 1491, 1422], 0.83), rvR = reverb(SEND, [1277, 1356, 1188, 1116], 0.83);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] += rvL[i] * 0.55; R[i] += rvR[i] * 0.55; L[i] = Math.tanh(L[i] * 1.1); R[i] = Math.tanh(R[i] * 1.1); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const g = 0.89 / peak;
const fadeN = SR * 0.3;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const f = i > N - fadeN ? (N - i) / fadeN : 1;
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g * f)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g * f)) * 32767), 46 + i * 4); }
fs.writeFileSync(out, buf);
console.log('wav ok, hits:', events.filter(e => e.type === 'hit').length, 'peak', peak.toFixed(2));
