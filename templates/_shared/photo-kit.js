// Pixel tools for turning a photo into a style. Shared by every template's photo.js.
//
// Everything here is deterministic: the same photo, settings and frame number always give
// the same pixels. "Random" texture comes from hashing pixel positions with a fixed seed.
//
// Images are plain objects: { w, h, data: Uint8ClampedArray (RGBA), u }
//   u = working pixels per page unit, so a style can say "3 page units wide" and get the same
//   look whatever the photo's resolution.
// Single-channel maps are Float32Array(w * h), usually 0..1.

export const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a || 1e-6)); return t * t * (3 - 2 * t); };
export const rgb = (hex) => [1, 3, 5].map(i => parseInt((hex || "#000000").slice(i, i + 2), 16) || 0);
export const mixRGB = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// integer hash -> 0..1, and a 2D version with a seed
export function hash(n) {
  n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}
export const hash2 = (x, y, seed) => hash((Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(seed | 0, 83492791)) >>> 0);

// ---------- tone ----------
// percentile of a 0..1 map, via a histogram (fast and exact enough)
export function percentile(map, p) {
  const H = new Uint32Array(1024);
  for (let i = 0; i < map.length; i++) H[Math.min(1023, Math.max(0, (map[i] * 1023) | 0))]++;
  let target = p * map.length, acc = 0;
  for (let i = 0; i < 1024; i++) { acc += H[i]; if (acc >= target) return i / 1023; }
  return 1;
}

// RGB split into 0..1 float channels
export function channels(img) {
  const n = img.w * img.h, r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n), d = img.data;
  for (let i = 0, j = 0; i < n; i++, j += 4) { r[i] = d[j] / 255; g[i] = d[j + 1] / 255; b[i] = d[j + 2] / 255; }
  return { r, g, b };
}

// luminance, auto-levelled (1st..99th percentile stretched to 0..1), then the user's brightness/contrast
// P.bright and P.contrast are -50..50
export function luma(img, P = {}) {
  const n = img.w * img.h, L = new Float32Array(n), d = img.data;
  for (let i = 0, j = 0; i < n; i++, j += 4) L[i] = (d[j] * .2126 + d[j + 1] * .7152 + d[j + 2] * .0722) / 255;
  const lo = percentile(L, .01), hi = Math.max(lo + .05, percentile(L, .99));
  const c = Math.pow(2, (P.contrast || 0) / 25), b = (P.bright || 0) / 100;
  for (let i = 0; i < n; i++) L[i] = clamp01(((L[i] - lo) / (hi - lo) - .5) * c + .5 + b);
  return L;
}

// hue (0..360) and saturation (0..1) of each pixel, from float channels
export function hueSat({ r, g, b }) {
  const n = r.length, H = new Float32Array(n), S = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const R = r[i], G = g[i], B = b[i], mx = Math.max(R, G, B), mn = Math.min(R, G, B), c = mx - mn;
    S[i] = mx <= 0 ? 0 : c / mx;
    if (c < 1e-5) { H[i] = 0; continue; }
    let h = mx === R ? ((G - B) / c) % 6 : mx === G ? (B - R) / c + 2 : (R - G) / c + 4;
    H[i] = (h * 60 + 360) % 360;
  }
  return { H, S };
}
export const hueOf = (c) => hueSat({ r: [c[0] / 255], g: [c[1] / 255], b: [c[2] / 255] }).H[0];
export const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// ---------- blur, edges, morphology ----------
function boxH(src, dst, w, h, r) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w; let acc = src[o] * (r + 1);
    for (let x = 1; x <= r; x++) acc += src[o + Math.min(x, w - 1)];
    for (let x = 0; x < w; x++) {
      dst[o + x] = acc * k;
      acc += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
}
function boxV(src, dst, w, h, r) {
  const k = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let acc = src[x] * (r + 1);
    for (let y = 1; y <= r; y++) acc += src[Math.min(y, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc * k;
      acc += src[Math.min(h - 1, y + r + 1) * w + x] - src[Math.max(0, y - r) * w + x];
    }
  }
}
// gaussian blur, sigma in pixels. Small sigmas use a true gaussian kernel (precise, so the two
// blurs in xdog() really differ); big ones use three box passes (fast at any size).
export function blur(map, w, h, sigma) {
  const out = new Float32Array(map);
  if (sigma < .3) return out;
  const tmp = new Float32Array(map.length);
  if (sigma <= 4) {
    const R = Math.ceil(sigma * 3), K = new Float32Array(2 * R + 1);
    let sum = 0; for (let i = -R; i <= R; i++) sum += K[i + R] = Math.exp(-i * i / (2 * sigma * sigma));
    for (let i = 0; i < K.length; i++) K[i] /= sum;
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) { let a = 0; for (let k = -R; k <= R; k++) a += map[o + Math.min(w - 1, Math.max(0, x + k))] * K[k + R]; tmp[o + x] = a; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; for (let k = -R; k <= R; k++) a += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x] * K[k + R]; out[y * w + x] = a; }
    return out;
  }
  const r = Math.max(1, Math.round(Math.sqrt(12 * sigma * sigma / 3 + 1) / 2 - .5));
  for (let i = 0; i < 3; i++) { boxH(out, tmp, w, h, r); boxV(tmp, out, w, h, r); }
  return out;
}

