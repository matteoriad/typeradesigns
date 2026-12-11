// Riso photo look: the photo split into two inks and printed one over the other.
// Ink 2 carries the shadows, ink 1 the warm tones. Each ink is screened with its own grain,
// overprints by multiplying, and ink 2 sits a little off-register (and drifts between frames).

import { blur, canvasImage, channels, clamp01, det, hash2, luma, rgb, sample, smooth } from "../_shared/photo-kit.js";

function grain(w, h, seed, u) {
  const g = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) g[i] = hash2(x, y, seed);
  return blur(g, w, h, 1.3 * u);
}

export default {
  name: "Two-ink print",
  about: "Split into the two inks, grainy screen, overprinted, and a touch off-register.",
  uses: ["paper", "inkA", "inkB", "misreg"],
  frames: (S) => (S.misreg > 0 ? 2 : 1),
  blend: (P) => (P.see === false ? "source-over" : "multiply"),

  render(img, P, S, frame, memo) {
    const { w, h, u } = img, d = det(P), n = w * h;
    if (!memo.cov) {
      const L = blur(luma(img, P), w, h, .6 * u), ch = channels(img);
      const r = blur(ch.r, w, h, 2 * u), b = blur(ch.b, w, h, 2 * u);
      const A = new Float32Array(n), B = new Float32Array(n), gam = 1.25 - .5 * d;
      for (let i = 0; i < n; i++) {
        const dark = Math.pow(1 - L[i], gam), warm = clamp01(.5 + (r[i] - b[i]) * 1.8);
        B[i] = clamp01(dark * (1.15 - .65 * warm));
        A[i] = clamp01(Math.pow(1 - L[i], .75) * (.15 + .85 * warm) * 1.1);
      }
      // the grain is the same on every frame: the paper doesn't change, only the drift does
      const gA = grain(w, h, 11, u), gB = grain(w, h, 23, u);
      // normalise the blurred grain back to a 0..1 spread
      const norm = (g) => { let lo = 1, hi = 0; for (const v of g) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < n; i++) g[i] = (g[i] - lo) / (hi - lo || 1); };
      norm(gA); norm(gB);
      for (let i = 0; i < n; i++) { A[i] = smooth(gA[i] - .32, gA[i] + .32, A[i]); B[i] = smooth(gB[i] - .32, gB[i] + .32, B[i]); }
      memo.cov = { A, B };
    }
    const { A, B } = memo.cov;
    const m = (S.misreg || 0) * .55 * u, wob = frame ? [.35, -.3] : [0, 0];
    const ox = m * (1 + wob[0]), oy = m * (.6 + wob[1]);

    const inkA = rgb(S.inkA), inkB = rgb(S.inkB), paper = P.see === false ? rgb(S.paper) : [255, 255, 255];
    const out = canvasImage(w, h), o = out.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const a = A[i] * .92, b = sample(B, w, h, x - ox, y - oy) * .9, j = i * 4;
      for (let k = 0; k < 3; k++) o[j + k] = paper[k] * (1 - a * (1 - inkA[k] / 255)) * (1 - b * (1 - inkB[k] / 255));
      o[j + 3] = 255;
    }
    return out;
  },
};
