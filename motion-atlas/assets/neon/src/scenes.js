// Multi-Scene Motion Graphics Engine (1920x1080 @ 60 FPS, 15.0s / 900 frames)
// All animation curves, physics, typography, UI dashboards, particles & vector morphing

export const W = 1920;
export const H = 1080;
export const FPS = 60;
export const DURATION = 15.0;
export const TOTAL_FRAMES = FPS * DURATION; // 900

// -----------------------------------------------------------------------------
// Math, Easing & Deterministic PRNG
// -----------------------------------------------------------------------------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, x) => {
  const t = invLerp(a, b, x);
  return t * t * (3 - 2 * t);
};

export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)));
export const easeInExpo = (t) => (t <= 0 ? 0 : Math.pow(2, 10 * (clamp(t) - 1)));
export const easeInOutQuart = (t) => {
  t = clamp(t);
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInCubic = (t) => Math.pow(clamp(t), 3);
export const easeOutBack = (t, s = 1.70158) => {
  t = clamp(t);
  return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
};
export const spring = (t, stiffness = 220, damping = 18) => {
  if (t <= 0) return 0;
  if (t > 2.0) return 1;
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
};

// 120 BPM beat envelope (sharp attack, exponential decay every 0.5s)
export function beatEnv(t, period = 0.5, decay = 7.5) {
  const phase = ((t % period) + period) % period;
  return Math.exp(-phase * decay);
}

// Deterministic mulberry32 PRNG
function makeRng(seed = 202604) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Helper: rounded rect path
function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Helper: draw tracked uppercase text (consistent across Chromium versions)
function drawTrackedText(ctx, text, x, y, tracking = 0, align = 'left', strokeOnly = false) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
  let curX = x;
  if (align === 'center') curX = x - totalW / 2;
  else if (align === 'right') curX = x - totalW;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    if (strokeOnly) ctx.strokeText(chars[i], curX, y);
    else ctx.fillText(chars[i], curX, y);
    curX += widths[i] + tracking;
  }
  return totalW;
}

// Helper: masked baseline text reveal
function drawMaskedHeadline(ctx, text, x, y, fontSize, progress, {
  font = '700',
  family = '"Bahnschrift", "Segoe UI", Arial, sans-serif',
  fillStyle = '#F5F3EC',
  trackingStart = 34,
  trackingEnd = 6,
  align = 'center',
  offsetY = 1.15,
  strokeOnly = false,
  lineWidth = 2,
} = {}) {
  const p = easeOutExpo(progress);
  if (p <= 0.001) return;
  ctx.save();
  ctx.font = `${font} ${fontSize}px ${family}`;
  ctx.textBaseline = 'alphabetic';
  const clipTop = y - fontSize * 0.96;
  const clipH = fontSize * 1.24;
  ctx.beginPath();
  ctx.rect(0, clipTop, W, clipH);
  ctx.clip();

  const slideY = y + (1 - p) * fontSize * offsetY;
  const tracking = lerp(trackingStart, trackingEnd, p);
  if (strokeOnly) {
    ctx.strokeStyle = fillStyle;
    ctx.lineWidth = lineWidth;
  } else {
    ctx.fillStyle = fillStyle;
  }
  drawTrackedText(ctx, text, x, slideY, tracking, align, strokeOnly);
  ctx.restore();
}

// Helper: crisp editorial section callout badge
function drawSectionCallout(ctx, num, title, subtitle, x, y, localT, darkTheme = true) {
  const p1 = easeOutExpo(invLerp(0.05, 0.55, localT));
  const p2 = easeOutExpo(invLerp(0.18, 0.72, localT));
  if (p1 <= 0.001) return;

  ctx.save();
  ctx.translate(x, y);

  const ink = darkTheme ? '#F4F2EC' : '#0E1018';
  const subInk = darkTheme ? 'rgba(244,242,236,0.62)' : 'rgba(14,16,24,0.58)';
  const accent = darkTheme ? '#00F0FF' : '#7B4DFF';

  // Animated vertical accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 4, 62 * p1);

  // Clip text slide from left
  ctx.beginPath();
  ctx.rect(14, -8, 760, 82);
  ctx.clip();

  const tx = 18 - (1 - p1) * 42;
  ctx.font = '700 18px "Consolas", monospace';
  ctx.fillStyle = accent;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(num, tx, 2);

  ctx.font = '700 32px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillStyle = ink;
  drawTrackedText(ctx, title, tx + 52, 0, 2.5, 'left');

  const tx2 = 18 - (1 - p2) * 32;
  ctx.font = '600 15px "Consolas", monospace';
  ctx.fillStyle = subInk;
  ctx.globalAlpha = p2;
  drawTrackedText(ctx, subtitle, tx2, 42, 2.2, 'left');

  ctx.restore();
}

// -----------------------------------------------------------------------------
// ACT III Particle System (pre-initialized deterministically, stepped per frame)
// -----------------------------------------------------------------------------
const PARTICLE_COUNT = 2600;
const trailCanvas = document.createElement('canvas');
trailCanvas.width = W;
trailCanvas.height = H;
const trailCtx = trailCanvas.getContext('2d');

let particles = [];
let particleLastFrame = -1;

function resetParticles() {
  const rng = makeRng(90210);
  particles = new Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const ang = rng() * Math.PI * 2;
    const speed = 260 + Math.pow(rng(), 0.7) * 1450;
    const layer = rng();
    particles[i] = {
      x: W / 2 + Math.cos(ang) * (10 + rng() * 36),
      y: H / 2 + Math.sin(ang) * (10 + rng() * 36),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      size: 1.4 + Math.pow(rng(), 2.2) * 4.2,
      hueSeed: rng(),
      phase: rng() * Math.PI * 2,
      ribbonT: (i / PARTICLE_COUNT) * Math.PI * 2,
      ribbonOff: (rng() - 0.5) * 62,
      layer,
    };
  }
  trailCtx.fillStyle = '#06070B';
  trailCtx.fillRect(0, 0, W, H);
  particleLastFrame = -1;
}

function curlVelocity(x, y, t) {
  const nx = (x - W * 0.5) * 0.0024;
  const ny = (y - H * 0.5) * 0.0024;
  const eps = 0.01;
  const pot = (px, py) =>
    Math.sin(px * 2.1 + t * 1.4) * Math.cos(py * 2.1 - t * 1.1) +
    0.55 * Math.sin((px - py) * 3.2 - t * 1.9) +
    0.35 * Math.cos((px + py) * 4.0 + t * 1.2);
  const dPdy = (pot(nx, ny + eps) - pot(nx, ny - eps)) / (2 * eps);
  const dPdx = (pot(nx + eps, ny) - pot(nx - eps, ny)) / (2 * eps);
  return [dPdy * 420, -dPdx * 420];
}

