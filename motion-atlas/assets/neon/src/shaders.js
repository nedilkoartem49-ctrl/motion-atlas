// WebGL2 GLSL Shaders for Motion Showreel 2026
// 1. Raymarched 3D Iridescent SDF Sculpture (Act II)
// 2. Volumetric Silk Aurora & Ambient Studio Glow (Acts I, V, VI)
// 3. Post-Processing Compositor (Chromatic Aberration, Bloom, Grain, Vignette)

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const SDF_SCULPTURE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;      // local scene time 0..3.0
uniform float uBeat;      // 0..1 sharp beat envelope
uniform float uMorph;     // 0..1 morph progression
uniform float uExplode;   // 0..1 end implosion/explosion energy

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Iridescent thin-film spectral palette
vec3 iridescence(float t) {
  vec3 a = vec3(0.45, 0.50, 0.60);
  vec3 b = vec3(0.50, 0.45, 0.50);
  vec3 c = vec3(1.00, 1.00, 1.00);
  vec3 d = vec3(0.05, 0.35, 0.72);
  return a + b * cos(6.28318 * (c * t + d));
}

float map(vec3 p) {
  // Subtle compression before explosion
  float squeeze = 1.0 + uExplode * 0.42;
  vec3 q = p * squeeze;

  // Global sculptural rotation
  float t = uTime;
  q.xz *= rot(t * 0.85 + uBeat * 0.14);
  q.xy *= rot(t * 0.48 + 0.35);

  // Twisted torus core (framed cleanly inside viewport)
  vec3 tp = q;
  float twistAngle = atan(tp.z, tp.x) * 3.0 + t * 2.4;
  vec2 tr = vec2(length(tp.xz) - 0.96, tp.y);
  tr *= rot(twistAngle * 0.5);
  float dRib1 = length(tr - vec2(0.16, 0.0)) - (0.18 + 0.025 * uBeat);
  float dRib2 = length(tr + vec2(0.16, 0.0)) - (0.18 + 0.025 * uBeat);
  float dKnot = min(dRib1, dRib2);

  // Central morphing sculpted liquid crystal / sphere (smooth beveled edges)
  vec3 cp = q;
  cp.yz *= rot(-t * 1.1);
  float dSph = length(cp) - (0.58 + 0.06 * uBeat);
  float dOct = sdOctahedron(cp, 0.80 + 0.08 * uBeat) - 0.14;
  float dBox = sdRoundBox(cp, vec3(0.46), 0.18);
  float coreShape = mix(mix(dSph, dOct, smoothstep(0.15, 0.55, uMorph)), dBox, smoothstep(0.60, 0.95, uMorph));

  // Orbiting liquid mercury metaballs
  float dOrbs = 10.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float ang = t * (1.3 + fi * 0.22) + fi * 1.2566;
    float rad = 1.12 + 0.22 * sin(t * 2.1 + fi * 1.7) - uExplode * 0.30;
    vec3 orbPos = vec3(
      cos(ang) * rad,
      sin(ang * 1.3 + fi) * 0.62,
      sin(ang) * rad
    );
    float dO = length(q - orbPos) - (0.20 + 0.035 * sin(t * 4.0 + fi));
    dOrbs = smin(dOrbs, dO, 0.30);
  }

  // Sculptural blending
  float d = smin(coreShape, dKnot, 0.34);
  d = smin(d, dOrbs, 0.36);

  // Fine beat-reactive harmonic surface ripple
  float disp = sin(q.x * 7.0 + t * 4.0) * sin(q.y * 7.0 - t * 3.0) * sin(q.z * 7.0 + t * 2.5);
  d += disp * (0.018 + 0.025 * uBeat);

  return d / squeeze;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0018, -0.0018);
  return normalize(
    e.xyy * map(p + e.xyy) +
    e.yyx * map(p + e.yyx) +
    e.yxy * map(p + e.yxy) +
    e.xxx * map(p + e.xxx)
  );
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.03 + 0.14 * float(i) / 4.0;
    float d = map(pos + h * nor);
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}