// eXtended Difference of Gaussians: clean, cartoon-ish ink lines. Returns 0..1, 1 = ink.
// sigma: line scale in px; eps: higher (towards 0) = more lines; phi: edge sharpness
export function xdog(L, w, h, sigma, { k = 1.6, tau = .985, eps = -.005, phi = 160 } = {}) {
  sigma = Math.max(.7, sigma);
  const a = blur(L, w, h, sigma), b = blur(L, w, h, sigma * k), out = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) {
    const D = a[i] - tau * b[i];
    out[i] = D >= eps ? 0 : clamp01(-Math.tanh(phi * (D - eps)));
  }
  return out;
}

// grow bright areas of a map by r pixels (square max filter)
export function dilate(map, w, h, r) {
  r = Math.round(r); if (r < 1) return map;
  const tmp = new Float32Array(map.length), out = new Float32Array(map.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = 0; for (let d = -r; d <= r; d++) { const v = map[y * w + Math.min(w - 1, Math.max(0, x + d))]; if (v > m) m = v; }
    tmp[y * w + x] = m;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = 0; for (let d = -r; d <= r; d++) { const v = tmp[Math.min(h - 1, Math.max(0, y + d)) * w + x]; if (v > m) m = v; }
    out[y * w + x] = m;
  }
  return out;
}

// bilinear sample of a map at a fractional position (clamped at the edges)
export function sample(map, w, h, x, y) {
  x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(h - 1.001, y));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
  return (map[i] * (1 - fx) + map[i + 1] * fx) * (1 - fy) + (map[i + w] * (1 - fx) + map[i + w + 1] * fx) * fy;
}

// smooth value noise, -1..1. cell = feature size in px. Stretch it with sx/sy for streaks.
export function noise(w, h, cell, seed, { angle = 0, stretch = 1 } = {}) {
  const out = new Float32Array(w * h), ca = Math.cos(angle), sa = Math.sin(angle);
  const v = (ix, iy) => hash2(ix, iy, seed) * 2 - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x * ca + y * sa) / (cell * stretch), t = (-x * sa + y * ca) / cell;
    const iu = Math.floor(u), it = Math.floor(t), fu = u - iu, ft = t - it;
    const su = fu * fu * (3 - 2 * fu), st = ft * ft * (3 - 2 * ft);
    const a = v(iu, it) + (v(iu + 1, it) - v(iu, it)) * su, b = v(iu, it + 1) + (v(iu + 1, it + 1) - v(iu, it + 1)) * su;
    out[y * w + x] = a + (b - a) * st;
  }
  return out;
}

// move a map by a displacement field (for boiling lines and ragged edges)
export function warp(map, w, h, dx, dy, amount) {
  const out = new Float32Array(map.length);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) out[i] = sample(map, w, h, x + dx[i] * amount, y + dy[i] * amount);
  return out;
}

// ---------- palettes ----------
export function nearest(c, pal) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < pal.length; i++) {
    const p = pal[i], dr = c[0] - p[0], dg = c[1] - p[1], db = c[2] - p[2];
    const rm = (c[0] + p[0]) / 2, d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);

// ---------- output ----------
export function canvasImage(w, h) { return { w, h, data: new Uint8ClampedArray(w * h * 4) }; }
export function fill(out, c, a = 1) {
  const d = out.data;
  for (let j = 0; j < d.length; j += 4) { d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = a * 255; }
}
// paint colour c with alpha a over pixel i (straight alpha, "source-over")
export function over(out, i, c, a) {
  if (a <= 0) return;
  const d = out.data, j = i * 4, da = d[j + 3] / 255, oa = a + da * (1 - a);
  if (oa <= 0) return;
  const k1 = a / oa, k2 = da * (1 - a) / oa;
  d[j] = c[0] * k1 + d[j] * k2; d[j + 1] = c[1] * k1 + d[j + 1] * k2; d[j + 2] = c[2] * k1 + d[j + 2] * k2; d[j + 3] = oa * 255;
}

// detail slider (0..100) -> 0..1
export const det = (P) => clamp01((P.detail ?? 50) / 100);