function stepParticlesToFrame(frameIdx) {
  const startFrame = 330; // t = 5.50s
  if (frameIdx < startFrame) {
    if (particleLastFrame !== -1) resetParticles();
    return;
  }
  if (particleLastFrame === -1 || frameIdx < particleLastFrame) {
    resetParticles();
    particleLastFrame = startFrame - 1;
  }

  const dt = 1 / FPS;
  for (let f = particleLastFrame + 1; f <= frameIdx; f++) {
    const localT = (f - startFrame) / FPS; // 0..2.50s
    const formation = smoothstep(0.85, 1.55, localT);
    const collapse = smoothstep(2.15, 2.42, localT);
    const beat = beatEnv(f / FPS);

    // Fade previous trails smoothly
    trailCtx.globalCompositeOperation = 'source-over';
    trailCtx.fillStyle = `rgba(6, 7, 11, ${lerp(0.16, 0.24, formation)})`;
    trailCtx.fillRect(0, 0, W, H);

    trailCtx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      const px = p.x;
      const py = p.y;

      if (collapse > 0.01) {
        // Compress vertically into horizontal laser slit at y = H/2
        const targetY = H * 0.5 + (p.hueSeed - 0.5) * 4;
        const targetX = W * 0.5 + (p.x - W * 0.5) * (1.015);
        p.vx = lerp(p.vx, (targetX - p.x) * 14, collapse * 0.35);
        p.vy = lerp(p.vy, (targetY - p.y) * 26, collapse * 0.55);
      } else if (formation > 0.01) {
        // Magnetic 3D Lissajous harmonic ribbon attractor
        const u = p.ribbonT + localT * 1.45;
        const rx = Math.sin(u * 2.0 + localT * 0.9) * 690 + Math.cos(u * 3.0) * 110;
        const ry = Math.sin(u * 3.0 - localT * 1.3) * 260 + Math.cos(u * 5.0 + localT * 2.0) * 55;
        const rz = Math.cos(u * 2.0 + localT * 1.1);
        const persp = 1.0 + rz * 0.24;
        const tx = W * 0.5 + rx * persp + Math.cos(p.phase + localT * 4) * p.ribbonOff * (1 - formation * 0.45);
        const ty = H * 0.5 + ry * persp + Math.sin(p.phase + localT * 4) * p.ribbonOff * (1 - formation * 0.45);

        const [cx, cy] = curlVelocity(p.x, p.y, localT);
        const ax = (tx - p.x) * (36 * formation) + cx * (1 - formation) * 1.8;
        const ay = (ty - p.y) * (36 * formation) + cy * (1 - formation) * 1.8;
        p.vx = (p.vx + ax * dt) * lerp(0.95, 0.78, formation);
        p.vy = (p.vy + ay * dt) * lerp(0.95, 0.78, formation);
      } else {
        // Free explosive curl flow field + gentle centripetal swirl
        const [cx, cy] = curlVelocity(p.x, p.y, localT);
        const dx = W * 0.5 - p.x;
        const dy = H * 0.5 - p.y;
        p.vx = (p.vx + (cx * 3.1 + dx * 0.65) * dt) * 0.968;
        p.vy = (p.vy + (cy * 3.1 + dy * 0.65) * dt) * 0.968;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Color by speed & hueSeed (cyan -> violet -> magenta -> lime sparks)
      const spd = Math.hypot(p.vx, p.vy);
      let r, g, b;
      if (p.hueSeed < 0.42) {
        r = 0; g = 235; b = 255; // Cyan
      } else if (p.hueSeed < 0.76) {
        r = 138; g = 75; b = 255; // Hyper violet
      } else if (p.hueSeed < 0.94) {
        r = 255; g = 46; b = 108; // Hot magenta
      } else {
        r = 205; g = 255; b = 35; // Acid lime spark
      }
      const alpha = clamp(0.26 + spd * 0.00055 + beat * 0.16, 0.22, 0.92);

      trailCtx.strokeStyle = `rgba(${r},${g},${b},${alpha})`;
      trailCtx.lineWidth = p.size * (0.75 + beat * 0.25);
      trailCtx.lineCap = 'round';
      trailCtx.beginPath();
      trailCtx.moveTo(px, py);
      trailCtx.lineTo(p.x, p.y);
      trailCtx.stroke();
    }
    trailCtx.globalCompositeOperation = 'source-over';
  }
  particleLastFrame = frameIdx;
}