// Procedural studio softbox environment reflection
vec3 envLight(vec3 rd) {
  vec3 col = vec3(0.02, 0.025, 0.048);
  // Top cyan-white softbox strip
  float strip1 = smoothstep(0.62, 0.96, dot(rd, normalize(vec3(0.4, 0.85, 0.3))));
  // Left electric violet rim
  float strip2 = smoothstep(0.55, 0.94, dot(rd, normalize(vec3(-0.9, 0.25, 0.2))));
  // Right hot magenta/coral rim
  float strip3 = smoothstep(0.58, 0.95, dot(rd, normalize(vec3(0.85, -0.25, -0.35))));
  // Bottom acid-cyan bounce
  float strip4 = smoothstep(0.45, 0.90, dot(rd, normalize(vec3(0.0, -0.95, 0.2))));

  col += vec3(0.85, 0.97, 1.00) * strip1 * 2.1;
  col += vec3(0.52, 0.28, 1.00) * strip2 * 2.0;
  col += vec3(1.00, 0.18, 0.45) * strip3 * 1.9;
  col += vec3(0.00, 0.95, 1.00) * strip4 * 1.15;

  // Horizon metallic studio bands
  float band = pow(max(0.0, 1.0 - abs(rd.y * 2.6 - 0.2)), 4.0);
  col += vec3(0.18, 0.26, 0.48) * band * 0.9;
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  // Dynamic camera push-in & smooth cinematic orbit (clean gallery framing)
  float camDist = 4.75 - smoothstep(0.0, 2.5, uTime) * 0.42 - uBeat * 0.10 + uExplode * 0.42;
  float camYaw = sin(uTime * 0.65) * 0.35;
  float camPitch = cos(uTime * 0.5) * 0.16;

  vec3 ro = vec3(sin(camYaw) * camDist, camPitch * 1.6, cos(camYaw) * camDist);
  vec3 ta = vec3(0.0, 0.0, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(uv.x * uu + uv.y * vv + 1.65 * ww);

  // Studio dark atmospheric backdrop with subtle radial aurora & glowing rings
  float r2 = dot(uv, uv);
  vec3 bg = vec3(0.022, 0.026, 0.048);
  bg += vec3(0.05, 0.16, 0.28) * exp(-r2 * 2.8) * (0.7 + 0.4 * uBeat);
  bg += vec3(0.18, 0.04, 0.26) * exp(-length(uv - vec2(0.32, -0.18)) * 3.2) * 0.7;
  bg += vec3(0.24, 0.03, 0.14) * exp(-length(uv + vec2(0.38, -0.12)) * 3.6) * 0.6;

  // Subtle geometric studio floor grid horizon glow
  float gridGlow = smoothstep(0.03, 0.0, abs(uv.y + 0.42)) * 0.12;
  bg += vec3(0.0, 0.85, 1.0) * gridGlow;

  // Raymarch
  float t = 0.0;
  float hit = 0.0;
  float glowAccum = 0.0;
  for (int i = 0; i < 84; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    glowAccum += exp(-abs(d) * 7.5) * 0.018;
    if (d < 0.0014) {
      hit = 1.0;
      break;
    }
    if (t > 10.0) break;
    t += d * 0.85;
  }

  vec3 col = bg;
  // Outer volumetric neon aura around the sculpture
  col += mix(vec3(0.0, 0.88, 1.0), vec3(0.68, 0.25, 1.0), 0.5 + 0.5 * sin(uv.x * 3.0 + uTime)) * glowAccum * (0.65 + 0.55 * uBeat + uExplode * 1.5);

  if (hit > 0.5) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 r = reflect(rd, n);
    float ndotv = clamp(dot(n, -rd), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.2);
    float ao = calcAO(p, n);

    // Iridescent thin-film metallic chrome
    vec3 refl = envLight(r);
    vec3 irid = iridescence(ndotv * 1.45 + uTime * 0.35 + p.y * 0.3);

    // 3-point specular studio highlights
    vec3 l1 = normalize(vec3(0.6, 0.8, 0.5));
    vec3 l2 = normalize(vec3(-0.8, 0.3, 0.4));
    vec3 l3 = normalize(vec3(0.3, -0.7, -0.6));

    float spec1 = pow(max(dot(r, l1), 0.0), 42.0);
    float spec2 = pow(max(dot(r, l2), 0.0), 28.0);
    float spec3 = pow(max(dot(r, l3), 0.0), 22.0);

    vec3 baseMetal = mix(vec3(0.06, 0.08, 0.14), irid * 0.85, 0.55 + 0.35 * fresnel);
    vec3 surf = baseMetal * (0.35 + 0.65 * ao);
    surf += refl * (0.55 + 0.85 * fresnel) * ao;
    surf += vec3(0.85, 0.98, 1.00) * spec1 * 1.8;
    surf += vec3(0.55, 0.25, 1.00) * spec2 * 1.4;
    surf += vec3(1.00, 0.20, 0.52) * spec3 * 1.3;

    // Electric Fresnel rim glow
    surf += mix(vec3(0.0, 0.95, 1.0), vec3(1.0, 0.2, 0.55), 0.5 + 0.5 * n.x) * pow(1.0 - ndotv, 4.0) * (1.35 + 0.8 * uBeat);

    // Pre-detonation internal hot core flash
    surf += vec3(0.7, 0.95, 1.0) * uExplode * uExplode * 2.2;

    // Subtle depth fog blend
    float fog = exp(-0.045 * t * t);
    col = mix(bg, surf, clamp(fog, 0.0, 1.0));
  }

  // ACES-like filmic tone curve
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export const AURORA_SHADER_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uBeat;
uniform float uMode; // 0 = subtle dark ambient (Act I/V), 1 = grand iridescent finale silk (Act VI)

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime;

  vec3 col = vec3(0.022, 0.025, 0.044);

  if (uMode < 0.5) {
    // Deep studio ambient glow for Kinetic Type / Vector acts
    float n1 = fbm(uv * 2.2 + vec2(t * 0.25, -t * 0.18));
    float n2 = fbm(uv * 3.1 - vec2(t * 0.2, t * 0.22) + n1 * 1.4);
    float rad = exp(-dot(uv, uv) * 1.9);
    col += vec3(0.02, 0.14, 0.22) * n2 * rad * (0.7 + 0.5 * uBeat);
    col += vec3(0.14, 0.04, 0.24) * n1 * exp(-length(uv - vec2(0.3, 0.1)) * 2.2) * 0.65;
  } else {
    // Act VI Grand Finale: Liquid Volumetric Iridescent Silk Ribbons
    vec2 p = uv * vec2(1.0, 1.15);
    float w1 = fbm(p * 1.8 + vec2(t * 0.35, -t * 0.22));
    float w2 = fbm(p * 2.6 + vec2(w1 * 1.8 - t * 0.28, w1 * 1.3 + t * 0.18));

    // Flowing silk wave bands
    float band1 = exp(-pow((p.y + 0.18 * sin(p.x * 2.8 + t * 1.6) + (w2 - 0.5) * 0.48), 2.0) * 16.0);
    float band2 = exp(-pow((p.y - 0.14 * cos(p.x * 2.2 - t * 1.3) + (w1 - 0.5) * 0.52), 2.0) * 12.0);
    float band3 = exp(-pow((p.y * 0.8 + p.x * 0.22 + (w2 - 0.5) * 0.65), 2.0) * 9.0);

    vec3 cCyan = vec3(0.00, 0.92, 1.00);
    vec3 cViolet = vec3(0.48, 0.24, 1.00);
    vec3 cMagenta = vec3(1.00, 0.18, 0.45);
    vec3 cLime = vec3(0.75, 1.00, 0.15);

    col += cCyan * band1 * (0.34 + 0.20 * uBeat);
    col += cViolet * band2 * 0.46;
    col += cMagenta * band3 * 0.32;
    col += cLime * pow(band1 * band2, 1.5) * 0.30;

    // Deep obsidian vignette center pocket so hero typography pops sharply
    float centerPocket = 1.0 - 0.58 * exp(-dot(uv * vec2(0.85, 1.35), uv * vec2(0.85, 1.35)) * 2.8);
    col *= centerPocket;

    // Subtle filmic tone map
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export const COMPOSITE_POST_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBgTex;   // WebGL scene texture (already WebGL Y-up)
uniform sampler2D uArtTex;  // 2D Canvas overlay (flipped in shader if needed)
uniform float uBgMix;       // 0..1 visibility of WebGL background
uniform float uChroma;      // 0..1 chromatic aberration strength
uniform float uFlash;       // 0..1 white impact flash
uniform float uVignette;    // 0..1 vignette strength
uniform float uGrain;       // film grain strength
uniform float uTime;
uniform float uFlipY;       // 1.0 when reading pixels directly for ffmpeg (top-down), 0.0 for live browser view

float rand(vec2 co) {
  return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 sampleComposite(vec2 uv) {
  // uBgTex is rendered bottom-up in WebGL
  vec4 bg = texture(uBgTex, uv);
  // uArtTex is uploaded from Canvas 2D with UNPACK_FLIP_Y_WEBGL = true, so also bottom-up
  vec4 art = texture(uArtTex, uv);
  vec3 base = bg.rgb * uBgMix;
  // Standard straight-alpha or premultiplied blend (Canvas 2D texImage2D is straight unless premul)
  return base * (1.0 - art.a) + art.rgb;
}

void main() {
  vec2 uv = vUv;
  if (uFlipY > 0.5) {
    uv.y = 1.0 - uv.y;
  }

  vec2 center = uv - 0.5;
  float dist = length(center);

  // Radial chromatic aberration on beat hits & transitions
  vec2 shift = center * dist * uChroma * 0.028;
  float r = sampleComposite(clamp(uv + shift, 0.0, 1.0)).r;
  float g = sampleComposite(uv).g;
  float b = sampleComposite(clamp(uv - shift, 0.0, 1.0)).b;
  vec3 col = vec3(r, g, b);

  // Subtle additive halation/bloom on bright peaks
  vec3 bloom = vec3(0.0);
  float rad = 0.0045;
  bloom += max(vec3(0.0), sampleComposite(clamp(uv + vec2( rad,  0.0), 0.0, 1.0)) - 0.72);
  bloom += max(vec3(0.0), sampleComposite(clamp(uv + vec2(-rad,  0.0), 0.0, 1.0)) - 0.72);
  bloom += max(vec3(0.0), sampleComposite(clamp(uv + vec2( 0.0,  rad), 0.0, 1.0)) - 0.72);
  bloom += max(vec3(0.0), sampleComposite(clamp(uv + vec2( 0.0, -rad), 0.0, 1.0)) - 0.72);
  col += bloom * 0.16;

  // Impact white flash
  col = mix(col, vec3(1.0), clamp(uFlash, 0.0, 0.85));

  // Optical lens vignette
  float vig = smoothstep(1.05, 0.28, dist * (0.95 + uVignette * 0.45));
  col *= mix(1.0, vig, uVignette);

  // Fine cinema film grain (eliminates 8-bit gradient banding!)
  float grain = (rand(uv * vec2(1920.0, 1080.0) + fract(uTime * 17.31)) - 0.5) * uGrain;
  col += grain;

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