// -----------------------------------------------------------------------------
// ACT I: Kinetic Typography & Swiss Editorial Grid (0.00s - 2.50s)
// -----------------------------------------------------------------------------
function drawAct1(ctx, t) {
  const beat = beatEnv(t);
  const gridP = easeOutExpo(invLerp(0.0, 0.55, t));

  // Solid deep obsidian background (will be iris-punched at t=2.05..2.50 to reveal WebGL Act II!)
  ctx.fillStyle = '#06070B';
  ctx.fillRect(0, 0, W, H);

  // Subtle radial ambient glow
  const radG = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 920);
  radG.addColorStop(0, `rgba(123, 77, 255, ${0.14 + beat * 0.06})`);
  radG.addColorStop(0.55, `rgba(0, 240, 255, ${0.06 + beat * 0.03})`);
  radG.addColorStop(1, 'rgba(6, 7, 11, 0)');
  ctx.fillStyle = radG;
  ctx.fillRect(0, 0, W, H);

  // Swiss architectural grid drawing in smoothly
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 242, 236, 0.065)';
  ctx.lineWidth = 1;
  const cols = 12;
  const rows = 6;
  for (let i = 1; i < cols; i++) {
    const x = (W / cols) * i;
    const hLen = H * easeOutExpo(invLerp(i * 0.018, i * 0.018 + 0.4, t));
    ctx.beginPath();
    ctx.moveTo(x, H / 2 - hLen / 2);
    ctx.lineTo(x, H / 2 + hLen / 2);
    ctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (H / rows) * j;
    const wLen = W * easeOutExpo(invLerp(j * 0.025, j * 0.025 + 0.45, t));
    ctx.beginPath();
    ctx.moveTo(W / 2 - wLen / 2, y);
    ctx.lineTo(W / 2 + wLen / 2, y);
    ctx.stroke();
  }

  // Plus reticles at grid intersections
  ctx.strokeStyle = `rgba(0, 240, 255, ${0.28 * gridP})`;
  for (let i = 2; i <= 10; i += 4) {
    for (let j = 1; j <= 5; j += 2) {
      const gx = (W / cols) * i;
      const gy = (H / rows) * j;
      ctx.beginPath();
      ctx.moveTo(gx - 7, gy); ctx.lineTo(gx + 7, gy);
      ctx.moveTo(gx, gy - 7); ctx.lineTo(gx, gy + 7);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Horizontal kinetic kinetic shear pulse on beats 3.5 & 4.0 (t = 1.65..2.05)
  const sliceEnergy =
    Math.exp(-Math.pow((t - 1.50) / 0.09, 2)) * 1.0 +
    Math.exp(-Math.pow((t - 1.85) / 0.08, 2)) * 0.85;

  // Dynamic zoom punch during portal build
  const zoomP = easeInExpo(invLerp(1.95, 2.50, t));
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(1 + zoomP * 0.32, 1 + zoomP * 0.32);
  ctx.translate(-W / 2, -H / 2);

  // Subtle hollow kinetic echo behind line 2
  const echoP = easeOutExpo(invLerp(0.45, 1.1, t));
  if (echoP > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.22 * echoP;
    const drift = Math.sin(t * 2.8) * 18;
    drawMaskedHeadline(ctx, 'CRAFTED', W / 2 + drift, 622, 232, invLerp(0.42, 1.05, t), {
      fillStyle: '#00F0FF',
      strokeOnly: true,
      lineWidth: 2,
      trackingStart: 54,
      trackingEnd: 12,
    });
    ctx.restore();
  }

  // LINE 1: MOTION
  const shift1 = sliceEnergy * 34;
  drawMaskedHeadline(ctx, 'MOTION', W / 2 - shift1, 412, 232, invLerp(0.10, 0.72, t), {
    fillStyle: '#F5F3EC',
    trackingStart: 58,
    trackingEnd: 10,
  });

  // LINE 2: CRAFTED (Electric gradient)
  const grad2 = ctx.createLinearGradient(420, 440, 1500, 640);
  grad2.addColorStop(0, '#00F0FF');
  grad2.addColorStop(0.52, '#8A4FFF');
  grad2.addColorStop(1, '#FF2E63');
  drawMaskedHeadline(ctx, 'CRAFTED', W / 2 + sliceEnergy * 42, 622, 232, invLerp(0.42, 1.02, t), {
    fillStyle: grad2,
    trackingStart: 48,
    trackingEnd: 12,
  });

  // LINE 3: IN EVERY FRAME. (Tight crisp bold editorial line)
  drawMaskedHeadline(ctx, 'IN EVERY FRAME.', W / 2 - sliceEnergy * 24, 792, 134, invLerp(0.78, 1.38, t), {
    fillStyle: '#F5F3EC',
    trackingStart: 32,
    trackingEnd: 10,
  });

  // Acid-lime Kinetic Pill Badge popping in cleanly above top-right of typography
  const pillS = spring(t - 0.95, 290, 17);
  if (pillS > 0.01) {
    ctx.save();
    ctx.translate(1485, 206);
    ctx.rotate(-0.035 + (1 - pillS) * 0.25);
    ctx.scale(pillS, pillS);
    roundRectPath(ctx, -148, -28, 296, 56, 28);
    ctx.fillStyle = '#C8FF00';
    ctx.fill();
    ctx.font = '700 21px "Consolas", monospace';
    ctx.fillStyle = '#06070B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOWREEL // 2026', 0, 2);
    ctx.restore();
  }

  // Spinning kinetic 8-point star badge left of line 1
  const starS = spring(t - 0.65, 240, 16);
  if (starS > 0.01) {
    ctx.save();
    ctx.translate(390, 336);
    ctx.rotate(t * 2.4);
    ctx.scale(starS, starS);
    ctx.strokeStyle = '#FF2E63';
    ctx.lineWidth = 4;
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.lineTo(36, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#F5F3EC';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Kinetic neon sweep bars on beat hit
  if (sliceEnergy > 0.05) {
    ctx.fillStyle = `rgba(0, 240, 255, ${sliceEnergy * 0.85})`;
    ctx.fillRect(0, 424, W * sliceEnergy, 5);
    ctx.fillStyle = `rgba(255, 46, 99, ${sliceEnergy * 0.85})`;
    ctx.fillRect(W * (1 - sliceEnergy), 638, W * sliceEnergy, 5);
  }

  // Micro tagline under headline
  const tagP = easeOutExpo(invLerp(1.12, 1.65, t));
  if (tagP > 0.01) {
    ctx.save();
    ctx.globalAlpha = tagP * 0.72;
    ctx.font = '600 18px "Consolas", monospace';
    ctx.fillStyle = '#F5F3EC';
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, 'TYPOGRAPHY  ·  3D GLSL  ·  PARTICLES  ·  UI MOTION  ·  VECTOR', W / 2, 875, 5, 'center');
    ctx.restore();
  }

  ctx.restore();

  // MATCH-CUT IRIS PORTAL (2.02s -> 2.50s)
  // Punches a growing circular portal straight through Act I revealing the WebGL2 3D sculpture underneath!
  const portalT = invLerp(2.02, 2.50, t);
  if (portalT > 0) {
    const r = easeInExpo(portalT) * 1240;
    // Punch hole via destination-out
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glowing portal rim ring
    ctx.save();
    const ringAlpha = 1 - smoothstep(0.82, 1.0, portalT);
    ctx.strokeStyle = `rgba(0, 240, 255, ${ringAlpha * 0.95})`;
    ctx.lineWidth = lerp(6, 26, portalT);
    ctx.shadowColor = '#00F0FF';
    ctx.shadowBlur = 32;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.max(1, r), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 46, 99, ${ringAlpha * 0.75})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.max(1, r + 18), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// -----------------------------------------------------------------------------
// ACT II: 3D Raymarched GLSL SDF HUD Overlay (2.50s - 5.50s)
// (Background is real-time WebGL2 raymarched liquid-chrome SDF!)
// -----------------------------------------------------------------------------
function drawAct2Overlay(ctx, t) {
  const localT = t - 2.50; // 0..3.00s
  const beat = beatEnv(t);
  const introP = easeOutExpo(invLerp(0.0, 0.55, localT));
  const explodeP = smoothstep(2.65, 2.94, localT);

  // Subtle orbiting telemetry rings framing the 3D sculpture
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.globalAlpha = introP * (1 - explodeP * 0.8);

  // Outer dashed precision ring
  ctx.save();
  ctx.rotate(localT * 0.25);
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([12, 18]);
  ctx.beginPath();
  ctx.arc(0, 0, 395 + beat * 12 - explodeP * 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Tilted 3D elliptical orbital track
  ctx.save();
  ctx.rotate(-0.34 + Math.sin(localT * 0.7) * 0.08);
  ctx.strokeStyle = 'rgba(138, 79, 255, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 520 - explodeP * 160, 148 - explodeP * 40, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting glowing satellite node on the ellipse
  const satAng = localT * 2.2;
  const sx = Math.cos(satAng) * (520 - explodeP * 160);
  const sy = Math.sin(satAng) * (148 - explodeP * 40);
  ctx.fillStyle = '#00F0FF';
  ctx.shadowColor = '#00F0FF';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tracking crosshair targeting the sculpture's moving rim
  const targetX = Math.cos(localT * 1.1) * 190;
  const targetY = Math.sin(localT * 1.4) * 115 - 35;
  ctx.strokeStyle = 'rgba(200, 255, 0, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(targetX, targetY, 16 + beat * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(targetX - 24, targetY); ctx.lineTo(targetX - 10, targetY);
  ctx.moveTo(targetX + 10, targetY); ctx.lineTo(targetX + 24, targetY);
  ctx.moveTo(targetX, targetY - 24); ctx.lineTo(targetX, targetY - 10);
  ctx.moveTo(targetX, targetY + 10); ctx.lineTo(targetX, targetY + 24);
  ctx.stroke();

  // Dynamic leader line from target to technical readout (positioned cleanly in dark right margin)
  const callX = 520;
  const callY = -275;
  ctx.strokeStyle = 'rgba(200, 255, 0, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(targetX + 16, targetY - 12);
  ctx.lineTo(callX - 42, callY);
  ctx.lineTo(callX, callY);
  ctx.stroke();

  roundRectPath(ctx, callX, callY - 34, 336, 68, 12);
  ctx.fillStyle = 'rgba(6, 7, 11, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 255, 0, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.font = '700 16px "Consolas", monospace';
  ctx.fillStyle = '#C8FF00';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('SURFACE // IRIDESCENT SDF', callX + 18, callY - 4);
  ctx.font = '500 14px "Consolas", monospace';
  ctx.fillStyle = 'rgba(244,242,236,0.84)';
  ctx.textBaseline = 'top';
  const morphLabel = localT < 1.1 ? 'MORPH: SPHERE -> OCTAHEDRON' : 'MORPH: OCTAHEDRON -> CUBE';
  ctx.fillText(morphLabel, callX + 18, callY + 6);
  ctx.restore();

  // Section Callout bottom-left
  ctx.save();
  ctx.globalAlpha = 1 - explodeP;
  drawSectionCallout(
    ctx,
    '01 /',
    '3D GLSL SHADERS',
    'RAYMARCHED SDF · THIN-FILM IRIDESCENCE · 84 STEPS',
    92,
    898,
    localT,
    true
  );

  // Subtle right-side live shader telemetry
  const telP = easeOutExpo(invLerp(0.25, 0.8, localT));
  ctx.globalAlpha = telP * (1 - explodeP);
  ctx.font = '600 15px "Consolas", monospace';
  ctx.fillStyle = 'rgba(244,242,236,0.68)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`FIELD BLEND   smin(k=0.34)`, W - 92, 892);
  ctx.fillText(`LIGHTING      3-PT STUDIO + FRESNEL`, W - 92, 918);
  ctx.fillStyle = '#00F0FF';
  ctx.fillText(`GPU PIPELINE  WEBGL2 // REAL-TIME`, W - 92, 944);
  ctx.restore();

  // Detonation shockwave ring right before Act III explosion (localT = 2.84..3.00)
  const detT = invLerp(2.84, 3.00, localT);
  if (detT > 0) {
    ctx.save();
    const r = easeOutExpo(detT) * 980;
    ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - detT) * 0.95})`;
    ctx.lineWidth = lerp(28, 3, detT);
    ctx.shadowColor = '#00F0FF';
    ctx.shadowBlur = 40;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// -----------------------------------------------------------------------------
// ACT III: Generative Particles, Curl Flow & Audio Spectrum (5.50s - 8.00s)
// -----------------------------------------------------------------------------
function drawAct3(ctx, t, frameIdx) {
  const localT = t - 5.50; // 0..2.50s
  const beat = beatEnv(t);

  stepParticlesToFrame(frameIdx);

  // Draw persistent silky particle trail buffer
  ctx.drawImage(trailCanvas, 0, 0);

  // Initial detonation shockwave ring fading out (localT = 0.00..0.45)
  const waveT = invLerp(0.0, 0.45, localT);
  if (waveT < 1) {
    ctx.save();
    const r = 180 + easeOutExpo(waveT) * 1020;
    ctx.strokeStyle = `rgba(255, 46, 108, ${(1 - waveT) * 0.72})`;
    ctx.lineWidth = lerp(18, 1, waveT);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Mirrored Audio-Reactive Frequency Spectrum rising during harmonic formation
  const specIn = easeOutExpo(invLerp(0.75, 1.35, localT));
  const specOut = 1 - smoothstep(2.10, 2.35, localT);
  const specVis = specIn * specOut;
  if (specVis > 0.01) {
    ctx.save();
    ctx.globalAlpha = specVis * 0.72;
    const bars = 64;
    const totalW = 1360;
    const startX = (W - totalW) / 2;
    const barW = totalW / bars;
    for (let i = 0; i < bars; i++) {
      const norm = i / (bars - 1);
      const sym = 1 - Math.abs(norm * 2 - 1);
      const hVal =
        (0.28 + 0.72 * sym) *
        (0.45 + 0.55 * Math.abs(Math.sin(i * 0.37 + localT * 7.2) * Math.cos(i * 0.19 - localT * 4.5))) *
        (0.65 + 0.55 * beat);
      const barH = hVal * 210 * specVis;
      const bx = startX + i * barW + barW * 0.22;

      const g = ctx.createLinearGradient(0, H / 2 - barH, 0, H / 2 + barH);
      g.addColorStop(0, '#00F0FF');
      g.addColorStop(0.5, '#8A4FFF');
      g.addColorStop(1, '#FF2E63');
      ctx.fillStyle = g;
      roundRectPath(ctx, bx, H / 2 - barH, barW * 0.52, barH * 2, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  // Editorial section callout top-left
  ctx.save();
  ctx.globalAlpha = 1 - smoothstep(2.12, 2.35, localT);
  drawSectionCallout(
    ctx,
    '02 /',
    'GENERATIVE PHYSICS',
    '2,600 PARTICLES · CURL FLOW FIELD · HARMONIC ATTRACTOR',
    92,
    94,
    localT,
    true
  );
  ctx.restore();

  // Horizontal laser-beam compression & vertical shutter split reveal (localT = 2.18..2.50)
  const beamT = invLerp(2.18, 2.40, localT);
  const splitT = invLerp(2.36, 2.50, localT);
  if (beamT > 0) {
    ctx.save();
    const glowH = lerp(2, 16, beamT);
    const beamG = ctx.createLinearGradient(0, H / 2 - glowH * 4, 0, H / 2 + glowH * 4);
    beamG.addColorStop(0, 'rgba(0, 240, 255, 0)');
    beamG.addColorStop(0.5, `rgba(255, 255, 255, ${beamT})`);
    beamG.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = beamG;
    ctx.fillRect(0, H / 2 - glowH * 4, W, glowH * 8);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, H / 2 - 2, W, 4);
    ctx.restore();
  }

  if (splitT > 0) {
    // Open luminous Act IV preview gap from center vertically!
    const gap = easeInExpo(splitT) * H;
    ctx.save();
    ctx.fillStyle = '#F3F0E8';
    ctx.fillRect(0, H / 2 - gap / 2, W, gap);
    ctx.restore();
  }
}

// -----------------------------------------------------------------------------
// ACT IV: High-Contrast Light Mode — UI / Product Motion & Data Viz (8.00s - 10.75s)
// -----------------------------------------------------------------------------
function drawAct4(ctx, t) {
  const localT = t - 8.00; // 0..2.75s
  const beat = beatEnv(t);

  // Luxury warm editorial gallery light canvas
  ctx.fillStyle = '#F3F0E8';
  ctx.fillRect(0, 0, W, H);

  // Architectural subtle dot grid
  ctx.fillStyle = 'rgba(14, 16, 24, 0.11)';
  for (let gx = 60; gx < W; gx += 48) {
    for (let gy = 60; gy < H; gy += 48) {
      ctx.fillRect(gx, gy, 2.2, 2.2);
    }
  }

  // Subtle pastel ambient mesh blobs on light background
  const b1 = ctx.createRadialGradient(340, 820, 40, 340, 820, 540);
  b1.addColorStop(0, 'rgba(123, 77, 255, 0.10)');
  b1.addColorStop(1, 'rgba(123, 77, 255, 0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, 0, W, H);

  const b2 = ctx.createRadialGradient(1580, 260, 40, 1580, 260, 520);
  b2.addColorStop(0, 'rgba(0, 194, 168, 0.10)');
  b2.addColorStop(1, 'rgba(0, 194, 168, 0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 0, W, H);

  // Editorial header top-left
  drawSectionCallout(
    ctx,
    '03 /',
    'UI & DATA MOTION',
    'SPRING PHYSICS · LIVE CHARTS · MICRO-INTERACTIONS',
    92,
    84,
    localT,
    false
  );

  // Click state at localT = 1.50s (t = 9.50s, exact Beat 19!)
  const clickT = localT - 1.50;
  const isToggled = clickT >= 0;
  const toggleAnim = easeOutExpo(invLerp(0, 0.32, clickT));

  // ---------------- CARD 1: HERO SPLINE ANALYTICS CARD (Left) ----------------
  const c1Spring = spring(localT - 0.06, 210, 18);
  if (c1Spring > 0.001) {
    ctx.save();
    const cx = 104;
    const cy = 218 + (1 - c1Spring) * 140;
    const cw = 980;
    const ch = 720;

    ctx.translate(cx + cw / 2, cy + ch / 2);
    ctx.scale(lerp(0.92, 1, c1Spring), lerp(0.92, 1, c1Spring));
    ctx.translate(-cw / 2, -ch / 2);

    // Multi-layer soft luxury elevation shadow
    ctx.shadowColor = 'rgba(14, 16, 24, 0.11)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 24;
    roundRectPath(ctx, 0, 0, cw, ch, 32);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = 'rgba(14, 16, 24, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Card header
    ctx.font = '700 16px "Consolas", monospace';
    ctx.fillStyle = '#7B4DFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('PERFORMANCE ANALYTICS // LIVE', 46, 42);

    // Animated rolling KPI number (smooth 0 -> 348%, then boosts to 412% on click)
    const countP = easeOutExpo(invLerp(0.15, 1.35, localT));
    const val = Math.round(lerp(0, 348, countP) + toggleAnim * 64);
    ctx.font = '700 92px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillStyle = '#0E1018';
    ctx.fillText(`+${val}%`, 44, 74);

    // Trend badge pill
    roundRectPath(ctx, 324, 96, 174, 42, 21);
    ctx.fillStyle = isToggled ? '#0E1018' : 'rgba(0, 194, 168, 0.14)';
    ctx.fill();
    ctx.font = '700 18px "Consolas", monospace';
    ctx.fillStyle = isToggled ? '#C8FF00' : '#009680';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▲ 60.0 FPS', 324 + 87, 118);

    // Horizontal subtle chart gridlines
    const chartX = 52;
    const chartY = 238;
    const chartW = cw - 104;
    const chartH = 380;
    ctx.strokeStyle = 'rgba(14, 16, 24, 0.07)';
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const gy = chartY + (chartH / 4) * k;
      ctx.beginPath();
      ctx.moveTo(chartX, gy);
      ctx.lineTo(chartX + chartW, gy);
      ctx.stroke();
    }

    // Smooth spline curve data points (elevates slightly when toggled!)
    const pts = [
      [0.00, 0.84],
      [0.14, 0.68],
      [0.28, 0.74],
      [0.44, 0.46],
      [0.60, 0.52],
      [0.76, 0.24 - toggleAnim * 0.08],
      [0.88, 0.30 - toggleAnim * 0.09],
      [1.00, 0.10 - toggleAnim * 0.05],
    ].map(([nx, ny]) => [chartX + nx * chartW, chartY + ny * chartH]);

    // Reveal clip for left-to-right spline draw
    const drawP = easeOutExpo(invLerp(0.18, 1.30, localT));
    ctx.save();
    ctx.beginPath();
    ctx.rect(chartX - 10, chartY - 30, (chartW + 20) * drawP, chartH + 50);
    ctx.clip();

    // Area gradient fill under spline
    const areaG = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
    areaG.addColorStop(0, isToggled ? 'rgba(0, 194, 168, 0.34)' : 'rgba(123, 77, 255, 0.30)');
    areaG.addColorStop(1, 'rgba(123, 77, 255, 0.0)');

    ctx.beginPath();
    ctx.moveTo(pts[0][0], chartY + chartH);
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i][0] + pts[i + 1][0]) / 2;
      const yc = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    ctx.lineTo(pts[pts.length - 1][0], chartY + chartH);
    ctx.closePath();
    ctx.fillStyle = areaG;
    ctx.fill();

    // Main spline stroke
    const lineG = ctx.createLinearGradient(chartX, 0, chartX + chartW, 0);
    lineG.addColorStop(0, '#7B4DFF');
    lineG.addColorStop(0.55, '#00B8FF');
    lineG.addColorStop(1, isToggled ? '#00C2A8' : '#FF2E63');

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const xc = (pts[i][0] + pts[i + 1][0]) / 2;
      const yc = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Glowing active dot + tooltip riding the curve peak
    if (drawP > 0.55) {
      const dotX = pts[5][0];
      const dotY = pts[5][1];
      ctx.strokeStyle = 'rgba(123, 77, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(dotX, dotY);
      ctx.lineTo(dotX, chartY + chartH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#7B4DFF';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 10 + beat * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Floating dark tooltip pill
      const tipS = spring(localT - 0.72, 260, 17);
      ctx.save();
      ctx.translate(dotX, dotY - 46);
      ctx.scale(tipS, tipS);
      roundRectPath(ctx, -78, -22, 156, 42, 12);
      ctx.fillStyle = '#0E1018';
      ctx.fill();
      ctx.font = '700 17px "Consolas", monospace';
      ctx.fillStyle = '#C8FF00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PEAK 99.8ms', 0, 1);
      ctx.restore();
    }

    // Bottom X-axis labels
    ctx.font = '600 14px "Consolas", monospace';
    ctx.fillStyle = 'rgba(14, 16, 24, 0.45)';
    ctx.textAlign = 'center';
    const months = ['01', '02', '03', '04', '05', '06', '07', '08'];
    for (let i = 0; i < months.length; i++) {
      ctx.fillText(`M${months[i]}`, chartX + (chartW / 7) * i, chartY + chartH + 28);
    }

    ctx.restore();
  }

  // ---------------- CARD 2: RADIAL DONUT & KPI CARD (Top-Right) ----------------
  const c2Spring = spring(localT - 0.16, 220, 18);
  if (c2Spring > 0.001) {
    ctx.save();
    const cx = 1126;
    const cy = 218 + (1 - c2Spring) * 120;
    const cw = 690;
    const ch = 352;

    ctx.translate(cx + cw / 2, cy + ch / 2);
    ctx.scale(lerp(0.92, 1, c2Spring), lerp(0.92, 1, c2Spring));
    ctx.translate(-cw / 2, -ch / 2);

    ctx.shadowColor = 'rgba(14, 16, 24, 0.10)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 20;
    roundRectPath(ctx, 0, 0, cw, ch, 30);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(14, 16, 24, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Animated 3-segment Radial Donut
    const ringP = easeOutExpo(invLerp(0.24, 1.35, localT));
    const rx = 178;
    const ry = ch / 2;
    const rad = 104;

    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(14, 16, 24, 0.06)';
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.stroke();

    const segs = [
      { frac: 0.50, color: '#7B4DFF' },
      { frac: 0.28, color: '#FF2E63' },
      { frac: 0.18, color: '#00C2A8' },
    ];
    let ang = -Math.PI / 2;
    for (const s of segs) {
      const span = Math.max(0.001, (s.frac * Math.PI * 2 - 0.18) * ringP);
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, ang, ang + span);
      ctx.stroke();
      ang += s.frac * Math.PI * 2;
    }

    // Center donut figure
    ctx.font = '700 48px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillStyle = '#0E1018';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${(99.8 * ringP).toFixed(1)}%`, rx, ry - 4);
    ctx.font = '700 13px "Consolas", monospace';
    ctx.fillStyle = 'rgba(14, 16, 24, 0.48)';
    ctx.fillText('PRECISION', rx, ry + 32);

    // Right legend & animated mini bars
    const labels = [
      { name: '3D SHADERS', pct: '50%', w: 0.92, col: '#7B4DFF' },
      { name: 'KINETIC UI', pct: '28%', w: 0.64, col: '#FF2E63' },
      { name: 'PARTICLES', pct: '18%', w: 0.46, col: '#00C2A8' },
    ];
    for (let i = 0; i < labels.length; i++) {
      const ly = 72 + i * 82;
      const barP = easeOutExpo(invLerp(0.32 + i * 0.1, 1.15 + i * 0.1, localT));
      ctx.font = '700 16px "Consolas", monospace';
      ctx.fillStyle = '#0E1018';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(labels[i].name, 344, ly);

      ctx.textAlign = 'right';
      ctx.fillStyle = labels[i].col;
      ctx.fillText(labels[i].pct, cw - 46, ly);

      roundRectPath(ctx, 344, ly + 28, cw - 390, 12, 6);
      ctx.fillStyle = 'rgba(14, 16, 24, 0.07)';
      ctx.fill();

      roundRectPath(ctx, 344, ly + 28, Math.max(12, (cw - 390) * labels[i].w * barP), 12, 6);
      ctx.fillStyle = labels[i].col;
      ctx.fill();
    }

    ctx.restore();
  }

  // ---------------- CARD 3: INTERACTIVE TOGGLE & MICRO-INTERACTION CARD (Bottom-Right) ----------------
  const c3Spring = spring(localT - 0.26, 220, 18);
  const toggleBtnCenter = { x: 1126 + 575, y: 612 + 124 };
  if (c3Spring > 0.001) {
    ctx.save();
    const cx = 1126;
    const cy = 612 + (1 - c3Spring) * 120;
    const cw = 690;
    const ch = 326;

    // Slight tactile press pulse right on click
    const pressScale = clickT >= 0 && clickT < 0.22 ? 1 - Math.sin((clickT / 0.22) * Math.PI) * 0.025 : 1;

    ctx.translate(cx + cw / 2, cy + ch / 2);
    ctx.scale(lerp(0.92, 1, c3Spring) * pressScale, lerp(0.92, 1, c3Spring) * pressScale);
    ctx.translate(-cw / 2, -ch / 2);

    ctx.shadowColor = 'rgba(14, 16, 24, 0.14)';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 20;
    roundRectPath(ctx, 0, 0, cw, ch, 30);

    // Smooth dark-mode card flip on toggle!
    const darkBg = `rgb(${Math.round(lerp(255, 14, toggleAnim))}, ${Math.round(lerp(255, 16, toggleAnim))}, ${Math.round(lerp(255, 24, toggleAnim))})`;
    ctx.fillStyle = darkBg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = isToggled ? 'rgba(200, 255, 0, 0.4)' : 'rgba(14, 16, 24, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Expanding tactile ripple clipped inside card
    if (clickT > 0 && clickT < 0.75) {
      ctx.save();
      roundRectPath(ctx, 0, 0, cw, ch, 30);
      ctx.clip();
      const ripR = easeOutExpo(clickT / 0.75) * 760;
      ctx.strokeStyle = `rgba(200, 255, 0, ${(1 - clickT / 0.75) * 0.7})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(575, 124, ripR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const titleCol = isToggled ? '#F5F3EC' : '#0E1018';
    const subCol = isToggled ? 'rgba(245,243,236,0.62)' : 'rgba(14,16,24,0.55)';

    ctx.font = '700 15px "Consolas", monospace';
    ctx.fillStyle = isToggled ? '#C8FF00' : '#7B4DFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('INTERACTIVE STATE', 46, 42);

    ctx.font = '700 40px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillStyle = titleCol;
    ctx.fillText(isToggled ? 'TURBO MOTION ON' : 'MOTION ENGINE', 46, 78);

    ctx.font = '500 17px "Segoe UI", sans-serif';
    ctx.fillStyle = subCol;
    ctx.fillText(isToggled ? 'Real-time GPU shaders & physics active' : 'Click to trigger live state morph', 46, 134);

    // Animated Toggle Switch
    const swX = 515;
    const swY = 92;
    const swW = 124;
    const swH = 64;
    roundRectPath(ctx, swX, swY, swW, swH, 32);
    ctx.fillStyle = isToggled ? '#C8FF00' : '#E2DED5';
    ctx.fill();

    const knobX = lerp(swX + 32, swX + swW - 32, toggleAnim);
    ctx.fillStyle = isToggled ? '#0E1018' : '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(knobX, swY + 32, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Mini animated waveform equalizer inside Card 3
    const eqBars = 28;
    for (let i = 0; i < eqBars; i++) {
      const amp = (0.28 + 0.72 * Math.abs(Math.sin(i * 0.55 + localT * (isToggled ? 9 : 4.5)))) * (isToggled ? 76 : 44);
      const bx = 46 + i * 21.5;
      roundRectPath(ctx, bx, 272 - amp, 12, amp, 6);
      ctx.fillStyle = isToggled
        ? (i % 3 === 0 ? '#00F0FF' : i % 3 === 1 ? '#C8FF00' : '#7B4DFF')
        : 'rgba(123, 77, 255, 0.28)';
      ctx.fill();
    }

    ctx.restore();
  }

  // Toast notification pill popping in after click!
  if (clickT > 0.08) {
    const toastS = spring(clickT - 0.08, 280, 17);
    ctx.save();
    ctx.translate(1470, 132 - (1 - toastS) * 28);
    ctx.scale(toastS, toastS);
    ctx.shadowColor = 'rgba(14, 16, 24, 0.18)';
    ctx.shadowBlur = 24;
    roundRectPath(ctx, -195, -28, 390, 56, 28);
    ctx.fillStyle = '#0E1018';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.fillStyle = '#C8FF00';
    ctx.beginPath();
    ctx.arc(-162, 0, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 18px "Consolas", monospace';
    ctx.fillStyle = '#F5F3EC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STATE SYNCED · 60 FPS', -138, 1);
    ctx.restore();
  }

  // Animated Vector Pointer gliding in along curved arc & clicking toggle at localT = 1.50s
  const curIn = easeInOutQuart(invLerp(0.85, 1.46, localT));
  const curOut = easeInExpo(invLerp(1.92, 2.38, localT));
  if (curIn > 0.01 && curOut < 0.99) {
    const startX = 1860, startY = 1040;
    const ctrlX = 1520, ctrlY = 920;
    const endX = toggleBtnCenter.x, endY = toggleBtnCenter.y;
    const u = curIn;
    const x = (1 - u) * (1 - u) * startX + 2 * (1 - u) * u * ctrlX + u * u * endX + curOut * 280;
    const y = (1 - u) * (1 - u) * startY + 2 * (1 - u) * u * ctrlY + u * u * endY + curOut * 160;
    const clickSquash = clickT >= 0 && clickT < 0.16 ? 1 - Math.sin((clickT / 0.16) * Math.PI) * 0.22 : 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(clickSquash, clickSquash);
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 38);
    ctx.lineTo(11, 28);
    ctx.lineTo(19, 44);
    ctx.lineTo(26, 40);
    ctx.lineTo(18, 25);
    ctx.lineTo(31, 25);
    ctx.closePath();
    ctx.fillStyle = '#0E1018';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // MATCH-CUT LIQUID INK METABALL WAVE TRANSITION (localT = 2.35..2.75s)
  const wipeT = invLerp(2.35, 2.75, localT);
  if (wipeT > 0) {
    const layers = [
      { delay: 0.00, color: '#C8FF00' },
      { delay: 0.07, color: '#00F0FF' },
      { delay: 0.14, color: '#7B4DFF' },
      { delay: 0.21, color: '#FF2E63' },
      { delay: 0.28, color: '#06070B' },
    ];
    for (const lay of layers) {
      const p = easeInOutQuart(invLerp(lay.delay, 1.0, wipeT));
      if (p <= 0.001) continue;
      ctx.save();
      ctx.fillStyle = lay.color;
      ctx.beginPath();
      const front = lerp(W + H + 260, -260, p);
      ctx.moveTo(W + 100, H + 100);
      ctx.lineTo(W + 100, -100);
      for (let sy = -100; sy <= H + 100; sy += 28) {
        const wave = Math.sin(sy * 0.014 + wipeT * 10 + lay.delay * 24) * 75 * Math.sin(p * Math.PI);
        const sx = front - sy * 0.85 + wave;
        ctx.lineTo(sx, sy);
      }
      ctx.lineTo(W + 100, H + 100);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

// -----------------------------------------------------------------------------
// ACT V: Vector Morphing, Bauhaus Choreography & 3D Wireframe (10.75s - 13.00s)
// -----------------------------------------------------------------------------
function shapeRadius(type, angle) {
  if (type === 0) return 1.0; // Circle
  if (type === 1) {
    // 4-point Hyper-Sparkle Star
    const c = Math.abs(Math.cos(angle * 2));
    return 0.42 + 0.72 * Math.pow(c, 2.6);
  }
  if (type === 2) {
    // Bold Rounded Hexagon / Bauhaus Shield
    const n = 6;
    const sec = (Math.PI * 2) / n;
    const a = ((angle % sec) + sec) % sec - sec / 2;
    return 0.92 / Math.cos(a * 0.72);
  }
  // 8-lobe Kinetic Flower / Gear
  return 0.86 + 0.22 * Math.cos(angle * 8);
}

function drawAct5(ctx, t) {
  const localT = t - 10.75; // 0..2.25s
  const beat = beatEnv(t);
  const vortexT = invLerp(1.88, 2.25, localT);
  const vortexEase = easeInExpo(vortexT);

  // Semi-transparent clear so subtle WebGL ambient studio glow shows through
  ctx.fillStyle = 'rgba(6, 7, 11, 0.35)';
  ctx.fillRect(0, 0, W, H);

  // Diagonal Kinetic Outlined Typography Marquee Backdrop
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.18 + vortexEase * 1.4);
  ctx.scale(1 - vortexEase * 0.75, 1 - vortexEase * 0.75);
  ctx.globalAlpha = 0.11 * (1 - vortexEase);
  ctx.font = '700 154px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  const rows = [
    { txt: 'VECTOR  ·  MORPH  ·  ELASTIC  ·  VECTOR  ·  MORPH', y: -320, dir: 1 },
    { txt: 'ISOMETRIC  ·  3D WIREFRAME  ·  KINETIC  ·  ISOMETRIC', y: 0, dir: -1 },
    { txt: 'SQUASH  ·  STRETCH  ·  BAUHAUS  ·  SQUASH  ·  STRETCH', y: 320, dir: 1 },
  ];
  for (const r of rows) {
    const ox = ((localT * 240 * r.dir) % 900);
    ctx.strokeStyle = '#F5F3EC';
    ctx.lineWidth = 2;
    ctx.textAlign = 'center';
    ctx.strokeText(r.txt, ox, r.y);
  }
  ctx.restore();

  // Centerpiece Stage (implodes into vortex at end!)
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(vortexEase * 5.2);
  const masterScale = Math.max(0.001, 1 - vortexEase * 0.98);
  ctx.scale(masterScale, masterScale);

  // Orbiting Bauhaus Graphic Arcs & Dotted Satellites
  const orbitR = 390 + beat * 16;
  ctx.save();
  ctx.rotate(localT * 1.15);
  ctx.strokeStyle = '#00F0FF';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, orbitR, 0.2, 1.45);
  ctx.stroke();

  ctx.strokeStyle = '#FF2E63';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, orbitR, Math.PI + 0.2, Math.PI + 1.45);
  ctx.stroke();

  // Dotted secondary orbital ring
  ctx.strokeStyle = 'rgba(245, 243, 236, 0.32)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, orbitR + 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting geometric Bauhaus mini-shapes (triangle, square, lime dot)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + localT * 0.9;
    const sx = Math.cos(a) * (orbitR + 48);
    const sy = Math.sin(a) * (orbitR + 48);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(localT * 3 + i);
    if (i % 3 === 0) {
      ctx.fillStyle = '#C8FF00';
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    } else if (i % 3 === 1) {
      ctx.fillStyle = '#FF2E63';
      ctx.fillRect(-10, -10, 20, 20);
    } else {
      ctx.fillStyle = '#00F0FF';
      ctx.beginPath();
      ctx.moveTo(0, -13); ctx.lineTo(12, 10); ctx.lineTo(-12, 10);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // PHASE A (0.00 -> 1.18s): Smooth Parametric Vector Shape Morph with Elastic Squash & Stretch
  const phase3D = smoothstep(1.02, 1.32, localT);
  if (phase3D < 0.99) {
    ctx.save();
    ctx.globalAlpha = 1 - phase3D;
    const morphStep = localT / 0.48; // switches target every ~0.48s
    const idxA = Math.floor(morphStep) % 4;
    const idxB = (idxA + 1) % 4;
    const frac = easeOutBack(clamp((morphStep % 1) * 1.35, 0, 1), 1.35);

    // Squash & stretch impulse on beat
    const sq = 1 + beat * 0.14;
    const st = 1 / Math.sqrt(sq);
    ctx.rotate(localT * 1.25);
    ctx.scale(sq * (1 - phase3D * 0.4), st * (1 - phase3D * 0.4));

    const pts = 96;
    const baseR = 235;

    // 3 concentric echo smear outlines for juicy motion feel
    const echoes = [
      { scale: 1.22, col: 'rgba(0, 240, 255, 0.35)', lw: 2.5, rot: -0.14 },
      { scale: 1.11, col: 'rgba(255, 46, 99, 0.50)', lw: 3.0, rot: -0.07 },
    ];
    for (const ec of echoes) {
      ctx.save();
      ctx.rotate(ec.rot);
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const r = lerp(shapeRadius(idxA, ang), shapeRadius(idxB, ang), frac) * baseR * ec.scale;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = ec.col;
      ctx.lineWidth = ec.lw;
      ctx.stroke();
      ctx.restore();
    }

    // Hero Filled Morphed Vector Form
    const g = ctx.createLinearGradient(-baseR, -baseR, baseR, baseR);
    g.addColorStop(0, '#00F0FF');
    g.addColorStop(0.5, '#7B4DFF');
    g.addColorStop(1, '#FF2E63');

    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const ang = (i / pts) * Math.PI * 2;
      const r = lerp(shapeRadius(idxA, ang), shapeRadius(idxB, ang), frac) * baseR;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(123, 77, 255, 0.55)';
    ctx.shadowBlur = 36;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#F5F3EC';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner counter cutout for crisp graphic contrast
    ctx.fillStyle = '#06070B';
    ctx.beginPath();
    ctx.arc(0, 0, 56 + beat * 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C8FF00';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.restore();
  }

  // PHASE B (1.02 -> 2.25s): True 3D Projected Rotating Tesseract (Nested Hypercube) Wireframe!
  if (phase3D > 0.01) {
    ctx.save();
    ctx.globalAlpha = phase3D;
    const popS = lerp(0.55, 1.0, easeOutBack(phase3D, 1.25));
    ctx.scale(popS, popS);

    // 4D Hypercube vertices projected 4D -> 3D -> 2D!
    const verts4D = [];
    for (let i = 0; i < 16; i++) {
      verts4D.push([
        (i & 1) ? 1 : -1,
        (i & 2) ? 1 : -1,
        (i & 4) ? 1 : -1,
        (i & 8) ? 1 : -1,
      ]);
    }
    const edges = [];
    for (let i = 0; i < 16; i++) {
      for (let b = 0; b < 4; b++) {
        const j = i ^ (1 << b);
        if (j > i) edges.push([i, j]);
      }
    }

    const aXW = localT * 1.9;
    const aYZ = localT * 1.25;
    const aXY = localT * 0.85;
    const c1 = Math.cos(aXW), s1 = Math.sin(aXW);
    const c2 = Math.cos(aYZ), s2 = Math.sin(aYZ);
    const c3 = Math.cos(aXY), s3 = Math.sin(aXY);

    const proj = verts4D.map(([x, y, z, w]) => {
      // 4D XW rotation
      let nx = x * c1 - w * s1;
      let nw = x * s1 + w * c1;
      // 3D YZ rotation
      let ny = y * c2 - z * s2;
      let nz = y * s2 + z * c2;
      // 3D XY rotation
      let fx = nx * c3 - ny * s3;
      let fy = nx * s3 + ny * c3;
      // 4D -> 3D stereo projection
      const wScale = 1 / (2.7 - nw);
      const x3 = fx * wScale;
      const y3 = fy * wScale;
      const z3 = nz * wScale;
      // 3D -> 2D perspective projection
      const zScale = 580 / (2.35 - z3);
      return [x3 * zScale, y3 * zScale, z3, nw];
    });

    // Draw edges with luminous neon depth gradient
    for (const [i, j] of edges) {
      const p1 = proj[i], p2 = proj[j];
      const depth = (p1[3] + p2[3]) * 0.5;
      const g = ctx.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
      g.addColorStop(0, depth > 0 ? '#00F0FF' : '#7B4DFF');
      g.addColorStop(1, depth > 0 ? '#C8FF00' : '#FF2E63');
      ctx.strokeStyle = g;
      ctx.lineWidth = lerp(2.0, 5.2, clamp((depth + 1) * 0.5));
      ctx.beginPath();
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.stroke();
    }

    // Glowing vertices
    for (const [px, py, z3, nw] of proj) {
      const r = lerp(4, 9.5, clamp((nw + 1) * 0.5)) + beat * 2;
      ctx.fillStyle = nw > 0 ? '#C8FF00' : '#00F0FF';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = 'transparent';
    ctx.restore();
  }

  ctx.restore();

  // Vortex implosion incandescent core pinpoint right at end of Act V
  if (vortexT > 0.4) {
    const coreP = invLerp(0.4, 1.0, vortexT);
    ctx.save();
    const r = lerp(4, 48, coreP);
    const cg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r * 3.5);
    cg.addColorStop(0, 'rgba(255, 255, 255, 1)');
    cg.addColorStop(0.35, 'rgba(0, 240, 255, 0.9)');
    cg.addColorStop(1, 'rgba(123, 77, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r * 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Editorial callout bottom-left
  ctx.save();
  ctx.globalAlpha = 1 - vortexEase;
  drawSectionCallout(
    ctx,
    '04 /',
    'VECTOR & 4D GEOMETRY',
    'SHAPE MORPHING · ELASTIC MOTION · 4D TESSERACT',
    92,
    898,
    localT,
    true
  );
  ctx.restore();
}

// -----------------------------------------------------------------------------
// ACT VI: Grand Finale — Volumetric WebGL Aurora + Hero Portfolio Lockup (13.00s - 15.00s)
// -----------------------------------------------------------------------------
function drawAct6Overlay(ctx, t) {
  const localT = t - 13.00; // 0..2.00s
  const beat = beatEnv(t);

  // Subtle camera impact micro-shake at 13.00s
  const shakeAmt = Math.exp(-localT * 14) * 7;
  const sx = Math.sin(localT * 95) * shakeAmt;
  const sy = Math.cos(localT * 110) * shakeAmt;

  ctx.save();
  ctx.translate(sx, sy);

  // Expanding dual impact shockwave rings at t = 13.00s
  const ringT = invLerp(0.0, 0.72, localT);
  if (ringT < 1) {
    ctx.save();
    const r1 = easeOutExpo(ringT) * 1120;
    ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - ringT) * 0.85})`;
    ctx.lineWidth = lerp(14, 1, ringT);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r1, 0, Math.PI * 2);
    ctx.stroke();

    const r2 = easeOutExpo(invLerp(0.06, 0.82, localT)) * 920;
    ctx.strokeStyle = `rgba(200, 255, 0, ${(1 - ringT) * 0.55})`;
    ctx.lineWidth = lerp(6, 1, ringT);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, r2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Deep dark frosted radial backdrop behind typography for razor-sharp contrast over Aurora
  const vigG = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 860);
  vigG.addColorStop(0, 'rgba(5, 6, 11, 0.74)');
  vigG.addColorStop(0.65, 'rgba(5, 6, 11, 0.36)');
  vigG.addColorStop(1, 'rgba(5, 6, 11, 0.0)');
  ctx.fillStyle = vigG;
  ctx.fillRect(0, 0, W, H);

  // Animated 4-point Prism Star Emblem top-center
  const embS = spring(localT - 0.04, 240, 16);
  if (embS > 0.01) {
    ctx.save();
    ctx.translate(W / 2, 248);
    ctx.scale(embS, embS);

    // Outer hairline ring
    ctx.strokeStyle = 'rgba(245, 243, 236, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62 + beat * 4, 0, Math.PI * 2);
    ctx.stroke();

    // 4-point luminous Gemini/Prism star
    ctx.rotate(localT * 0.45);
    const starG = ctx.createLinearGradient(-44, -44, 44, 44);
    starG.addColorStop(0, '#00F0FF');
    starG.addColorStop(0.5, '#FFFFFF');
    starG.addColorStop(1, '#C8FF00');
    ctx.fillStyle = starG;
    ctx.shadowColor = '#00F0FF';
    ctx.shadowBlur = 28;
    ctx.beginPath();
    const rOut = 44;
    const rIn = 11;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? rOut : rIn;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.restore();
  }

  // Hero Finale Headline: EVERY FRAME / CRAFTED.
  drawMaskedHeadline(ctx, 'EVERY FRAME', W / 2, 496, 174, invLerp(0.06, 0.65, localT), {
    fillStyle: '#F6F4EE',
    trackingStart: 42,
    trackingEnd: 12,
  });

  // Metallic gradient + animated diagonal specular light sheen across "CRAFTED."
  const sheenX = lerp(320, 1700, easeInOutQuart(invLerp(0.45, 1.38, localT)));
  const heroG = ctx.createLinearGradient(sheenX - 240, 520, sheenX + 240, 720);
  heroG.addColorStop(0.00, '#00F0FF');
  heroG.addColorStop(0.32, '#8A4FFF');
  heroG.addColorStop(0.50, '#FFFFFF'); // Specular sheen highlight!
  heroG.addColorStop(0.68, '#FF2E63');
  heroG.addColorStop(1.00, '#C8FF00');

  ctx.save();
  ctx.shadowColor = 'rgba(0, 240, 255, 0.30)';
  ctx.shadowBlur = 32;
  drawMaskedHeadline(ctx, 'CRAFTED.', W / 2, 678, 192, invLerp(0.20, 0.80, localT), {
    fillStyle: heroG,
    trackingStart: 48,
    trackingEnd: 16,
  });
  ctx.restore();

  // Frosted Glassmorphic Capability Pill Bar
  const pillP = easeOutExpo(invLerp(0.42, 1.05, localT));
  if (pillP > 0.01) {
    ctx.save();
    ctx.globalAlpha = pillP;
    const py = 768 + (1 - pillP) * 34;
    const pw = 1140;
    const ph = 58;
    roundRectPath(ctx, W / 2 - pw / 2, py, pw, ph, 29);
    ctx.fillStyle = 'rgba(10, 12, 22, 0.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 243, 236, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '700 18px "Consolas", monospace';
    ctx.fillStyle = '#F5F3EC';
    ctx.textBaseline = 'middle';
    drawTrackedText(
      ctx,
      'TYPOGRAPHY   ·   3D SHADERS   ·   PARTICLES   ·   UI & DATA   ·   VECTOR   ·   AUDIO',
      W / 2,
      py + ph / 2 + 1,
      2.2,
      'center'
    );
    ctx.restore();
  }

  // Footer signature
  const footP = easeOutExpo(invLerp(0.62, 1.25, localT));
  if (footP > 0.01) {
    ctx.save();
    ctx.globalAlpha = footP * 0.72;
    ctx.font = '600 16px "Consolas", monospace';
    ctx.fillStyle = '#00F0FF';
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, 'MOTION DESIGN PORTFOLIO  //  1920×1080  ·  60 FPS  ·  2026', W / 2, 892, 4.0, 'center');
    ctx.restore();
  }

  ctx.restore();

  // Elegant final cinema fade-out (14.68s -> 15.00s)
  const fadeOut = smoothstep(1.68, 2.00, localT);
  if (fadeOut > 0.001) {
    ctx.fillStyle = `rgba(4, 5, 8, ${fadeOut})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// -----------------------------------------------------------------------------
// Global Studio Frame HUD (subtle corner brackets, live SMPTE timecode, progress)
// -----------------------------------------------------------------------------
function drawStudioHUD(ctx, t, frameIdx, isLightMode) {
  const fadeIn = smoothstep(0.0, 0.35, t);
  const fadeOut = 1 - smoothstep(14.68, 15.00, t);
  const alpha = fadeIn * fadeOut;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const ink = isLightMode ? 'rgba(14, 16, 24, 0.52)' : 'rgba(245, 243, 236, 0.48)';
  const accent = isLightMode ? '#FF2E63' : '#C8FF00';

  // Subtle corner viewfinder L-brackets
  const m = 34;
  const len = 24;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // TL
  ctx.moveTo(m, m + len); ctx.lineTo(m, m); ctx.lineTo(m + len, m);
  // TR
  ctx.moveTo(W - m - len, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + len);
  // BL
  ctx.moveTo(m, H - m - len); ctx.lineTo(m, H - m); ctx.lineTo(m + len, H - m);
  // BR
  ctx.moveTo(W - m - len, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - len);
  ctx.stroke();

  // Top-left REC dot + label
  const blink = Math.sin(t * Math.PI * 4) > -0.2 ? 1 : 0.3;
  ctx.fillStyle = `rgba(255, 46, 99, ${blink})`;
  ctx.beginPath();
  ctx.arc(m + 20, m + 16, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 14px "Consolas", monospace';
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOWREEL // 60FPS', m + 34, m + 16);

  // Top-right exact SMPTE Timecode
  const sec = Math.floor(t);
  const frm = frameIdx % FPS;
  const tc = `00:00:${String(sec).padStart(2, '0')}:${String(frm).padStart(2, '0')}`;
  ctx.textAlign = 'right';
  ctx.fillText(tc, W - m - 16, m + 16);

  // Sleek 3px bottom timeline progress bar
  const prog = clamp(t / DURATION);
  ctx.fillStyle = isLightMode ? 'rgba(14,16,24,0.10)' : 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, H - 4, W, 4);
  ctx.fillStyle = accent;
  ctx.fillRect(0, H - 4, W * prog, 4);

  ctx.restore();
}

// -----------------------------------------------------------------------------
// Master Scene Router + Post-Process Parameter Calculator
// -----------------------------------------------------------------------------
export function render2DScene(ctx, frameIdx) {
  const t = frameIdx / FPS;
  const beat = beatEnv(t);

  ctx.clearRect(0, 0, W, H);

  // Default WebGL & PostFX parameters
  let webglMode = 'none'; // 'none' | 'sdf' | 'ambient' | 'aurora'
  let webglTime = t;
  let webglMorph = 0;
  let webglExplode = 0;
  let bgMix = 0;
  let chroma = 0.08 + beat * 0.16;
  let flash = 0;
  let vignette = 0.34;
  let grain = 0.022;
  let isLightMode = false;

  if (t < 2.50) {
    // Act I: Kinetic Type + Portal Reveal into Act II SDF
    if (t > 2.00) {
      webglMode = 'sdf';
      webglTime = Math.max(0, t - 2.50);
      bgMix = 1.0;
    }
    drawAct1(ctx, t);
    const sliceBurst = Math.exp(-Math.pow((t - 1.50) / 0.09, 2)) + Math.exp(-Math.pow((t - 1.85) / 0.08, 2));
    chroma = 0.06 + beat * 0.14 + sliceBurst * 0.95 + smoothstep(2.05, 2.50, t) * 0.65;
  } else if (t < 5.50) {
    // Act II: 3D Raymarched GLSL SDF Sculpture
    webglMode = 'sdf';
    webglTime = t - 2.50;
    webglMorph = smoothstep(0.15, 2.55, webglTime);
    webglExplode = smoothstep(2.60, 2.96, webglTime);
    bgMix = 1.0;
    drawAct2Overlay(ctx, t);
    chroma = 0.14 + beat * 0.24 + webglExplode * 1.1;
    flash = smoothstep(2.88, 3.00, webglTime) * 0.72;
  } else if (t < 8.00) {
    // Act III: Generative Particles & Curl Flow Field
    webglMode = 'none';
    bgMix = 0.0;
    drawAct3(ctx, t, frameIdx);
    const localT = t - 5.50;
    flash = Math.exp(-localT * 10) * 0.55 + smoothstep(2.36, 2.48, localT) * 0.35;
    chroma = 0.12 + beat * 0.22 + Math.exp(-localT * 6) * 0.85;
  } else if (t < 10.75) {
    // Act IV: Light Mode UI & Data Motion
    webglMode = 'none';
    bgMix = 0.0;
    isLightMode = t < 10.62;
    drawAct4(ctx, t);
    vignette = 0.16;
    grain = 0.014;
    const clickPulse = Math.exp(-Math.pow((t - 9.50) / 0.12, 2));
    chroma = 0.02 + clickPulse * 0.35;
  } else if (t < 13.00) {
    // Act V: Bauhaus Vector Morphing & 4D Tesseract
    webglMode = 'ambient';
    webglTime = t;
    bgMix = 1.0;
    drawAct5(ctx, t);
    const implosion = smoothstep(12.68, 13.00, t);
    chroma = 0.12 + beat * 0.26 + implosion * 1.25;
    flash = smoothstep(12.90, 13.00, t) * 0.65;
  } else {
    // Act VI: Grand Finale WebGL Silk Aurora + Hero Lockup
    webglMode = 'aurora';
    webglTime = t - 13.00;
    bgMix = 1.0;
    drawAct6Overlay(ctx, t);
    const localT = t - 13.00;
    flash = Math.exp(-localT * 11) * 0.60;
    chroma = 0.10 + beat * 0.15 + Math.exp(-localT * 5) * 0.90;
    vignette = 0.42;
  }

  drawStudioHUD(ctx, t, frameIdx, isLightMode);

  return {
    t,
    beat,
    webglMode,
    webglTime,
    webglMorph,
    webglExplode,
    bgMix,
    chroma,
    flash,
    vignette,
    grain,
  };
}
